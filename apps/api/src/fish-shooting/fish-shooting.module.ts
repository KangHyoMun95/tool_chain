import { Module } from "@nestjs/common";
import { BillingModule } from "../billing/billing.module.js";
import { FishShootingController } from "./fish-shooting.controller.js";
import { FishShootingService } from "./fish-shooting.service.js";
import { FishShootingScheduleController } from "./fish-shooting-schedule.controller.js";
import { FishShootingScheduleService } from "./fish-shooting-schedule.service.js";

@Module({
  imports: [BillingModule],
  controllers: [FishShootingController, FishShootingScheduleController],
  providers: [FishShootingService, FishShootingScheduleService],
})
export class FishShootingModule {}
