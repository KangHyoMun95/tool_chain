import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

// Lịch dự đoán BẮN CÁ (V8). replaced_at NULL = đang hiệu lực; import không xóa dòng cũ.
@Entity("fish_shooting")
export class FishShootingEntity {
  @PrimaryGeneratedColumn("uuid", { name: "fish_shooting_id" }) fishShootingId!: string;
  @Column({ name: "category_id", type: "uuid" }) categoryId!: string;
  @Column({ name: "time_predict", type: "time" }) timePredict!: string;
  @Column({ name: "analysis_percent", type: "int", nullable: true }) analysisPercent!: number | null;
  @Column({ type: "text", nullable: true }) fluctuations!: string | null;
  @Column({ name: "circle_est_text", type: "text", nullable: true }) circleEstText!: string | null;
  @Column({ name: "bullet_level_text", type: "text", nullable: true }) bulletLevelText!: string | null;
  @Column({ name: "focus_level_text", type: "text", nullable: true }) focusLevelText!: string | null;
  @Column({ name: "focus_boss_percent", type: "int", nullable: true }) focusBossPercent!: number | null;
  @Column({ name: "replaced_at", type: "timestamptz", nullable: true }) replacedAt!: Date | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
