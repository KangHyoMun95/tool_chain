import { IsOptional, IsUUID } from "class-validator";

export class FishShootingListQueryDto {
  /** Bỏ trống = mọi category của lobby BẮN CÁ. */
  @IsOptional() @IsUUID() category_id?: string;
}
