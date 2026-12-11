# Kế hoạch triển khai SMS nhắc lịch hẹn (UC-SPA-34, gói Free)

> **For agentic workers:** Dùng `superpowers:executing-plans` khi thực hiện trong phiên hoặc `superpowers:subagent-driven-development` khi người dùng chọn giao từng task. Theo dõi bằng các ô bên dưới.

**Mục tiêu** — Mở rộng job nhắc lịch hẹn trước giờ hẹn (`AppointmentReminderJob`, `BR-NTF-06`) để gửi thêm **SMS nhắc lịch** tới số điện thoại của khách hàng bằng nhà cung cấp **gói miễn phí (Twilio Trial)**, đi kèm chế độ ghi log cục bộ (`log`) cho môi trường phát triển/test mà không cần đụng schema CSDL ở giai đoạn đầu.

**Kiến trúc** — Áp dụng đúng mẫu **Port → Adapter** của repo (như `IEmailSender` → `SmtpEmailSender`, `IAiChatModel` → `GeminiAiChatModel`):
- `Application` định nghĩa port `ISmsSender`, `SmsMessage`, cấu hình `SmsOptions`, chuẩn hóa SĐT Việt Nam (`0xxxxxxxxx` → `+84xxxxxxxxx`) và template SMS không dấu ≤ 120 ký tự.
- `Infrastructure` cung cấp `LoggingSmsSender` (mặc định cho dev/CI) và `TwilioSmsSender` (dùng `HttpClient` gọi REST API Twilio — không cần thêm SDK NuGet nặng).
- `AppointmentReminderService` vẫn lưu thông báo in-app kèm `dedup_key` vào PostgreSQL **trước**; chỉ gửi SMS **sau khi `SaveChangesAsync` thành công** cho đúng các lịch vừa tạo mới, lỗi SMS từng số được ghi log riêng và không làm hỏng batch hay rollback thông báo in-app.

**Công nghệ** — ASP.NET Core (.NET 9), `IHttpClientFactory`, `IOptions<SmsOptions>`, xUnit, Testcontainers (PostgreSQL thực), Twilio Programmable Messaging REST API (gói Trial miễn phí).

**Đặc tả liên quan** — [notifications.md](../../specs/notifications.md) (`NTF-E08`, `BR-NTF-06`, `Q-81`). Không cần migration CSDL ở Phase 1.

---

## Global Constraints & Quyết định gói Free

- **Nhà cung cấp gói Free mặc định:** **Twilio Trial** (tặng credit dùng thử miễn phí, không yêu cầu đăng ký Brandname hay giấy phép kinh doanh như nhà mạng VN).
  - *Giới hạn gói Free Twilio:* chỉ gửi được SMS thật tới các số điện thoại đã xác minh trong mục **Verified Caller IDs** trên Twilio Console, và Twilio tự chèn tiền tố `Sent from your Twilio trial account - ` vào đầu tin.
  - *Giải pháp nội dung:* Template SMS dùng **tiếng Việt không dấu (ASCII)**, độ dài tối đa **120 ký tự** để kể cả khi có tiền tố trial vẫn nằm gọn, không bị tách nhiều segment và dễ đọc trên mọi máy.
- **Mặc định an toàn:** `Sms:Enabled = false` và `Sms:Provider = "log"` trong `appsettings.json`. API luôn khởi động bình thường kể cả khi chưa điền khóa Twilio (kiểm tra khóa lúc gửi, giống `MailSettings`, `Cloudinary`, `Vnpay`, `Ai`).
- **Bảo mật & nhật ký:** Không lưu khóa vào git; không ghi `AuthToken` hay số điện thoại đầy đủ vào log (che số qua `PhoneNumberMask`, giống `EmailAddressMask`).
- **Quy ước code:** Domain/Application dùng DI qua trường `private readonly`, `TreatWarningsAsErrors` bật. Viết test đỏ trước, sửa tối thiểu, chạy lại test mục tiêu và hồi quy.
- **Phạm vi loại trừ ở Phase 1:** Chưa gửi SMS cho OTP (`UC-SPA-01/03`), chưa gửi SMS cho đặt/đổi/hủy tức thời, chưa thêm bảng outbox retry (`sms_deliveries`) hay UI quản lý SMS. Kiến trúc `ISmsSender` mở sẵn để cắm thêm `eSMS`/`SpeedSMS`/Zalo ZNS hoặc bảng outbox ở Phase 2 mà không đổi code `Application`.

---

### 1. Port, cấu hình, chuẩn hóa SĐT và template SMS (Application)

**Tệp** — Tạo mới:
- `backend/src/Application/Interfaces/Notifications/SmsMessage.cs`
- `backend/src/Application/Interfaces/Notifications/ISmsSender.cs`
- `backend/src/Application/Common/Options/SmsOptions.cs`
- `backend/src/Application/UseCases/Notifications/VietnamPhoneNormalizer.cs`

Chỉnh sửa:
- `backend/src/Application/UseCases/Notifications/NotificationTemplates.cs` (thêm `ReminderSms(...)`)
- `backend/src/Application/Interfaces/Repositories/ReminderCandidate.cs` (thêm `string? CustomerPhoneNumber`)

Test mới:
- `backend/tests/Domain.Tests/Notifications/SmsFormattingTests.cs` (hoặc đặt tại project test phù hợp để test thuần không cần DB).

- [x] Viết unit test kiểm tra:
  - `VietnamPhoneNormalizer.TryNormalize`: `"0901234567"` → `"+84901234567"`, `"090 123 4567"` → `"+84901234567"`, `"+84901234567"` → `"+84901234567"`, `"84901234567"` → `"+84901234567"`, rỗng / sai độ dài / chứa chữ → `false`.
  - `NotificationTemplates.ReminderSms`: bỏ dấu tiếng Việt đúng cả `đ`/`Đ` (ví dụ `"Chăm sóc da đặc trị mụn ẩn chuyên sâu 90 phút"` → không còn ký tự ngoài ASCII), đúng định dạng giờ VN `HH:mm dd/MM/yyyy`, cắt tên dịch vụ khi dài để tổng chiều dài luôn `<= 120` ký tự.
  - `SmsOptions.IsValid`: `Provider` chỉ nhận `"log"` hoặc `"twilio"`, `TimeoutSeconds` trong `3..60`.
- [x] Khai báo `SmsMessage(string PhoneNumber, string Body)` và `ISmsSender.SendAsync(SmsMessage message, CancellationToken cancellationToken = default)`.
- [x] Khai báo `SmsOptions` (`SectionName = "Sms"`, `Enabled = false`, `Provider = "log"`, `TimeoutSeconds = 15`, nested `TwilioSmsOptions { AccountSid, AuthToken, FromNumber, BaseUrl = "https://api.twilio.com/2010-04-01/" }`).
- [x] Cài đặt `VietnamPhoneNormalizer` và `NotificationTemplates.ReminderSms`. Chạy lại unit test xác nhận xanh.

---

### 2. Adapter `LoggingSmsSender` & `TwilioSmsSender`, cấu hình `.env` và DI (Infrastructure + API)

**Tệp** — Tạo mới:
- `backend/src/Infrastructure/Notifications/PhoneNumberMask.cs` (che SĐT trong log: `+84901234567` → `+8490***4567`)
- `backend/src/Infrastructure/Notifications/LoggingSmsSender.cs`
- `backend/src/Infrastructure/Notifications/TwilioSmsSender.cs`
- `backend/src/Infrastructure/Notifications/RoutingSmsSender.cs` (chọn adapter theo `SmsOptions.Provider` để test & cấu hình linh hoạt)

Chỉnh sửa:
- `backend/src/Infrastructure/DependencyInjection.cs` (bind `SmsOptions`, `AddHttpClient<TwilioSmsSender>`, đăng ký `ISmsSender`)
- `backend/src/API/Configuration/EnvLoader.cs` (thêm prefix `SMS_` ánh xạ `SMS_ENABLED`, `SMS_PROVIDER`, `SMS_TIMEOUT_SECONDS`, `SMS_TWILIO_ACCOUNT_SID`, `SMS_TWILIO_AUTH_TOKEN`, `SMS_TWILIO_FROM_NUMBER`)
- `backend/src/API/appsettings.json` (thêm section `"Sms"` mặc định `Enabled: false`, `Provider: "log"`)
- `backend/src/API/.env.example` (thêm khối hướng dẫn tạo tài khoản Twilio Trial miễn phí, lấy `AccountSid`/`AuthToken`/`FromNumber`, và verify số nhận test)

Test mới:
- `backend/tests/IntegrationTests/Notifications/TwilioSmsSenderTests.cs` (dùng fake `HttpMessageHandler` — không gọi internet thật) và mở rộng test `EnvLoader` (nếu đã có).

- [x] Viết test cho `TwilioSmsSender` với `HttpMessageHandler` giả:
  - Khi đủ `AccountSid`, `AuthToken`, `FromNumber`: gửi `POST Accounts/{AccountSid}/Messages.json` với header `Authorization: Basic ...`, body `application/x-www-form-urlencoded` gồm `To`, `From`, `Body`; nhận `201 Created` trả thành công.
  - Khi thiếu một trong `AccountSid`/`AuthToken`/`FromNumber`: ném `InvalidOperationException` (thông báo thiếu cấu hình, không leak secret).
  - Khi Twilio trả `400` (VD: số chưa verify trên trial, mã 21608) hoặc `401`/`500`: ném lỗi có mã HTTP nhưng tuyệt đối không chứa `AuthToken`.
- [x] Viết test `EnvLoader.ResolveConfigKey` cho các biến `SMS_*` và `SMS_TWILIO_*`.
- [x] Cài đặt `PhoneNumberMask`, `LoggingSmsSender`, `TwilioSmsSender`, đăng ký DI bằng `AddHttpClient` (timeout theo `SmsOptions.TimeoutSeconds`) và cấu hình `appsettings.json` / `.env.example`. Chạy lại test xác nhận xanh.

---

### 3. Nối SMS vào `AppointmentReminderService` & truy vấn SĐT khách (Application + Infrastructure)

**Tệp** — Chỉnh sửa:
- `backend/src/Infrastructure/Repositories/NotificationRepository.cs` (mở rộng `GetReminderCandidatesAsync` join `Users` để lấy `PhoneNumber` của khách hàng)
- `backend/src/Application/UseCases/Notifications/AppointmentReminderService.cs` (inject `ISmsSender` + `IOptions<SmsOptions>`, chỉ gửi SMS **sau** `SaveChangesAsync` thành công)

Test mở rộng / tạo mới:
- `backend/tests/IntegrationTests/Notifications/FakeSmsSender.cs` (hoặc đặt cạnh `FakeEmailSender` trong thư mục fixture test, đăng ký thay `ISmsSender` trong `WebApplicationFactory`)
- `backend/tests/IntegrationTests/Notifications/AppointmentReminderSmsTests.cs`

- [x] Viết integration test (PostgreSQL thực qua `PostgresFixture`, `FakeClock`, `FakeSmsSender`):
  - `Sms:Enabled = true`: lịch `confirmed` đến hạn nhắc → tạo 1 notification in-app **và** gửi đúng 1 SMS tới `+84...` với tên dịch vụ không dấu + giờ VN.
  - Chạy `SendDueAsync` lần thứ hai ngay sau đó → không tạo thêm notification và **không gửi SMS lần 2** (chống trùng theo `dedup_key`).
  - Lịch được đổi giờ sang ngày/giờ mới → gửi 1 SMS nhắc cho giờ mới.
  - Lịch đặt khi đã nằm trong khung 24h (`BookedInsideWindow`) → không tạo notification và không gửi SMS.
  - Lịch đặt ngay trả tại spa (`pay_at_spa`, chưa có `ServiceEntitlement`) → vẫn suy ra tên dịch vụ từ `OrderItem` và gửi SMS bình thường.
  - Khi `FakeSmsSender` ném exception ở khách thứ nhất trong batch 2 lịch → cả 2 notification in-app vẫn được lưu trong DB, khách thứ hai vẫn nhận SMS bình thường, không văng exception làm hỏng job.
  - Khi `Sms:Enabled = false` → tạo notification in-app, `FakeSmsSender` không nhận bất kỳ lệnh gửi nào.
  - Khi khách có SĐT không hợp lệ/trống → tạo notification in-app, bỏ qua SMS và ghi log cảnh báo.
- [x] Cập nhật `NotificationRepository.GetReminderCandidatesAsync` để đọc thêm `PhoneNumber` từ `Users` trong cùng 1 truy vấn SQL (không N+1).
- [x] Cập nhật `AppointmentReminderService.SendDueAsync`:
  1. Giữ nguyên bước lọc `ReminderWindow`, `GetExistingDedupKeysAsync`, thêm entity `Notification` và `await _unitOfWork.SaveChangesAsync(cancellationToken)`.
  2. Chỉ khi `SaveChangesAsync` thành công (không rơi vào nhánh `ConflictException(DuplicateCode)`) và `_optionsSms.Value.Enabled` là `true`: duyệt danh sách `sentCandidates` vừa thêm, chuẩn hóa SĐT bằng `VietnamPhoneNormalizer`, gọi `_smsSender.SendAsync(...)` trong `try/catch` từng lịch (chỉ rethrow `OperationCanceledException`).
  3. Ghi log số SMS gửi thành công / thất bại (chỉ log `AppointmentId` và `PhoneNumberMask.Mask(...)`).
- [x] Chạy lại toàn bộ test nhóm `Notifications` và `CounterPayment` để đảm bảo không ảnh hưởng luồng nhắc lịch cũ.

---

### 4. Tài liệu & nghiệm thu thực tế với gói Free Twilio

**Tệp** — Chỉnh sửa:
- `docs/specs/notifications.md` (bổ sung mục **SMS nhắc lịch (mở rộng BR-NTF-06)**, cấu hình `Sms:*`, hành vi chống trùng & lỗi cô lập)
- `docs/decisions/open-questions.md` (cập nhật `Q-81`: ghi nhận bổ sung kênh SMS nhắc lịch bật/tắt qua `Sms:Enabled`, mặc định dùng Twilio Trial / `log`)
- `docs/domain/glossary.md` (thêm mục `ISmsSender`, `SmsOptions`, `TwilioSmsSender`)
- `docs/progress.md` (cập nhật ghi chú `UC-SPA-34`)

- [x] Cập nhật đầy đủ 4 file tài liệu trên (giữ nguyên các chỉnh sửa song song đang có của người dùng).
- [ ] Kiểm thử thủ công gói Free Twilio (sau khi bạn điền biến vào `backend/src/API/.env`):
  1. Tạo tài khoản miễn phí tại [twilio.com/try-twilio](https://www.twilio.com/try-twilio), lấy 1 số dùng thử (`FromNumber`), `Account SID`, `Auth Token`.
  2. Thêm số điện thoại VN của bạn (`+84...`) vào **Phone Numbers → Manage → Verified Caller IDs** trên Twilio Console.
  3. Điền vào `backend/src/API/.env`:
     ```env
     SMS_ENABLED=true
     SMS_PROVIDER=twilio
     SMS_TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
     SMS_TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
     SMS_TWILIO_FROM_NUMBER=+1xxxxxxxxxx
     ```
  4. Tạo 1 lịch hẹn cách hiện tại dưới 24 giờ (hoặc chỉnh `Notifications:AppointmentReminderHoursBefore` tạm để khớp giờ hẹn) với tài khoản khách dùng chính SĐT đã verify, chờ 1 chu kỳ `ReminderJob` và kiểm tra tin nhắn SMS nhận trên điện thoại thật.
- [x] Chạy bộ kiểm tra trước khi hoàn tất:
  ```powershell
  dotnet test backend/tests/Domain.Tests/NhuNguyetSpa.Domain.Tests.csproj
  dotnet test backend/tests/IntegrationTests/NhuNguyetSpa.IntegrationTests.csproj --filter "FullyQualifiedName~Notifications|FullyQualifiedName~CounterPayment|FullyQualifiedName~EnvLoader"
  git diff --check
  ```

---

## Lộ trình mở rộng Phase 2 (khi lên Production / nhà mạng VN)

- **Thêm nhà cung cấp VN:** Cài thêm `EsmsSmsSender` hoặc `SpeedSmsSender` triển khai cùng interface `ISmsSender`, thêm `Provider = "esms"` trong `RoutingSmsSender` — không cần sửa `AppointmentReminderService`.
- **Thêm bảng Outbox (`sms_deliveries`, cần 1 migration):** Lưu trạng thái `pending | sent | failed`, `retry_count`, `provider_message_id`, `dedup_key` + `SmsDispatchJob` để tự thử lại tối đa 3 lần khi nhà mạng lỗi tạm thời và cho chủ spa xem lịch sử gửi SMS.
