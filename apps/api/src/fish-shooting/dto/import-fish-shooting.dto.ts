import { Type } from "class-transformer";
import { IsInt, IsOptional, Max, Min } from "class-validator";
import { TABLE_MAX_HEADER_ROW } from "@toolhackchain/shared/table-file";

export class ImportFishShootingDto {
  /** Số dòng chứa header (1 = dòng đầu của sheet). Mặc định 1. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(TABLE_MAX_HEADER_ROW) header_row: number = 1;
}
