import { IsUUID } from "class-validator";

export class UnlockFishShootingDto {
  @IsUUID() fish_shooting_id!: string;
}
