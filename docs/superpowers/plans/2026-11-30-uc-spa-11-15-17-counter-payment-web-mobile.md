# Kế hoạch triển khai thanh toán tại quầy cho lịch dịch vụ lẻ

> **For agentic workers:** Dùng `superpowers:executing-plans` khi thực hiện trong phiên hoặc `superpowers:subagent-driven-development` khi người dùng chọn giao từng task. Theo dõi bằng các ô bên dưới.

**Mục tiêu** — Khách đặt lịch cho một dịch vụ trên web hoặc app, chọn trả tại spa, nhận lịch xác nhận và trả tiền mặt cho chủ spa trước khi kỹ thuật viên hoàn tất buổi.

**Kiến trúc** — Backend tạo lịch và đơn trong cùng giao dịch. Phương thức trên đơn thể hiện lựa chọn lúc đặt, bản ghi thanh toán thể hiện khoản tiền thực thu. Web và app nhận số tiền cùng các hành động được phép từ API.

**Công nghệ** — ASP.NET Core, EF Core, PostgreSQL, xUnit, Testcontainers, React, Expo, TypeScript, TanStack Query, Vitest và Jest.

**Đặc tả** — [Bổ sung ngày 29/11 trong bookings.md](../../specs/bookings.md#bổ-sung-đề-xuất-ngày-29112026--đặt-dịch-vụ-lẻ-trả-tại-spa). Phần việc theo thứ tự phụ thuộc từ 1 đến 8. Task 6 và 7 cùng dùng kết quả task 5.

## Global Constraints

- Phạm vi là Book Now một dịch vụ lẻ. Đơn cũ và request thiếu phương thức mặc định VNPay. Các luồng 0 đ, trả góp, đặt bằng lượt/gói và callback trễ của VNPay phải qua bộ hồi quy.
- Theo glossary, JSON camelCase, giá trị enum snake_case, lỗi nghiệp vụ tiếng Việt và giờ hẹn theo ADR-0003. Domain/Application dùng DI qua trường `private readonly`. Giữ nguyên quyền hiện hành của kỹ thuật viên.
- Mặc định phiên bản đầu gán `payment.collect` cho chủ spa. Backend lấy người thu từ phiên đăng nhập và số tiền từ đơn. Một lần thu là toàn bộ số còn phải trả.
- Viết test đỏ trước, sửa tối thiểu, chạy lại test đó và bộ hồi quy. Dùng đồng hồ giả/NSubstitute cho unit test, PostgreSQL thực qua PostgresFixture và gateway giả cho integration test.
- FE dùng shared-types → api-client → lib/api → hook → component. Dùng shadcn/shared và token theme ở web, AppScreen/App* và token mobile, mục tiêu chạm từ 48dp. Xử lý `errors[].code`, không tự suy luận quyền. Giữ kiểu TypeScript chặt, giao diện tiếng Việt, giá hiển thị theo vi-VN, giao diện dùng được ở 320px.
- Giữ các chỉnh sửa đang có của người dùng. Người dùng quản lý commit/push. Chỉ cập nhật tài liệu nguồn, migration và các bản sinh liên quan. Tiếp tục ở từng task sau khi test mục tiêu đạt.

### 1. Lưu phương thức đặt lịch và giao dịch thực thu

**Tệp** — `backend/src/Domain/Entities/Order.cs`, `Payment.cs` cùng thư mục, enum mới `backend/src/Domain/Enums/OrderPaymentMethod.cs`, `backend/src/Infrastructure/Persistence/Configurations/{Order,Payment}Configuration.cs`, `docs/spec-source/data_db.py`, migration mới `AddCounterBookingPayment`. Test tại `backend/tests/IntegrationTests/PersistenceModelTests.cs` và `backend/tests/Domain.Tests/Orders/OrderPaymentStateTests.cs`.

- [x] Thêm test migration từ schema liền trước với một đơn VNPay có hạn, một payment cũ. Sau migration đọc được `vnpay`, hạn và trạng thái cũ. Thử ghi hai payment tiền mặt thành công cùng đơn, lần hai phải bị chặn ở CSDL.
- [x] Chạy `dotnet test backend/NhuNguyetSpa.sln --filter "FullyQualifiedName~PersistenceModelTests|FullyQualifiedName~OrderPaymentStateTests"`. Xác nhận lỗi xuất phát từ trường/quy tắc mới.
- [x] Khai báo hai phương thức, thêm FK nullable tới user cho người thu, cho phép hai hạn của đơn/payment nullable. Backfill các đơn cũ thành online. Áp CHECK giữa phương thức và hạn ở đơn; payment tiền mặt thành công có người thu, thời điểm thu và số dương. Đặt unique index có điều kiện trên `payments.order_id` cho `provider = 'cash' AND status = 'succeeded'`. Giữ request code duy nhất và `PaymentPlan` hiện có.

  ```csharp
  public enum OrderPaymentMethod { Vnpay, PayAtSpa }
  // Order
  public OrderPaymentMethod PaymentMethod { get; set; } = OrderPaymentMethod.Vnpay;
  public DateTime? PaymentDueAtUtc { get; set; }
  // Payment
  public Guid? CollectedByUserId { get; set; }
  ```

- [x] Chuyển các kiểu phụ thuộc trực tiếp vào hạn mới trong DTO, projection và kiểm tra thời gian; với VNPay buộc có hạn trước khi dựng URL. Sinh model từ `data_db.py` theo `docs/spec-source/README.md` và migration bằng `dotnet ef migrations add AddCounterBookingPayment --project backend/src/Infrastructure --startup-project backend/src/API`. Chạy lại test trên, gồm kiểm tra model drift.

### 2. Tạo lịch và đơn đúng phương thức

**Tệp** — `backend/src/Application/DTOs/Bookings/BookNowRequest.cs`, `Validators/Bookings/BookNowRequestValidator.cs`, `UseCases/Bookings/CustomerBookingService.cs`, `UseCases/Orders/{OrderPlacement,OrderService,OrderActionPolicy}.cs` (ba đường dẫn cuối tính từ `backend/src/Application`), `backend/src/Infrastructure/Repositories/{OrderRepository,PromotionRepository}.cs`, `backend/src/Application/UseCases/Payments/{OrderExpiryService,PaymentService}.cs`. Test tại `backend/tests/IntegrationTests/Bookings/{CustomerBookingApi,CustomerBookingEndpointsTests,CustomerBookingConcurrencyTests}.cs`.

- [x] Mở rộng helper `CustomerBookingApi.BookNowAsync` bằng hai named argument tùy chọn `paymentMethod` và `expectedTotal`. Viết test từ fixture hiện có, bảo toàn cách gửi request cũ. Ví dụ trong `CustomerBookingEndpointsTests`:

  ```csharp
  var (service, staff) = await _api.SeedServiceWithStaffAsync(price: 650_000);
  var (token, _) = await _api.Booking.LoginCustomerAsync();
  var (response, body) = await _api.BookNowAsync(token, service.Id, Day, At(9), staff.Id,
      paymentMethod: "pay_at_spa", expectedTotal: 650_000);
  response.StatusCode.Should().Be(HttpStatusCode.Created);
  var data = Data(body);
  data.GetProperty("appointment").GetProperty("status").GetString().Should().Be("confirmed");
  data.GetProperty("order").GetProperty("isPayable").GetBoolean().Should().BeFalse();
  ```

- [x] Chạy `dotnet test backend/NhuNguyetSpa.sln --filter FullyQualifiedName~CustomerBooking`. Xác nhận test mới bắt được hành vi hiện tại tạo lịch held.
- [x] Thêm `OrderPaymentMethod? PaymentMethod` và `decimal? ExpectedTotal` ở cuối request. Tái sử dụng giao dịch và khóa ca/khách của BookNow. Tính lại giá + ưu đãi trong giao dịch trước khi so sánh expectedTotal. Nếu khác, trả `409 order_total_changed` và rollback cả lịch, đơn, lượt KM. Cùng idempotency key và cùng lựa chọn trả tài nguyên trước đó; khác phương thức trả `409 idempotency_conflict` ở cả nhánh đọc sớm lẫn nhánh tranh khóa.
- [x] Tổng dương trả tại spa → lịch confirmed có OrderItemId, hạn giữ và hạn thanh toán null, đơn pending, chưa ghi payment/lượt. Gửi sự kiện xác nhận một lần. Tổng 0 → dùng đường cấp lượt miễn phí hiện có sau khi gắn lịch; test chỉ một thông báo xác nhận lịch, không hiện công nợ. Online → giữ nguyên điều kiện giờ cách hạn, retry và release. Preview cho phép xem giá dương dưới ngưỡng, kiểm tra `MinAmount` ở nhánh tạo giao dịch/đơn online tương ứng.
- [x] Sửa truy vấn đơn quá hạn, stale payment, cờ isPayable và lệnh tạo payment để nhận diện phương thức. Ở cả truy vấn đếm lượt KM và projection danh sách KM, đơn tại quầy đang chờ thu tính vào quota đến khi hủy hoặc thanh toán. Viết case đồng hồ qua hạn online, slot sát giờ, hai khách tranh chỗ, promo cuối, 0 đ, đơn trả góp và gọi trực tiếp `/me/orders/{id}/payments` trên đơn tại quầy. Chạy lại nhóm Bookings, Orders và Payments.

### 3. Chủ spa thu tiền và cấp lượt cho đúng lịch

**Tệp** — `backend/src/API/Authorization/Permissions.cs`, `backend/src/API/Controllers/AppointmentsController.cs`, `backend/src/Application/UseCases/Payments/CounterPaymentService.cs` (mới), `EntitlementIssuer.cs` cùng thư mục, `backend/src/Application/DependencyInjection.cs`, `backend/src/Domain/Entities/Appointment.cs`, `backend/src/Infrastructure/Repositories/AppointmentRepository.cs`. Test mới `backend/tests/IntegrationTests/Bookings/CounterPaymentEndpointsTests.cs`.

- [x] Viết test HTTP cho POST dưới đây với token chủ, nhân viên, khách, không token và id lạ (200/403/403/401/404). Chạy `dotnet test backend/NhuNguyetSpa.sln --filter FullyQualifiedName~CounterPaymentEndpointsTests` để thấy endpoint chưa tồn tại.

  ```http
  POST /api/v1/appointments/{appointmentId}/collect-payment
  Authorization: Bearer {ownerToken}
  Content-Length: 0
  ```

- [x] Khai báo policy owner-only và service trả chi tiết quản lý cùng kiểu với GET lịch. Đọc id đơn qua lịch rồi khóa theo thứ tự đơn → lịch trong transaction, đọc lại liên kết và trạng thái tại đó. Đơn đã có khoản cash thành công của lịch này → 200 hiện trạng. Sai phương thức, hủy, no-show hoặc trạng thái không thu được → `409 counter_payment_unavailable`. Tiền là GrandTotal của đơn một lần, request code theo quy ước có sẵn, `PaidAtUtc` từ clock, người thu từ current user.
- [x] Mở rộng cấp lượt để nhận lịch confirmed chưa có lượt, dùng OrderItemId chính xác, chuyển quyền sang booked và gắn ServiceEntitlementId. Giữ đường xử lý online held/hold_expired và gói. Thông báo lúc thu chỉ báo thu thành công. Cả khoản thu, đơn, lượt, lịch và thông báo commit chung.
- [x] Gửi hai request thật bằng `Task.WhenAll`, rồi gửi lại lần thứ ba. Kiểm tra bằng EF một payment thành công, một entitlement trên dòng đơn, đúng người thu, giờ thu và đúng AppointmentId; tổng doanh thu chỉ xuất hiện một lần ở ngày thu. Chạy lại nhóm CounterPayment, PaymentCallback và RevenueReportRepositoryTests.

### 4. Đồng bộ hủy, no-show, nhắc hẹn và hoàn tất buổi

**Tệp** — `backend/src/Application/UseCases/Orders/OrderCancellation.cs`, `UseCases/Bookings/{MyAppointmentService,AppointmentManagementService}.cs`, `UseCases/Care/AppointmentCompletionService.cs`, `UseCases/Notifications/AppointmentReminderService.cs` (điểm kiểm tra hồi quy), `backend/src/Infrastructure/Repositories/NotificationRepository.cs`. Test tại `backend/tests/IntegrationTests/Orders/OrderCancellationTests.cs`, `Bookings/MyAppointmentEndpointsTests.cs`, `Care/CompleteAppointmentEndpointsTests.cs`.

- [x] Viết test hủy từ 2 đầu với cùng sát mốc 24 giờ hiện hành, owner hủy, owner no-show sau giờ bắt đầu, đổi giờ và hủy cạnh tranh với thu. Đọc lại cả lịch và đơn sau mỗi lệnh.

  ```csharp
  // Sau khi khách hủy lịch tại quầy chưa thu.
  (await OrderStatusAsync(orderId)).Should().Be(OrderStatus.Cancelled);
  (await AppointmentAsync(appointmentId)).Status.Should().Be(AppointmentStatus.Cancelled);
  ```

- [x] Chạy `dotnet test backend/NhuNguyetSpa.sln --filter "FullyQualifiedName~OrderCancellationTests|FullyQualifiedName~MyAppointmentEndpointsTests|FullyQualifiedName~CompleteAppointmentEndpointsTests"`. Đảm bảo test mới phản ánh đơn/lịch còn mở hoặc báo sai lỗi.
- [x] Dùng cùng thứ tự khóa với task 3; kiểm tra quyền và cutoff sau khi khóa. Lệnh hủy từ đơn phải tra được cả lịch confirmed chưa thu; hủy lịch/no-show đóng đơn cùng giao dịch. Đổi giờ giữ giá, phương thức và đơn. Tranh chấp thu/hủy: nếu hủy thắng thì thu trả 409, nếu thu thắng thì hủy không thể ghi đè đơn paid, việc hủy lịch đã trả tuân theo chính sách hiện tại.
- [x] Guard hoàn tất trả `409 appointment_payment_required` khi lịch còn chờ thu, trước lỗi thiếu entitlement. Test vòng đời thu → hoàn tất → lượt used. Test reminder qua fake clock cho lịch confirmed trả tại spa chưa có entitlement, hiển thị đúng dịch vụ qua OrderItem và dedup đúng khi chạy hai lần. Nếu projection chỉ đọc entitlement thì mở rộng nguồn dịch vụ ngay tại repository. Chạy lại nhóm đã nêu cùng các test Notifications.

### 5. DTO và client dùng chung

**Tệp** — `backend/src/Application/DTOs/Orders/{OrderDetailDto,OrderListItemDto,MyOrderListItemDto}.cs`, `backend/src/Application/DTOs/Bookings/{MyAppointmentDto,AppointmentDetailDto}.cs` và DTO danh sách tương ứng, `backend/src/Infrastructure/Repositories/{OrderRepository,AppointmentRepository}.cs`, `backend/src/Application/UseCases/Bookings/MyAppointmentReader.cs`, `packages/shared-types/src/{bookings,orders}.ts`, `packages/api-client/src/{appointments,index.test}.ts`.

- [x] Test danh sách/chi tiết bằng customer, owner và assigned staff. Với lịch chờ thu, khách thấy phương thức/số còn thu; owner thấy canCollectPayment; staff thấy lý do chưa được hoàn tất. Lịch hủy trả số cần thu 0, đơn 0 đ không gắn nhãn đã trả tiền mặt. Sau thu, chỉ chi tiết quản lý cần người thu/giờ thu.
- [x] Thêm kiểu shared và method mới vào `OwnerAppointmentsApi`; test URL encode, không gửi số tiền hay người thu, và HTTP idempotency header của BookNow cũ. Hợp đồng tối thiểu:

  ```ts
  export type OrderPaymentMethod = 'vnpay' | 'pay_at_spa';
  // BookNowRequest
  paymentMethod?: OrderPaymentMethod;
  expectedTotal?: number;
  // OwnerAppointmentsApi
  collectPayment(id: string) {
    return this.client.post<undefined, ApiResponse<AppointmentDetail>>(
      `/api/v1/appointments/${encodeURIComponent(id)}/collect-payment`, undefined);
  }
  ```

- [x] Chạy `npm test --workspace @spa/api-client` trước/sau khi nối method. Cập nhật `paymentDueAtUtc` nullable, số còn thu và cờ backend vào DTO tương ứng; bao gồm kiểu chi tiết chăm sóc dùng chung nếu cần cho nút hoàn tất. Bổ sung mã lỗi theo spec vào map lỗi, công khai kiểu qua index của package. Chạy `npm run typecheck --workspace @spa/shared-types` và `npm run typecheck --workspace @spa/api-client`.

### 6. Web — chọn phương thức và thu trong màn có sẵn

**Tệp** — `apps/web/src/features/bookings/components/{BookingView,BookingSummaryCard,BookingSuccessView,AppointmentCard,AppointmentDetailView}.tsx`, `owner/OwnerAppointmentSheet.tsx` cùng cây, `apps/web/src/features/orders/components/{OrderDetailSheet,ExistingOrderCheckout}.tsx`, `owner/OwnerOrderDetailSheet.tsx`, `apps/web/src/features/care/components/StaffAppointmentDetailView.tsx`. Hook quản lý trong `apps/web/src/features/bookings/hooks/owner/`. Thêm `BookingView.test.tsx` cùng thư mục component.

- [x] Viết test mở **Tiếp tục**, đóng dialog/quay lại, chọn trả tại spa, chọn VNPay, lỗi khung giờ và tổng 0 đ. Sau click lần đầu xác minh bookNow chưa được gọi; sau xác nhận tại spa kiểm tra:

  ```ts
  expect(bookNow).toHaveBeenCalledWith(expect.objectContaining({
    body: expect.objectContaining({ paymentMethod: 'pay_at_spa', expectedTotal: 650000 }),
  }));
  expect(startPayment).not.toHaveBeenCalled();
  ```

- [x] Chạy `npm test --workspace @spa/web -- BookingView`. Xây dialog có focus trả về nút gọi, tóm tắt giá sau giảm; chỉ nhánh online hiển thị hạn giữ. Giữ lựa chọn giờ/nhân viên/mã KM khi quay lại. Cùng request dùng lại key khi mất phản hồi; lựa chọn mới sau lỗi giá dùng key mới. Với trả tại spa và 0 đ đi booking/success, với online đi theo đường VNPay và retry hiện tại.
- [x] Chi tiết lịch/đơn, danh sách, trang thành công và mở lại checkout từ URL dùng cờ và số tiền backend. Owner sheet thêm xác nhận theo `canCollectPayment`, hiện tên khách, mã đơn và tiền; chỉ sau mutation thành công mới hiện người thu/giờ thu. Staff xem lý do chặn hoàn tất và refetch khi mở lại. Làm mới query lịch, giờ trống, đơn, lượt đã mua và báo cáo liên quan.
- [x] Test double click, request thất bại hoặc timeout, xung đột, thiếu quyền và màn 320px; nút hoàn tất hoạt động sau refetch từ thiết bị khác. Chạy `npm run web:test` và `npm run web:build`.

### 7. Mobile — checkout của booking và sheet quản lý

**Tệp** — `apps/mobile/src/features/bookings/screens/{NewBookingScreen,BookingSuccessScreen,BookingDetailScreen}.tsx`, `apps/mobile/src/features/orders/screens/{CheckoutScreen,OrderDetailScreen}.tsx`, `apps/mobile/src/features/orders/components/PaymentMethodSelector.tsx`, `apps/mobile/src/features/bookings/components/OwnerAppointmentSheet.tsx`, `apps/mobile/src/features/bookings/hooks/useOwnerAppointments.ts`, `apps/mobile/src/features/care/screens/StaffAppointmentDetailScreen.tsx`. Thêm `CheckoutScreen.test.tsx` bên cạnh màn.

- [x] Viết test Jest cho booking checkout, checkout từ giỏ, gói và đơn đã tồn tại; promo giảm về 0; mất kết nối sau BookNow. Khi đặt trả tại spa assert `expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled()` và route thành công chứa id backend trả về. Với VNPay assert trình duyệt mở đúng paymentUrl.
- [x] Chạy `npm test --workspace @spa/mobile -- CheckoutScreen`. Hiện lựa chọn ở checkout có tham số đặt lịch, lưu key theo payload, giữ ngày/giờ/nhân viên/mã KM khi quay lại và khi phải đăng nhập lại. Khi mất slot, đưa khách về chọn giờ và tải lại availability. Render cảnh báo VNPay theo lựa chọn. Dùng route booking success có sẵn.
- [x] Dùng `OwnerAppointmentsApi.collectPayment(id)` cho sheet chủ; sau mutation tải lại detail/list. Hiện đúng tiền chờ thu, biên nhận đã thu, trạng thái hủy; ẩn hành động thu theo quyền. Sửa guard kiểm tra đơn pending trong BookingDetailScreen để không mở VNPay cho đơn tại quầy. Mở lại màn staff sau thu phải đọc cờ hoàn tất mới.
- [ ] Chạy `npm test --workspace @spa/mobile`, `npm run typecheck --workspace @spa/mobile` và `npm run mobile:export`. Kiểm tra trên máy/emulator việc quay lại checkout, TalkBack, bàn phím/scroll và bấm hai lần ở sheet thu.

### 8. Nghiệm thu xuyên nền tảng và tài liệu phát hành

- [ ] E2E với giá 650.000 đ: khách đặt web, owner thu trên app, staff hoàn tất trên web. Kiểm tra lịch, một payment/entitlement, người thu, ngày doanh thu và thông báo. Đảo web/app để kiểm tra client còn lại. Lặp với promo 100%, slot mất ngay trước xác nhận, đơn bị hủy trước lúc bấm thu, deep link checkout, và VNPay trả kết quả trễ.
- [x] Cập nhật `docs/spec-source/data_api.py` bằng cách thêm endpoint cuối danh sách, cùng `data_rules.py`, `data_screens.py`, `backend/postman/generate_collection.py`, `docs/frontend.md`, `docs/mobile.md`, `docs/progress.md`, `docs/domain/glossary.md`, `docs/decisions/open-questions.md` và phần liên quan trong specs bookings/orders. Sinh lại tài liệu/Postman theo script repo, giữ các chỉnh sửa song song ở glossary/open-questions. Đánh dấu hoàn thành phần đã nghiệm thu.
- [x] Từ repo root, chạy lần lượt các lệnh dưới đây. Ghi riêng kết quả thực chạy cũng như điều kiện môi trường nếu Docker/SDK/thiết bị chưa sẵn sàng.

  ```powershell
  dotnet test backend/NhuNguyetSpa.sln
  npm run typecheck
  npm test
  npm run lint
  npm run web:build
  npm run mobile:export
  git diff --check
  ```

**Đối chiếu nghiệm thu** — BKC-T01/T05 ở task 1–2, BKC-T02 ở task 3, BKC-T03/T04 ở task 3–4; BKC-UI-T01/T02/T03 ở task 5–8. Trường hợp thanh toán xảy ra sau ngày đặt, no-show chưa thu và reminder trước khi cấp lượt đều được kiểm tra riêng.
