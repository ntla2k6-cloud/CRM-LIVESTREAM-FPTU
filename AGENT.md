# AGENT.md — Hướng dẫn cho AI agent (đọc TRƯỚC khi làm)

> AI không nhớ gì giữa các lần prompt. File này + `PROGRESS.md` là "bộ nhớ" của dự án.
>
> **Quy trình bắt buộc mỗi task:**
> 1. Đọc hết `AGENT.md` (file này) và `PROGRESS.md`. Task tính năng mới → đọc thêm `docs/VISION.md` (định hướng, 5 trụ cột) và `docs/AUDIT-2026-10-31.md` (danh sách lỗi/đề xuất đã xếp ưu tiên).
> 2. Kiểm tra mục **Đang làm / Việc tiếp theo** và **Vấn đề đã biết** trong `PROGRESS.md` — có liên quan task không.
> 3. Làm task theo **Quy ước** bên dưới.
> 4. Làm xong: thêm 1 dòng vào **Nhật ký** trong `PROGRESS.md`, cập nhật Đang làm/Việc tiếp theo. Nếu thay đổi cấu trúc/deploy/quy ước → sửa luôn `AGENT.md`.
> 5. Nếu có issue `🚨 Deploy failed` / `🚨 CI failed` đang mở trên GitHub → ưu tiên fix trước.

## 1. Repo chứa gì

Remote: `https://github.com/ntla2k6-cloud/CRM-LIVESTREAM-FPTU` — nhánh chính `main`.

### 1.1 CRM Livestream (app chính) — `Users/ntla2/Downloads/Web_LiveStream/`
Đường dẫn lồng này là do lỡ commit đường dẫn tuyệt đối của máy — **đây vẫn là app đang phát triển chính**. Viết tắt bên dưới: `WL = Users/ntla2/Downloads/Web_LiveStream`.

- `WL/frontend/` — Next.js 14 (App Router, `src/app`), next-auth (Google), Prisma 5 → Postgres (Neon), Tailwind + shadcn, socket.io-client.
  - Build: `prisma generate && next build`.
  - `next.config.mjs` **tắt** ESLint và TS errors khi build → lỗi type không chặn deploy, phải tự kiểm tra.
  - Mọi call từ browser đi qua proxy `src/app/api/backend/[...slug]/route.ts` → `BACKEND_URL` (mặc định `https://crm-livestream-fptu.onrender.com`).
  - Trang: `admin, analytics, claim, cskh, inventory, live, login, play, profile, schedule, settings, staff, taskly, tracking`.
- `WL/backend/` — NestJS 12 (ESM), Prisma, socket.io, nodemailer, tiktok-live-connector. Deploy trên **Render**. Test: vitest. Lint: oxlint.
  - Module: auth, comment-engine, dashboard, email, gift, lead, live-engine, live-session, minigame, order, shift, staff, task, websocket.
- Có **2 `schema.prisma`** (frontend & backend) — sửa schema thì đồng bộ cả hai.
- Kế hoạch kiến trúc dài hạn: `WL/architecture_blueprint.md`.

### 1.2 `extension/` (root) — xem `extension/README.md`
Chrome extension MV3 đọc comment TikTok LIVE trên Chrome thật → `POST {backend}/live-engine/extension-comments` (mặc định backend Render, đổi được trong popup).
- `content.js`: đọc khung chat (selector ở đầu file — TikTok đổi giao diện thì sửa ở đây), lọc thông báo hệ thống, chống trùng, ID comment ổn định theo người+nội dung+phút.
- `background.js`: hàng đợi lưu `storage.session` (mỗi phần tử kèm `liveSessionId`), gửi lô 50 comment/2s theo từng phiên, lỗi thì giữ lại thử lại. 2 chế độ (`captureMode`): `locked` = chỉ nhận từ `boundTabId` + `boundUsername` (lọc theo `pageUrl` content script gửi kèm, vì TikTok là SPA); `multi` = mọi tab LIVE, `sessionMap` @user → phiên CRM, tự tạo qua `/live-engine/extension-session`.
- Quà tặng lưu chung bảng `LiveComment` với `category = 'GIFT'`, `rawPayload = {"giftName","giftCount"}` (không đổi schema DB). Mọi thống kê comment phải loại `GIFT`. Combo cùng người + cùng quà trong 90s được gộp (`PipelineService.processGift`).
- Vận đơn (`Shipment`): UNPACKED → PACKED → SENT_TO_ADMIN (Thủ kho chuyển Hành chính, xuất CSV) → HANDED_OVER (Thủ kho nhập file mã vận đơn HC gửi lại: `POST /order/bulk-tracking`, parser `frontend/src/lib/trackingImport.ts`) → IN_TRANSIT → COMPLETED/RETURNED. Mã ĐVVC lưu ở `lastMileCarrier/TrackingCode/TrackingLink`, **chỉ trả cho khách khi `CARRIER_VISIBLE_STATUSES`** (IN_TRANSIT/COMPLETED/RETURNED); trước đó khách tra bằng mã dự án (`Shipment.id`). Tem in: `frontend/src/lib/labels.ts`. Mail chúc mừng: `EmailService.sendCongrats` (cần SMTP_*). Thêm trạng thái → sửa cả `STATUS_LABELS` + map khách trong `email.service.ts`, `order.service.ts`, `inventory/page.tsx`, `tracking/page.tsx`.
- **Kho thiết bị** (`/equipment`, backend `equipment/`): bảng `Equipment` (mã `TB-0001` tự tăng, xóa mềm `deletedAt`, `managerId`/`holderId` = `User.id` không khóa ngoại, `dueDate` → cờ `overdue`), `EquipmentCategory` (danh mục, Admin quản lý; mặc định Mua sắm / Tự quản lý / Của cá nhân), `EquipmentHistory` (chỉ thêm: CREATE/UPDATE/HANDOVER/RETURN/STATUS/DELETE/RESTORE, `changes` = {trường: [cũ, mới]}, người thao tác). Quyền kiểm ở `EquipmentService.assertCan`: ADMIN + THU_KHO toàn quyền; MANAGER bàn giao/thu hồi/đổi tình trạng; nhân sự khác chỉ xem. Người thao tác lấy từ header `x-user-id`/`x-user-name` proxy gửi. Lọc/thống kê/xuất CSV ở `frontend/src/lib/equipment.ts`. SQL tạo bảng: `backend/prisma/sql/2026-11-26-equipment.sql` + `2026-11-26-equipment-borrow.sql`. **Người ngoài** (không tài khoản): `managerName`/`holderName` (chọn "Người khác" rồi nhập tên; chọn tài khoản thì tên tự nhập bị xóa), lịch sử ghi `fromName`/`toName`. **Đồ mượn**: danh mục có chữ "mượn" (mặc định "Đồ mượn của Phòng") → `lenderName` (bắt buộc), `lenderContact`, `lenderDueDate`, `POST /equipment/:id/return-lender` đặt `returnedToLenderAt`; cờ `borrowed`/`lenderOverdue`. **Ảnh hóa đơn** (`invoiceImage`, data URL JPEG nén trong trình duyệt ≤ ~1.5MB, backend nhận JSON tới 3MB): danh sách chỉ trả `hasInvoice`, xem ảnh qua `GET /equipment/:id/invoice`.
- **Kho quà** (`gift/gift-stock.service.ts`): mọi thay đổi tồn đi qua `GiftStockService` và ghi `GiftMovement` (IN nhập / OUT tặng theo đơn / RETURN hoàn kho / ADJUST kiểm kê; người, thời gian, đơn, tồn sau). Tạo đơn → trừ 1 theo tên quà (so tên bỏ khoảng trắng thừa, không phân biệt hoa thường), hết hàng → lỗi + không tạo đơn; `Shipment.giftId` = đã trừ kho. Đổi quà / chuyển Hoàn hàng (RETURNED) / xóa đơn → hoàn kho đúng 1 lần; rời RETURNED → trừ lại. `/api/claim` (Next) cũng trừ kho. Nhập kho: `POST /gift/:id/import` (THU_KHO/MANAGER/ADMIN); sửa số tồn tay = ADJUST. `GET /gift` trả `imported`/`given`/`stock`; lịch sử `GET /gift/:id/movements`. SQL: `backend/prisma/sql/2026-11-27-gift-movement.sql`.
- **Bảng Nghiệm Thu** (tab ở `/schedule`, chỉ ADMIN): `schedule/PayrollTab.tsx` + tính toán `lib/payroll.ts`; số liệu Admin chỉnh (đơn giá/thưởng/đã trả/trạng thái/khoản **Phát sinh / Hỗ trợ**) lưu theo tháng ở `AppSetting` key `payroll:YYYY-MM` qua `/api/payroll` (GET/PUT chỉ ADMIN, ghi Nhật ký). Ca tính theo tháng từ `scheduledAt` (shift API trả `month`/`year`). Mỗi người có danh sách nghiệm thu (ca + khoản) và xuất biên bản CSV; xuất tổng hợp kèm chi tiết từng người.
- Phiên LIVE tự đóng sau 30 phút không có comment (`backend/src/live-session/stale.ts`), mở lại khi comment mới về.
- Minigame: câu hỏi ở bảng `Question` (API `/question`, `minigame/question.service.ts`). Chỉ câu `ACTIVE` mới được `QuizService` chấm từ comment `A/B/C/D` → MC bấm Bắt đầu/Kết thúc phải gọi `POST /question/:id/start|end`, không dùng socket.
- **Bộ keyword thu lead**: `comment-engine/lead-keywords.ts` (từ file Excel của team: 23 nhóm nhu cầu + 9 nhóm tâm lý + mức HOT/WARM/COLD + bảng viết tắt). Mỗi nhóm = 1 intent + điểm (≥30 → LEAD). Keyword so cả có dấu và không dấu (từ ngắn có dấu như "đậu", "võ" chỉ khớp khi gõ có dấu), viết tắt (`hp`, `hb`, `ko`, `fptu`, `nhà Cóc`…) đổi về dạng chuẩn trước khi so. Thêm intent mới → thêm nhãn ở `frontend/src/lib/intentLabels.ts` (thống kê backend tự lấy nhãn từ `INTENT_LABELS` của classifier).
- Backend: `comment-engine/comment-classifier.ts` (hàm thuần, có test) phân loại + bóc SĐT/ngành → `pipeline.service.ts` lưu `LiveComment`, cập nhật `Customer.phone/interestedMajor`, tạo/cập nhật `Lead` (SĐT ⇒ điểm ≥ 80 = lead nóng).

### 1.3 Vinsoul Academy (root repo, app cũ)
- Express 5 + HTML/JS thuần: `server.js` (export `app`), `index.html`, `app.js`, `auth.js`…
- `app_v3/v4/v5.js`, `index_clean.html`, `style_v4.css` là bản cũ.
- Dữ liệu lưu file JSON (`users.json`, `database.json`, `rbac.json`) → trên Vercel serverless **không lưu bền**.

## 2. Biến môi trường

| App | Biến |
|---|---|
| frontend | `INTERNAL_API_KEY`, `DATABASE_URL`, `DIRECT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `BACKEND_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SOCKET_URL`, `NEXT_PUBLIC_MOCK_MODE`, `SMTP_HOST/PORT/SECURE/USER/PASS/FROM_EMAIL/FROM_NAME` (gửi mail thay backend) |
| backend | `INTERNAL_API_KEY`, `EXTENSION_TOKEN`, `DATABASE_URL`, `DIRECT_URL`, `FRONTEND_URL`, `TRACKING_BASE_URL`, `MAIL_RELAY_URL` (`https://crm-livestream-fptu.vercel.app/api/internal/send-mail`), `MAIL_ENABLED` (`true` mới gửi mail — hiện tắt, đang bảo trì) |
| root Vinsoul | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `JWT_SECRET`, `NODE_ENV` |

Đặt trên dashboard Vercel/Render. **Không bao giờ commit `.env`.**

**Email:** Render Free chặn cổng SMTP (25/465/587, đã thử Gmail → `ENETUNREACH`). Backend `EmailService` có `MAIL_RELAY_URL` thì POST mail sang `frontend/src/app/api/internal/send-mail` (khóa `x-internal-key`), route đó gửi bằng nodemailer với `SMTP_*` đặt trên **Vercel** (Gmail + mật khẩu ứng dụng). Không có `MAIL_RELAY_URL` → dùng `SMTP_*` của Render như cũ. **Hiện tắt (bảo trì)**: backend chỉ gửi khi `MAIL_ENABLED=true`; nút "Gửi mail chúc mừng" ở Kho hiện nhãn Bảo trì (`MAIL_MAINTENANCE` trong `inventory/page.tsx`) — bật lại phải đổi cả hai.

**Xác thực backend** (`backend/src/auth/roles.guard.ts`, guard toàn cục):
- `INTERNAL_API_KEY` phải **giống nhau** trên Vercel và Render. Proxy `/api/backend/*` gửi `x-internal-key` + `x-user-role` (role lấy từ phiên next-auth trong DB, phiên hết hạn = GUEST). Backend chỉ tin role khi khóa đúng; role `GUEST` bị chặn ở mọi route trừ `@Public()`.
- Extension gửi `x-extension-token` = **mã kết nối cá nhân** cho route `@ExtensionAccess()` (`extension-session`, `extension-comments`). Mã do `POST /api/extension/token` (Next) ký bằng `INTERNAL_API_KEY` cho user đang đăng nhập, **chỉ vai trò `LIVE_MANAGER` ("Quản lý Phiên Live") , `MANAGER` ("Quản lý") hoặc `ADMIN`** (`EXTENSION_ROLES`); backend (`auth/extension-token.ts` + guard) kiểm chữ ký, hạn 90 ngày và vai trò hiện tại trong DB. `EXTENSION_TOKEN` dùng chung chỉ còn tác dụng khi chưa đặt `INTERNAL_API_KEY`. Trang Điều khiển LIVE (`components/ExtensionConnectCard.tsx`) có nút tải `/fptu-extension.zip` (sinh lúc build bởi `frontend/scripts/pack-extension.mjs`, không commit) + lấy mã.
- Chưa đặt 2 biến → chế độ cũ (tin header, log cảnh báo) để không sập production khi deploy.
- Route mới: mặc định cần đăng nhập. Trang công khai gọi API → gắn `@Public()` (hiện có: `GET /`, `GET /order/tracking/:code`). Frontend luôn gọi qua `/api/backend`, không gọi thẳng `NEXT_PUBLIC_API_URL`.
- `frontend/src/middleware.ts`: chưa có cookie phiên → về `/login`, trừ `/login`, `/claim`, `/tracking`.
- **Đăng nhập bằng tài khoản** (ngoài Google): `User.username` + `User.passwordHash` (scrypt, `lib/password.ts`). `POST /api/login` kiểm mật khẩu (khóa 10 phút sau 5 lần sai, theo instance) rồi tạo `Session` trong DB + cookie `__Secure-next-auth.session-token` giống hệt next-auth → mọi chỗ kiểm phiên dùng chung. Tạo/đặt lại tài khoản: `DATABASE_URL=… node frontend/scripts/set-login.mjs <username> <ROLE> "<Tên>" <file>` (mật khẩu ngẫu nhiên ghi ra file ngoài repo). Tài khoản này có thể không có email → code tra `Staff` theo email phải bỏ qua email null.
- API route của Next (`frontend/src/app/api/*`) **không qua middleware** → mỗi route tự kiểm tra phiên bằng `getSessionUser(req)` trong `frontend/src/lib/session.ts` (`isStaff`, `isManager`). Ngoại lệ công khai: `/api/claim`, `/api/auth/*`; `/api/internal/*` dùng `x-internal-key`.
- Vai trò (`User.role`): GUEST, VJ_HOST, CSKH, BIEN_TAP, KY_THUAT, SAN_XUAT, LIVE_MANAGER, THU_KHO, MANAGER, ADMIN. Thêm vai trò → sửa `staff/page.tsx` (UI_ROLES), `admin/users/page.tsx`, `schedule/page.tsx`, quyền mặc định trong `RoleGuard.tsx` + `Sidebar.tsx`, `staffRoleMap` trong `api/admin/users/route.ts`. Backend `@Roles` dùng đúng các giá trị này (ADMIN/MANAGER luôn qua).
- **Nhật ký hệ thống** (`AuditLog`, trang `/audit` + `GET /api/admin/audit`, **chỉ ADMIN**): ghi ở `frontend/src/lib/audit.ts` (`logAudit`) — proxy `/api/backend` ghi mọi request không phải GET (người, đường dẫn, mã HTTP, body đã lọc), `/api/login` (LOGIN/LOGIN_FAILED), next-auth `events.signIn/signOut` (Google + mọi lần đăng xuất), `/api/admin/users` PATCH (đổi vai trò từ→đến), `/api/profile`, `/api/extension/token`. Body lọc bởi `lib/auditSanitize.ts` (ẩn pass/token/secret/key/ảnh, cắt chuỗi). Comment extension gửi thẳng Render nên không vào nhật ký. Route Next mới có thao tác ghi → gọi `logAudit`. Diễn giải tiếng Việt: `lib/auditLabels.ts`.
- Socket.io (websocket) chưa xác thực.

## 3. Deploy & CI/CD

- **Vercel** tự deploy khi push lên `main` (frontend Next.js; root `vercel.json` cho app Vinsoul). **Render** deploy backend.
- GitHub Actions (`.github/workflows/`):
  - `ci.yml` — mỗi push/PR: build frontend, test (vitest) + build backend, kiểm tra cú pháp root + extension. Fail → GitHub gửi mail cho người push; trên `main` thì mở issue `🚨 CI failed`.
  - `keep-alive.yml` — cron 10 phút/lần ping backend Render (gói Free ngủ sau ~15 phút → lượt đầu chờ ~50s). Proxy `/api/backend` đặt `maxDuration = 60` để chờ Render dậy.
  - `deploy-monitor.yml` — nghe trạng thái deploy Vercel (`deployment_status`). Deploy lỗi hoặc URL deploy không trả 2xx/3xx → mở issue `🚨 Deploy failed` (GitHub gửi thông báo). Deploy sau thành công → tự đóng issue.
- Chỉ chạy được sau khi các workflow nằm trên `main`.
- Deploy: đẩy `main` TRƯỚC, đợi Vercel tạo bản Production rồi mới đẩy nhánh làm việc — đẩy cả hai cùng lúc có lần Vercel chỉ tạo Preview cho commit đó (2026-11-26), production vẫn bản cũ.
- CI dùng **Node 24 / npm 11** (giống máy dev). Lockfile tạo bằng npm 11 không qua được `npm ci` của npm 10 (Node 22) — đừng hạ Node trong CI.
- Kiểm tra trước khi push (giống CI):
  ```bash
  cd Users/ntla2/Downloads/Web_LiveStream/frontend && npm ci && npm run build
  cd Users/ntla2/Downloads/Web_LiveStream/backend && npm ci && npx prisma generate && npm run build
  ```

## 4. Quy ước

- **Nguyên tắc sản phẩm: mọi tương tác của người xem diễn ra NGAY TRÊN TikTok LIVE** (comment A/B/C/D, để lại SĐT, tặng quà) để giữ chân người xem. Không làm trang web/link bắt người xem rời live trong lúc live (đã gỡ `/play` vì lý do này). Trang ngoài chỉ dùng SAU live: `/claim` (người trúng điền địa chỉ), `/tracking`.

- Commit: `type(scope): mô tả` (vd. `feat(live): ...`, `fix(rbac): ...`).
- Làm trên nhánh riêng + PR; **không push thẳng `main`** (push `main` = deploy production). Không dùng `Day_Code_Len_Mang.bat` (`git add .` đẩy cả rác/secret).
- Không commit `.env`, `node_modules`, `dist`, `.log`, `.bak`, `.zip`.
- Text tiếng Việt: lưu file UTF-8 (đã từng bị lỗi Mojibake).
- Thông báo UI dùng toast, không dùng `alert/confirm`.
