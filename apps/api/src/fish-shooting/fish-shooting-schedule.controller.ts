// src/fish-shooting/fish-shooting-schedule.controller.ts
// Lịch BẮN CÁ cho HOST (web-admin). ADMIN chưa có quyền.
import { BadRequestException, Body, Controller, Get, Post, Query, UploadedFile, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Throttle } from "@nestjs/throttler";
import { TABLE_MAX_FILE_BYTES } from "@toolhackchain/shared/table-file";
import { Roles } from "../auth/decorators.js";
import { FishShootingListQueryDto } from "./dto/fish-shooting-list-query.dto.js";
import { ImportFishShootingDto } from "./dto/import-fish-shooting.dto.js";
import { FishShootingScheduleService } from "./fish-shooting-schedule.service.js";

@Controller("fish-shooting")
export class FishShootingScheduleController {
  constructor(private schedule: FishShootingScheduleService) {}

  @Get()
  @Roles("HOST")
  list(@Query() q: FishShootingListQueryDto) {
    return this.schedule.list(q.category_id);
  }

  /** Import (multipart, field `file` ≤ 5MB, `header_row`). Server tự đọc lại file; còn dòng lỗi ⇒ 400 IMPORT_INVALID, không ghi gì. */
  @Post("import")
  @Roles("HOST")
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: TABLE_MAX_FILE_BYTES, files: 1 } }))
  import(@UploadedFile() file: { buffer: Buffer } | undefined, @Body() dto: ImportFishShootingDto) {
    if (!file) throw new BadRequestException({ code: "FILE_REQUIRED", message: "Thiếu file (field `file`)" });
    return this.schedule.importFile(file.buffer, dto.header_row);
  }
}
