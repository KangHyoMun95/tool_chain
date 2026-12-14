import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

// User đã trả phí xem một khung giờ BẮN CÁ (V8); duy nhất theo (user, category, time_predict, date_predict). Không bao giờ hoàn tiền.
@Entity("prediction_user_fish_shooting")
export class PredictionUserFishShootingEntity {
  @PrimaryGeneratedColumn("uuid", { name: "prediction_user_fish_shooting_id" }) predictionUserFishShootingId!: string;
  @Column({ name: "user_id", type: "uuid" }) userId!: string;
  @Column({ name: "category_id", type: "uuid" }) categoryId!: string;
  @Column({ name: "time_predict", type: "time" }) timePredict!: string;
  @Column({ name: "date_predict", type: "date" }) datePredict!: string;
  @Column({ name: "fish_shooting_id", type: "uuid" }) fishShootingId!: string;
  @Column({ name: "fee_amount", type: "bigint" }) feeAmount!: string; // price at charge time
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
}
