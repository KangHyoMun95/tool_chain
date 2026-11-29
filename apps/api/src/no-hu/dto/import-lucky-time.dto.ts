// src/no-hu/dto/import-lucky-time.dto.ts
import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { LUCKY_TIME_MAX_HEADER_ROW } from "@toolhackchain/shared/lucky-time-file";

/** Field text đi cùng file trong multipart. */
export class ImportLuckyTimeDto {
  /** Số dòng chứa header (1 = dòng đầu của sheet). Mặc định 1. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(LUCKY_TIME_MAX_HEADER_ROW) header_row: number = 1;
}
