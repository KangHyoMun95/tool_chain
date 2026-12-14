// src/fish-shooting/fish-shooting.controller.ts
// Lobby BẮN CÁ phía USER. Lịch (list / import) của HOST nằm ở FishShootingScheduleController.
import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import type { AuthUser } from "../auth/auth.types.js";
import { CurrentUser, Roles } from "../auth/decorators.js";
import { UnlockFishShootingDto } from "./dto/unlock-fish-shooting.dto.js";
import { FishShootingService } from "./fish-shooting.service.js";

@Controller("fish-shooting/categories")
export class FishShootingController {
  constructor(private svc: FishShootingService) {}

  /** Khung giờ hiện tại + countdown; `details` chỉ có khi user đã trả phí cho khung này. */
  @Get(":categoryId/current")
  @Roles("USER")
  current(@CurrentUser() actor: AuthUser, @Param("categoryId", ParseUUIDPipe) categoryId: string) {
    return this.svc.current(actor.userId, categoryId);
  }

  /** "Bắt đầu phân tích": trừ PREDICTION_FEE (không hoàn) rồi trả details. Đã trả cho khung này ⇒ miễn phí. */
  @Post(":categoryId/unlock")
  @Roles("USER")
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  unlock(@CurrentUser() actor: AuthUser, @Param("categoryId", ParseUUIDPipe) categoryId: string, @Body() dto: UnlockFishShootingDto) {
    return this.svc.unlock(actor.userId, categoryId, dto.fish_shooting_id);
  }
}
