-- Lobby "BẮN CÁ" (không có crawler / stream): lịch dự đoán do HOST import, user chọn category để vào trang chi tiết riêng (tương tự NỔ HŨ, V7).
-- Idempotent (IF NOT EXISTS / ON CONFLICT DO NOTHING): an toàn khi chạy out-of-order hoặc chạy lại.
-- UUID của lobby là hằng số FISH_SHOOTING_LOBBY_ID ở packages/shared/src/auth.ts: HAI NƠI PHẢI KHỚP NHAU.

INSERT INTO lobbies (lobby_id, lobby_name, status)
VALUES ('66e274ee-d436-450e-94b7-74896c67dd9d', 'BẮN CÁ', 'ACTIVE')
ON CONFLICT DO NOTHING;

-- Tên lobby đã có (unique theo tên chuẩn hóa) nhưng khác UUID ⇒ hằng số FISH_SHOOTING_LOBBY_ID sẽ lệch DB: dừng migration thay vì để lệch âm thầm.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM lobbies WHERE lobby_id = '66e274ee-d436-450e-94b7-74896c67dd9d') THEN
        RAISE EXCEPTION 'Lobby "BẮN CÁ" đã tồn tại với lobby_id khác 66e274ee-d436-450e-94b7-74896c67dd9d (xem FISH_SHOOTING_LOBBY_ID ở packages/shared/src/auth.ts)';
    END IF;
END $$;

-- ============================================================================================================
-- DANH SÁCH GAME (category) CỦA LOBBY BẮN CÁ: ĐIỀN TAY.
-- PHẢI điền xong TRƯỚC khi migration này chạy ở BẤT KỲ môi trường nào. Migration đã chạy rồi thì KHÔNG sửa file này
-- (Flyway so checksum): thêm / đổi game bằng một migration MỚI.
-- Cách điền: bỏ comment khối dưới, mỗi game một dòng:
--   category_name = MÃ UPPER_SNAKE_CASE (khớp khóa trong FISH_SHOOTING_GAMES ở packages/shared/src/fish-shooting-games.ts),
--   sort_order    = thứ tự hiển thị 1..n (cột categories.sort_order có từ V7),
--   lobby_id      = lobby BẮN CÁ ở trên.
-- Đồng thời điền FISH_SHOOTING_GAMES (tên vi / en, ảnh lower_snake_case theo MÃ) cho đủ các MÃ này.
--
INSERT INTO categories (category_name, lobby_id, status, sort_order) VALUES
    ('GIAI_DAC_BIET_RAP_XIEC', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 1),
    ('JACKPOT_DANH_CA', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 2),
    ('CAU_CA_MAY_MAN', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 3),
    ('THO_SAN_NGOI_SAO', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 4),
    ('CAU_CA_HU_VANG_TOC_DO', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 5),
    ('CAY_PHAT_TAI', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 6),
    ('JACKPOT_VUA_TAI_LOC', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 7),
    ('OCEAN_PALACE_LOOT', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 8),
    ('DOAN_BAO_TRUYEN_KY', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 9),
    ('JACKPOT_VUA_DAI_DUONG', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 10),
    ('BAN_CA_VUONG_GIA', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 11),
    ('TAM_TIEN_BAN_CA', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 12),
    ('BAN_CA_THAN_TAI', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 13),
    ('MONKEY_KING_FISHING', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 14),
    ('DANH_CA_VUI_VE', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 15),
    ('NHA_TU_BAN_KHUNG_LONG', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 16),
    ('NHA_TU_BAN_KHUNG_LONG_2', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 17),
    ('THAN_TAI_BAN_CA', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 18),
    ('BAN_CA_LONG_CHAU', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 19),
    ('BAN_CA_NGU_LONG', '66e274ee-d436-450e-94b7-74896c67dd9d', 'ACTIVE', 20)
ON CONFLICT DO NOTHING;
-- ============================================================================================================

-- Lịch dự đoán: mỗi dòng thuộc đúng một category. time_predict = giờ trong ngày, lặp lại hằng ngày.
-- Import KHÔNG xóa: dòng cũ được đánh dấu replaced_at (NULL = đang hiệu lực).
CREATE TABLE IF NOT EXISTS fish_shooting (
    fish_shooting_id    UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    category_id         UUID         NOT NULL REFERENCES categories (category_id),
    time_predict        TIME         NOT NULL,
    analysis_percent    INTEGER      CHECK (analysis_percent BETWEEN 0 AND 100),
    fluctuations        TEXT,
    circle_est_text     TEXT,
    bullet_level_text   TEXT,
    focus_level_text    TEXT,
    focus_boss_percent  INTEGER      CHECK (focus_boss_percent BETWEEN 0 AND 100),
    replaced_at         TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT now()
);
-- Mỗi (category, giờ) chỉ có MỘT dòng đang hiệu lực; cũng là index tra lịch đang hiệu lực của một category.
CREATE UNIQUE INDEX IF NOT EXISTS uq_fish_shooting_active ON fish_shooting (category_id, time_predict) WHERE replaced_at IS NULL;

-- User đã trả phí xem một khung giờ: mỗi user một lần cho mỗi (category, time_predict, date_predict) (lịch lặp hằng ngày nên khóa theo NGÀY, theo TZ hệ thống).
-- fish_shooting_id giữ lại để biết dòng nào đã được xem. fee_amount cùng kiểu và CHECK với prediction_subscriptions.fee_amount.
CREATE TABLE IF NOT EXISTS prediction_user_fish_shooting (
    prediction_user_fish_shooting_id UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id                          UUID        NOT NULL REFERENCES users (user_id),
    category_id                      UUID        NOT NULL REFERENCES categories (category_id),
    time_predict                     TIME        NOT NULL,
    date_predict                     DATE        NOT NULL,
    fish_shooting_id                 UUID        NOT NULL REFERENCES fish_shooting (fish_shooting_id),
    fee_amount                       BIGINT      NOT NULL CHECK (fee_amount > 0),
    created_at                       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, category_id, time_predict, date_predict)
);
CREATE INDEX IF NOT EXISTS idx_prediction_user_fish_shooting_fish_shooting ON prediction_user_fish_shooting (fish_shooting_id);

ALTER TABLE transactions ADD COLUMN IF NOT EXISTS prediction_user_fish_shooting_id UUID REFERENCES prediction_user_fish_shooting (prediction_user_fish_shooting_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_fish_shooting_id ON transactions (prediction_user_fish_shooting_id);

-- Thay chk_transactions_link (V7). Cũ: CHARGE có đúng một trong predictions_subscriptions_id / prediction_user_lucky_id;
-- REFUND có predictions_subscriptions_id và không có prediction_user_lucky_id; loại khác không có prediction_user_lucky_id.
-- Mới: CHARGE có ĐÚNG MỘT trong ba liên kết; REFUND có predictions_subscriptions_id và không có hai liên kết kia; loại khác không có hai liên kết kia.
-- DROP + ADD nên chạy lại vẫn an toàn; dữ liệu cũ thỏa CHECK mới vì cột mới toàn NULL.
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS chk_transactions_link;
ALTER TABLE transactions ADD CONSTRAINT chk_transactions_link CHECK (
    (transaction_type = 'CHARGE' AND
        (predictions_subscriptions_id IS NOT NULL)::int + (prediction_user_lucky_id IS NOT NULL)::int + (prediction_user_fish_shooting_id IS NOT NULL)::int = 1)
    OR (transaction_type = 'REFUND' AND predictions_subscriptions_id IS NOT NULL
        AND prediction_user_lucky_id IS NULL AND prediction_user_fish_shooting_id IS NULL)
    OR (transaction_type NOT IN ('CHARGE', 'REFUND')
        AND prediction_user_lucky_id IS NULL AND prediction_user_fish_shooting_id IS NULL));
