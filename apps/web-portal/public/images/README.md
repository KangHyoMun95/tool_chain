# Ảnh của web-portal

| File | Dùng ở | Ghi chú |
|---|---|---|
| `logo.png` | header, đăng nhập | logo TOOL HACK AI (nền trong suốt) |
| `banner-home.webp` | banner trang chủ / lobby | WebP 1800px (~60KB); bản PNG gốc 1.4MB gây giật khi chạy hiệu ứng |
| `hud-frame.png` | nền đăng nhập mobile | khung HUD neon đỏ |
| `pedestal-bg.png` | nền các khối của chi tiết bàn | `mix-blend-screen` |
| `win.png`, `lose.png`, `tie.png`, `triple.png` | `ResultOverlay` (giữa màn hình khi có kết quả so với dự đoán); `triple.png` thay `tie.png` khi kết quả là `B` thuộc `draw` (Tài xỉu: bộ ba) | PNG nền trong suốt, được nạp sẵn khi mở trang chi tiết |
| `lobbies/<slug>.jpeg` / `.png` | thẻ lobby, sidebar | ảnh 112×112 (hiển thị 56×56), PNG/WebP nền trong suốt |
| `categories/<slug>.jpeg` / `.png` | thẻ category | như trên |

`<slug>` = tên lobby/category bỏ dấu, chữ thường, ký tự lạ thành `_` (đuôi `.jpeg` được thử trước, rồi `.png`) (hàm `slugify` ở `src/lib/slug.ts`).
Ví dụ lobby "Casino" → `lobbies/casino.jpeg`, category "Baccarat" → `categories/baccarat.jpeg`.

**Lobby NỔ HŨ:** `category_name` trong DB là MÃ game (UPPER_SNAKE_CASE) nên `<slug>` = MÃ viết thường: `GATES_OF_OLYMPUS` → `categories/gates_of_olympus.jpeg`. 12 file: gates_of_olympus, fortune_tiger, aviator, mahjong_ways, fortune_gems_2, wild_bounty_showdown, fortune_gems_3, lucky_neko, golden_empire, super_ace, treasures_of_aztec, mahjong_ways_2 (bảng `NO_HU_GAMES`). Game thiếu ảnh hiện ô chữ cái đầu.
Chưa có ảnh thì UI hiện ô placeholder (chữ cái đầu), không cần sửa code khi thêm ảnh.

## Còn thiếu (chưa lấy được từ Stitch, cần copy tay nếu muốn đúng thiết kế)
- `pedestal-base.png` (bệ đỡ chữ dự đoán, 339×29), `rice-left.png`, `rice-right.png` (hai cây lúa, 71×117) — khung dự đoán của trang chi tiết bàn tự bỏ qua khi thiếu file
- `mascot.png` (nhân vật hacker ở banner trang chủ), `login-bg.jpg` (nền đăng nhập desktop)
Các chỗ dùng chúng có dự phòng bằng CSS nên giao diện vẫn chạy khi thiếu file.
