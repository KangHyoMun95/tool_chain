// src/fish-shooting/fish-shooting.service.ts
// Lobby BẮN CÁ phía USER. "Ván" = một dòng fish_shooting. Mọi trường chi tiết là dữ liệu TRẢ PHÍ: chưa trả phí cho (category, time_predict, date_predict)
// thì current chỉ có khung giờ + countdown. Lượt mua KHÔNG BAO GIỜ được hoàn.
import { ConflictException, Injectable, Logger, NotFoundException, type OnModuleInit } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { FISH_SHOOTING_GAMES, FISH_SHOOTING_LOBBY_ID } from "@toolhackchain/shared";
import { BillingService } from "../billing/billing.service.js";
import { locateDailySlot } from "../common/daily-schedule.js";

export type FishShootingDetails = {
  analysis_percent: number | null; fluctuations: string | null; circle_est_text: string | null;
  bullet_level_text: string | null; focus_level_text: string | null; focus_boss_percent: number | null;
};
export type FishShootingWindow = {
  schedule_empty: boolean;
  fish_shooting_id: string | null;
  time_predict: string | null;   // "HH:MM"
  next_at: number | null;        // epoch ms của khung kế tiếp
  server_time: number;
  details: FishShootingDetails | null;   // null = chưa trả phí cho khung này
};

type Row = {
  fish_shooting_id: string; time_predict: string; analysis_percent: number | null; fluctuations: string | null;
  circle_est_text: string | null; bullet_level_text: string | null; focus_level_text: string | null; focus_boss_percent: number | null;
};

@Injectable()
export class FishShootingService implements OnModuleInit {
  private readonly log = new Logger(FishShootingService.name);

  constructor(@InjectDataSource() private ds: DataSource, private billing: BillingService) {}

  async onModuleInit(): Promise<void> {
    try {
      const rows: { category_name: string }[] = await this.ds.query(`SELECT category_name FROM categories WHERE lobby_id = $1`, [FISH_SHOOTING_LOBBY_ID]);
      for (const r of rows) {
        if (!Object.hasOwn(FISH_SHOOTING_GAMES, r.category_name)) {
          this.log.warn(`Category "${r.category_name}" của lobby BẮN CÁ không có trong FISH_SHOOTING_GAMES: hiển thị MÃ`);
        }
      }
    } catch (e) {
      this.log.warn(`Không kiểm tra được category của lobby BẮN CÁ: ${(e as Error).message}`);
    }
  }

  /** Category phải thuộc lobby BẮN CÁ và ACTIVE (cả lobby); ngoài phạm vi ⇒ 404. */
  private async assertCategory(categoryId: string): Promise<void> {
    const r: unknown[] = await this.ds.query(
      `SELECT 1 FROM categories c JOIN lobbies l ON l.lobby_id = c.lobby_id
       WHERE c.category_id = $1 AND c.lobby_id = $2 AND c.status = 'ACTIVE' AND l.status = 'ACTIVE'`,
      [categoryId, FISH_SHOOTING_LOBBY_ID]);
    if (r.length === 0) throw new NotFoundException();
  }

  private async locate(categoryId: string) {
    const rows: Row[] = await this.ds.query(
      `SELECT fish_shooting_id, to_char(time_predict, 'HH24:MI:SS') AS time_predict, analysis_percent, fluctuations, circle_est_text,
              bullet_level_text, focus_level_text, focus_boss_percent
       FROM fish_shooting WHERE category_id = $1 AND replaced_at IS NULL ORDER BY time_predict`, [categoryId]);
    if (rows.length === 0) return null;
    const slot = await locateDailySlot(this.ds, rows.map((r) => r.time_predict));
    return { row: rows[slot.cur], slot };
  }

  private toDetails(r: Row): FishShootingDetails {
    return {
      analysis_percent: r.analysis_percent, fluctuations: r.fluctuations, circle_est_text: r.circle_est_text,
      bullet_level_text: r.bullet_level_text, focus_level_text: r.focus_level_text, focus_boss_percent: r.focus_boss_percent,
    };
  }

  async current(userId: string, categoryId: string): Promise<FishShootingWindow> {
    await this.assertCategory(categoryId);
    const loc = await this.locate(categoryId);
    if (!loc) return { schedule_empty: true, fish_shooting_id: null, time_predict: null, next_at: null, server_time: Date.now(), details: null };
    const { row, slot } = loc;
    const paid: unknown[] = await this.ds.query(
      `SELECT 1 FROM prediction_user_fish_shooting WHERE user_id = $1 AND category_id = $2 AND time_predict = $3::time AND date_predict = $4::date`,
      [userId, categoryId, row.time_predict, slot.slotDate]);
    return {
      schedule_empty: false, fish_shooting_id: row.fish_shooting_id, time_predict: row.time_predict.slice(0, 5), next_at: slot.nextAt,
      server_time: slot.serverTime, details: paid.length > 0 ? this.toDetails(row) : null,
    };
  }

  async unlock(userId: string, categoryId: string, fishShootingId: string): Promise<FishShootingDetails> {
    await this.assertCategory(categoryId);
    const loc = await this.locate(categoryId);
    if (!loc) throw new NotFoundException();
    // Client giữ dòng cũ (sang khung mới, hoặc HOST vừa import lại): báo để portal tải lại.
    if (loc.row.fish_shooting_id !== fishShootingId) throw new ConflictException({ code: "STALE_FISH_SHOOTING", message: "Lịch đã đổi, tải lại" });
    await this.billing.chargeFishShooting({
      userId, categoryId, fishShootingId: loc.row.fish_shooting_id, timePredict: loc.row.time_predict, datePredict: loc.slot.slotDate,
    });
    return this.toDetails(loc.row);
  }
}
