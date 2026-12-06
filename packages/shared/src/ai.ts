// packages/shared/src/ai.ts
// Contract luồng dự đoán: API ↔ AI qua Redis Stream. Phải khớp apps/ai/src/patterns/contract.py
// (sửa một bên thì sửa bên kia trong cùng commit).
//
// Mỗi entry của stream có đúng một field `payload` = JSON của message (cùng quy ước field `tick` của `ticks`).
// Luồng: API → predict:requests → AI → predict:results → API; API → ai:results → AI (cập nhật bảng đếm).
export const AI_SCHEMA_VERSION = 1;

export const PREDICT_REQUEST_STREAM = "predict:requests";   // API ghi, AI đọc
export const AI_RESULT_STREAM = "ai:results";               // API ghi, AI đọc
export const PREDICT_RESULT_STREAM = "predict:results";     // AI ghi, API đọc
export const AI_STREAM_MAXLEN = 10_000;                     // XADD MAXLEN ~ cho cả 3 stream

// Pub/Sub (không phải stream): API publish sau khi CLEAR_HISTORY xóa ván, AI nghe và dựng lại bảng đếm (không restart).
// Mất tín hiệu khi AI tắt không sao vì AI luôn dựng lại từ DB lúc khởi động. Phải khớp AI_REBUILD_CHANNEL ở contract.py.
export const AI_REBUILD_CHANNEL = "ai:rebuild";
export type AiRebuildSignal = {
  schema_version: 1;
  reason: string;                    // vd "CLEAR_HISTORY"
  sent_at: string;                   // ISO-8601 UTC
};

// Consumer group (tên consumer cố định qua env, không dùng --scale)
export const PREDICT_TRIGGER_GROUP = "predict-trigger";     // API, trên `ticks`
export const PREDICT_PERSIST_GROUP = "predict-persist";     // API, trên `predict:results`
export const AI_COUNTER_GROUP = "ai-counter";               // AI, trên `ai:results`
export const AI_PREDICTOR_GROUP = "ai-predictor";           // AI, trên `predict:requests`

export const PREDICTION_MODEL_VERSION = "pattern-v1";
export const RULE_ML_MODEL_VERSION = "rule-ml-v1";
// Key Redis do người vận hành đặt để bật / tắt rule-ml-v1 không cần restart (AI chỉ đọc). Phải khớp AI_ENGINE_KEY ở contract.py.
export const AI_ENGINE_KEY = "ai:engine";
// Namespace UUIDv5 của prediction_id = uuid5(PREDICTION_NAMESPACE, game_session_id). TUYỆT ĐỐI không đổi.
export const PREDICTION_NAMESPACE = "d2ce63e1-76f4-498d-b5c7-67718f2a7f29";

// Ký hiệu kết quả / pick là MỘT chữ in hoa bất kỳ (^[A-Z]$), tập hợp lệ của từng category nằm ở config/categories/*.json (category-config.ts).
export type Outcome = string;
export type Pick = string;
export type PredictionReason = "OK" | "NOT_ENOUGH_HISTORY" | "NO_ELIGIBLE_SUFFIX";

/** API → AI: có ván mới cần dự đoán. */
export type PredictRequest = {
  schema_version: 1;
  game_session_id: string;
  stream_id: string;                 // streams.stream_id (UUID DB)
  key_id: string;
  shoe: number;
  round: number;
  requested_at: string;              // ISO-8601 UTC
};

/** API → AI: ván vừa có kết quả (chỉ XADD lần đầu có kết quả của ván). */
export type AiResult = {
  schema_version: 1;
  game_session_id: string;
  stream_id: string;
  key_id: string;                    // để AI tra cấu hình category (ignore_in_pattern / predictable)
  shoe: number;
  round: number;
  result: Outcome;
  received_at: string;
};

/**
 * Một đuôi k đã xét. Khóa của counts / pct = các ký hiệu `predictable` của category; pct[x] = null khi total = 0.
 * counts / total là số CÓ trọng số theo độ mới (đã gồm hệ số shoe hiện tại, "lần hiệu dụng": một kết quả vừa xảy ra = 1), số thực;
 * KHÔNG chứa số lần thật. Khi tắt trọng số (`half_life_minutes = null`) chúng chính là số lần thật.
 */
export type PatternRow = {
  k: number;
  pattern: string;                   // chuỗi ký hiệu nối liền (vd "BPBP")
  counts: Record<string, number>;
  pct: Record<string, number | null>;
  total: number;                     // = tổng counts (tổng trọng số)
  eligible: boolean;                 // số lần THẬT >= 3 và ký hiệu nhiều nhất (theo số có trọng số) là duy nhất
};

export type ChosenPattern = {
  k: number;
  pattern: string;
  occurrences: number;               // = total (tổng trọng số) của đuôi được chọn
  pct: Record<string, number>;       // cùng khóa với counts của PatternRow
};

export type RuleMlDecider = "rule_priority" | "ml" | "rule_weak_ml" | "rule_no_model";

/** Chỉ có khi model_version = "rule-ml-v1". Ký hiệu là ký hiệu GỐC của category. */
export type RuleMlDetail = {
  pattern_name: string;              // BET_4PLUS | C_1_1 | C_1_2 | ... | UNSTABLE | NONE
  completed_cycles: number;
  pattern_score: number;
  decider: RuleMlDecider;
  rule_pred: string;
  ml_pred: string | null;
  ml_prob: number | null;            // P(ký hiệu predictable[1]); null khi chưa có model
  threshold: number | null;
  ml_margin: number | null;
  ml_conf_pct?: number | null;           // 0..100: độ tin cậy của ML (xác suất nhánh ml_pred), dùng điều phối Rule / ML
  pattern_v1_pct?: number | null;        // 0..100: % của pattern-v1 cho ký hiệu rule-ml chọn (cùng ván), dùng hiển thị; null khi pattern-v1 không có dự đoán
  pattern_v1_pick?: string | null;       // ký hiệu pattern-v1 sẽ chọn (có thể khác pick của rule-ml)
};

/** Cột predictions.detail (jsonb). */
export type PredictionDetail = {
  chosen: ChosenPattern | null;
  rows: PatternRow[];                // mọi k đã xét (3..10)
  history_used: string;              // chuỗi ký hiệu (đã bỏ ignore_in_pattern), tối đa 10 ký tự gần nhất
  missing_previous: boolean;
  half_life_minutes: number | null;  // bán rã trọng số đã dùng; null = tắt (đúng pattern-v1)
  shoe_weight: number | null;        // hệ số shoe hiện tại đã dùng; null khi tắt trọng số
  rule_ml?: RuleMlDetail | null;     // chỉ rule-ml-v1; dòng cũ / pattern-v1 không có khóa này
};

/** AI → API: kết quả dự đoán. `detail` là PatternRow[]; API gói thành PredictionDetail khi lưu DB. */
export type PredictResult = {
  schema_version: 1;
  prediction_id: string;             // uuid5(PREDICTION_NAMESPACE, game_session_id)
  game_session_id: string;
  stream_id: string;
  key_id: string;                    // chép từ PredictRequest, để API đẩy SSE đúng phòng
  shoe: number;
  round: number;
  pick: Pick | null;
  confidence: number | null;         // tỉ lệ của pick, 0–1
  chosen: ChosenPattern | null;
  detail: PatternRow[];
  history_used: string;
  missing_previous: boolean;
  half_life_minutes: number | null;  // xem PredictionDetail
  shoe_weight: number | null;
  reason: PredictionReason;
  model_version: string;
  created_at: string;
  rule_ml?: RuleMlDetail | null;     // tùy chọn (tương thích ngược): rule-ml-v1 có, pattern-v1 null / không có
};

/** Phần `data` của event SSE `type: "prediction"` (KHÔNG gồm detail đầy đủ). */
export type PredictionEvent = {
  game_session_id: string;
  stream_id: string;
  shoe: number;
  round: number;
  pick: Pick | null;
  confidence: number | null;
  chosen: ChosenPattern | null;
  reason: PredictionReason;
  created_at: string;
};
