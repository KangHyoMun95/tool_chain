// src/fish-shooting/fish-shooting-schedule.service.ts
// Lịch BẮN CÁ (HOST). Import KHÔNG xóa: dòng cũ được đánh dấu replaced_at.
import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { FISH_SHOOTING_GAMES, FISH_SHOOTING_LOBBY_ID, createNameResolver } from "@toolhackchain/shared";
import { readFishShootingFile } from "@toolhackchain/shared/fish-shooting-file";
import { withScheduleLock } from "../common/daily-schedule.js";
import { updateReturning } from "../common/update-returning.js";

/** Khóa advisory của import lịch BẮN CÁ (NỔ HŨ dùng 7_340_001). */
const IMPORT_LOCK_KEY = 7_340_002;
const MAX_ISSUES_RETURNED = 200;

export type FishShootingItem = {
  fish_shooting_id: string; category_id: string; category_name: string; /* MÃ game */ time_predict: string;
  analysis_percent: number | null; fluctuations: string | null; circle_est_text: string | null;
  bullet_level_text: string | null; focus_level_text: string | null; focus_boss_percent: number | null;
};

@Injectable()
export class FishShootingScheduleService {
  constructor(@InjectDataSource() private ds: DataSource) {}

  async list(categoryId?: string): Promise<{ items: FishShootingItem[] }> {
    const items: FishShootingItem[] = await this.ds.query(
      `-- top-level: SELECT
       SELECT f.fish_shooting_id, f.category_id, c.category_name, to_char(f.time_predict, 'HH24:MI') AS time_predict, f.analysis_percent, f.fluctuations,
              f.circle_est_text, f.bullet_level_text, f.focus_level_text, f.focus_boss_percent
       FROM fish_shooting f JOIN categories c ON c.category_id = f.category_id
       WHERE f.replaced_at IS NULL AND c.lobby_id = $1 AND ($2::uuid IS NULL OR f.category_id = $2::uuid)
       ORDER BY c.sort_order NULLS LAST, c.category_name, f.time_predict`,
      [FISH_SHOOTING_LOBBY_ID, categoryId ?? null]);
    return { items };
  }

  async importFile(data: Buffer, headerRow = 1): Promise<{ categories: number; rows: number; replaced: number }> {
    const cats: { category_id: string; category_name: string }[] = await this.ds.query(
      `SELECT category_id, category_name FROM categories WHERE lobby_id = $1 AND status <> 'ARCHIVE' ORDER BY category_name`, [FISH_SHOOTING_LOBBY_ID]);
    const idByCode = new Map(cats.map((c) => [c.category_name, c.category_id]));
    const resolveGame = createNameResolver(FISH_SHOOTING_GAMES, cats.map((c) => c.category_name));

    const parsed = readFishShootingFile(data, resolveGame, headerRow);
    if (parsed.issues.length > 0 || parsed.rows.length === 0) {
      throw new BadRequestException({
        code: "IMPORT_INVALID", message: "File không hợp lệ, chưa ghi gì",
        issues: parsed.issues.slice(0, MAX_ISSUES_RETURNED), total_issues: parsed.issues.length,
      });
    }

    const byCategory = new Map<string, typeof parsed.rows>();
    for (const r of parsed.rows) {
      const id = idByCode.get(r.data.game);
      if (!id) throw new Error(`import: không tìm thấy category "${r.data.game}" dù đã khớp`);   // không xảy ra
      (byCategory.get(id) ?? byCategory.set(id, []).get(id)!).push(r);
    }

    return withScheduleLock(this.ds, IMPORT_LOCK_KEY, async (m) => {
      let replaced = 0;
      for (const [categoryId, rows] of byCategory) {
        const old = await updateReturning<{ fish_shooting_id: string }>(
          m, `UPDATE fish_shooting SET replaced_at = now(), updated_at = now() WHERE category_id = $1 AND replaced_at IS NULL RETURNING fish_shooting_id`, [categoryId]);
        replaced += old.length;
        const d = rows.map((r) => r.data);
        await m.query(
          `INSERT INTO fish_shooting (category_id, time_predict, analysis_percent, fluctuations, circle_est_text, bullet_level_text, focus_level_text, focus_boss_percent)
           SELECT $1::uuid, t.* FROM unnest($2::time[], $3::int[], $4::text[], $5::text[], $6::text[], $7::text[], $8::int[])
             AS t(time_predict, analysis_percent, fluctuations, circle_est_text, bullet_level_text, focus_level_text, focus_boss_percent)`,
          [categoryId, d.map((x) => x.time_predict), d.map((x) => x.analysis_percent), d.map((x) => x.fluctuations), d.map((x) => x.circle_est_text),
            d.map((x) => x.bullet_level_text), d.map((x) => x.focus_level_text), d.map((x) => x.focus_boss_percent)]);
      }
      return { categories: byCategory.size, rows: parsed.rows.length, replaced };
    });
  }
}
