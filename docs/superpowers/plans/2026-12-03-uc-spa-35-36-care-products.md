# UC-SPA-35 & UC-SPA-36 Sản phẩm chăm sóc — Backend Implementation Plan

> **For agentic workers:** Implement task-by-task using TDD (unit tests + PostgreSQL integration tests). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chủ spa quản lý danh mục sản phẩm chăm sóc (CRUD, ảnh đại diện trên Cloudinary, nhập hàng loạt từ Excel `.xlsx` kèm file mẫu); kỹ thuật viên ghi nhận các sản phẩm đã dùng cho buổi chăm sóc mình được phân công; kỹ thuật viên và chủ spa xem lại sản phẩm đã dùng trong chi tiết lịch hẹn, lịch sử chăm sóc và chi tiết liệu trình nội bộ (không trả phía khách hàng).

**Architecture:**
- `Domain`: thêm enum `CareProductCategory`, entity `CareProduct` (kèm `ImageUrl`, `SetImage`/`RemoveImage`) và `AppointmentProduct` (chụp `ProductName`/`Brand`, thứ tự `SortOrder`).
- `Application`:
  - `UseCases/CareProducts`: `CareProductService` (CRUD, tìm kiếm không dấu, đếm `usageCount`, xóa cứng chỉ khi chưa dùng), `CareProductImageService` (tái dùng `ImageUploadReader` + `IFileStorage` với publicId `care-products/{id}`), `CareProductImportService` (xuất file mẫu + nhập hàng loạt partial import create-only qua port `ICareProductExcelCodec`).
  - `UseCases/Care`: trích hàm thuần `CareEditWindow` dùng chung giữa `SkinProfileService` và `AppointmentProductService` (cùng khoảng chỉnh sửa BR-CARE-04 / BR-CPR-03); `AppointmentProductService` (`GET`/`PUT /appointments/{id}/products` khóa dòng lịch bằng `GetForUpdateAsync`); cập nhật `AppointmentCompletionService` kiểm tra `CareProducts:RequireToComplete` (mặc định `false`); mở rộng DTO nội bộ (`AppointmentDetailDto.ProductsUsed`, `TreatmentSessionDto.ProductsUsed`, `CareHistoryItemDto.ProductCount`).
- `Infrastructure`: EF configurations (`CareProductConfiguration`, `AppointmentProductConfiguration`), migration `AddCareProducts` (chỉ mục duy nhất không dấu `ux_care_products_name_unaccent`), `CareProductRepository`, `AppointmentProductRepository`, `ClosedXmlCareProductExcelCodec` (tái dùng `ClosedXML 0.105.0` đã có), `UnitOfWork.Translate`, `FullDataSeeder`.
- `API`: `CareProductsController` (9 endpoints `/api/v1/care-products*`), mở rộng `AppointmentCareController` (2 endpoints `/api/v1/appointments/{id}/products`), quyền `Permissions.CareProductManage` (`care_product.manage`).

**Tech Stack:** .NET 9, EF Core 9 + Npgsql, FluentValidation, ClosedXML 0.105.0, Cloudinary (`IFileStorage`), xUnit + NSubstitute, Testcontainers PostgreSQL (`PostgresFixture`, `AuthApiFactory`).

**Spec:** [docs/specs/care-products.md](../../specs/care-products.md) (đã duyệt 03/12/2026; Q-92…Q-96, Q-98 đã chốt).

## Global Constraints

- Tên code, bảng, cột, route theo [docs/domain/glossary.md](../../domain/glossary.md): `CareProduct` (`care_products`), `AppointmentProduct` (`appointment_products`), `CareProductCategory`, route `/api/v1/care-products` và `/api/v1/appointments/{id}/products`.
- Thông điệp lỗi tiếng Việt có dấu; mã lỗi `snake_case`: `care_product_not_found`, `care_product_exists`, `care_product_in_use`, `care_product_inactive`, `care_products_too_early`, `care_products_locked`, `care_products_required`, `import_file_invalid`, `import_file_too_large`, `import_too_many_rows`, `import_empty` (cùng các mã có sẵn `file_required`, `file_type_not_allowed`, `file_too_large`, `storage_error`, `appointment_not_found`, `appointment_not_assigned`, `appointment_status_invalid`, `validation_error`).
- DI bằng constructor vào field `private readonly _camelCase`; không primary constructor cho dependency.
- Không sửa tay `docs/domain/data-model.md` — sửa `docs/spec-source/data_db.py`, `data_api.py`, `data_rules.py`, `data_screens.py` và chạy script sinh lại; chỉ thêm dòng API mới ở **cuối** `data_api.py` (`SPA-API-123…133`).
- Không đổi hành vi, response hay mã lỗi của các UC đã xong; **không** thêm trường sản phẩm vào API phía khách hàng (`/me/service-history`, `/me/treatments`, `/me/appointments`); toàn bộ test hiện có + `PersistenceModelTests` phải pass.
- Cấu hình mới `CareProducts:*` trong `appsettings.json` (có `ValidateDataAnnotations`/`Validate` + `ValidateOnStart`): `MaxPerAppointment = 15`, `RequireToComplete = false`, `MaxImportRows = 500`, `MaxImportFileSizeMb = 5`. Không có biến `.env` mới (ảnh tái dùng Cloudinary hiện có).
- TDD: unit test (NSubstitute, `IDateTimeProvider` giả) + integration test (`PostgresFixture`, `AuthApiFactory`, `FakeFileStorage`); đủ `CPR-T01…T17`.
- Cập nhật `docs/progress.md`, `docs/domain/glossary.md`, `docs/decisions/open-questions.md`, Postman (`backend/postman/generate_collection.py`).
- Git do người dùng tự chạy: không commit/push trừ khi được yêu cầu; không thêm dòng Co-Authored-By hay "Generated with".

## Review Focus

1. **Snapshot bất biến (BR-CPR-04):** Sửa tên/thương hiệu hoặc ngừng dùng `CareProduct` không làm đổi `product_name`/`brand` trong lịch hẹn đã ghi; khi KTV gọi `PUT /appointments/{id}/products` sửa ghi chú hoặc thêm SP khác, các dòng SP đã có (kể cả đã ngừng dùng) vẫn giữ snapshot cũ, còn thêm mới SP ngừng dùng trả `409 care_product_inactive`.
2. **Đếm & khóa đồng thời (BR-CPR-02, BR-CPR-06):** `ux_care_products_name_unaccent` bắt trùng tên kể cả 2 request đồng thời (`UnitOfWork.Translate` → `409 care_product_exists`); `PUT /appointments/{id}/products` khóa dòng lịch bằng `GetForUpdateAsync` trong `ExecuteInTransactionAsync` để 2 request đồng thời không trộn danh sách.
3. **Upload/xóa ảnh an toàn (BR-CPR-07):** Lưu DB chỉ sau khi `IFileStorage.UploadImageAsync`/`DeleteImageAsync` thành công; xóa cứng SP có ảnh thì xóa DB trước, sau đó xóa ảnh trên storage (lỗi xóa ảnh chỉ log cảnh báo, không rollback).
4. **Nhập Excel từng phần (BR-CPR-08, Q-98):** Validate file-level trước (`.xlsx`, ≤ 5 MB, header hợp lệ, 1..500 dòng không rỗng) → trả `400` nếu lỗi file; row-level chấp nhận cả enum code và nhãn tiếng Việt không dấu, kiểm tra trùng tên với DB **và** với dòng hợp lệ trước đó trong cùng file (normalized không dấu + lowercase), insert các dòng hợp lệ và trả đủ `errors[]` theo `rowNumber`.
5. **Chỉ hiển thị nội bộ (Q-94):** Kiểm tra endpoint khách (`/me/service-history`, `/me/treatments`, `/me/appointments`) hoàn toàn không chứa `productsUsed` và khách gọi `/care-products` hay `/appointments/{id}/products` nhận `403`.

---

### Task 1: Cập nhật spec-source & sinh lại tài liệu chuẩn

**Files:**
- Modify: `docs/spec-source/data_db.py` (thêm bảng `care_products`, `appointment_products` và enum `CareProductCategory`)
- Modify: `docs/spec-source/data_api.py` (append 11 dòng `SPA-API-123…133` vào cuối danh sách)
- Modify: `docs/spec-source/data_rules.py` (thêm `BR-CPR-01…08` và quyền `care_product.manage`)
- Modify: `docs/spec-source/data_screens.py` (thêm `SCR-W42`, cập nhật mô tả `SCR-W27`, `SCR-M26`, `SCR-W28`, `SCR-M27`)
- Regenerate: `docs/domain/data-model.md` (chạy `python docs/spec-source/build_markdown.py docs/domain/data-model.md`)

- [ ] **Step 1:** Thêm định nghĩa 2 bảng `care_products`, `appointment_products` và enum `CareProductCategory` vào `docs/spec-source/data_db.py`.
- [ ] **Step 2:** Append 11 endpoint mới vào cuối `docs/spec-source/data_api.py` (`SPA-API-123…133`), không thay đổi thứ tự các dòng cũ.
- [ ] **Step 3:** Bổ sung `BR-CPR-01…08`, RBAC `care_product.manage` trong `data_rules.py` và màn hình `SCR-W42` trong `data_screens.py`.
- [ ] **Step 4:** Chạy `python docs/spec-source/build_markdown.py docs/domain/data-model.md` để sinh lại `data-model.md` (kiểm tra diff khớp 100% với spec).

---

### Task 2: Domain — Enum, Entity & Unit Test

**Files:**
- Create: `backend/src/Domain/Enums/CareProductCategory.cs`
- Create: `backend/src/Domain/Entities/CareProduct.cs`
- Create: `backend/src/Domain/Entities/AppointmentProduct.cs`
- Test: `backend/tests/Domain.Tests/CareProducts/CareProductTests.cs`

**Interfaces:**
- `CareProductCategory`: `Cleanser`, `Toner`, `Exfoliant`, `Serum`, `Mask`, `Moisturizer`, `Sunscreen`, `MassageOil`, `HairCare`, `BodyCare`, `Other`.
- `CareProduct : BaseAuditableEntity`: `Name`, `Brand?`, `Category`, `Description?`, `ImageUrl?`, `IsActive`; factory `CareProduct.Create(name, brand, category, description)`, methods `Update(name, brand, category, description, isActive)`, `SetImage(imageUrl)`, `RemoveImage()`.
- `AppointmentProduct : BaseAuditableEntity`: `AppointmentId`, `CareProductId`, `ProductName`, `Brand?`, `Note?`, `SortOrder`, navigation `Appointment`, `CareProduct`; factory `AppointmentProduct.Create(appointmentId, careProductId, productName, brand, note, sortOrder)`.

- [ ] **Step 1:** Viết unit tests thất bại trong `CareProductTests.cs` (trim/normalize null, `Update`, `SetImage`/`RemoveImage`, `AppointmentProduct.Create` kiểm tra `sortOrder >= 1` và `note`).
- [ ] **Step 2:** Cài đặt `CareProductCategory`, `CareProduct`, `AppointmentProduct`.
- [ ] **Step 3:** Chạy `dotnet test backend/NhuNguyetSpa.sln -c Release --filter "FullyQualifiedName~CareProductTests"` → PASS.

---

### Task 3: Infrastructure Persistence — EF Configurations, Migration `AddCareProducts`, `UnitOfWork.Translate`

**Files:**
- Create: `backend/src/Infrastructure/Persistence/Configurations/CareProductConfiguration.cs`
- Create: `backend/src/Infrastructure/Persistence/Configurations/AppointmentProductConfiguration.cs`
- Modify: `backend/src/Infrastructure/Persistence/AppDbContext.cs` (thêm `DbSet<CareProduct>`, `DbSet<AppointmentProduct>`)
- Modify: `backend/src/Infrastructure/Persistence/UnitOfWork.cs` (ánh xạ `ux_care_products_name_unaccent` → `care_product_exists`, `ux_appointment_products_appointment_product` → `validation_error`)
- Create: Migration `AddCareProducts` (`backend/src/Infrastructure/Persistence/Migrations/*_AddCareProducts.cs`, gồm SQL `CREATE UNIQUE INDEX ux_care_products_name_unaccent ON care_products (lower(public.f_unaccent(name)))` và `DROP INDEX` ở `Down`)

- [ ] **Step 1:** Tạo `CareProductConfiguration` (`varchar(150)`, `varchar(100)`, `varchar(30)` CHECK `CareProductCategory`, `varchar(1000)`, `varchar(500)`, `is_active` default `true`, `const UniqueName = "ux_care_products_name_unaccent"`) và `AppointmentProductConfiguration` (`FK appointments CASCADE`, `FK care_products RESTRICT`, `CHECK sort_order >= 1`, `ux_appointment_products_appointment_product`, `ix_appointment_products_care_product_id`).
- [ ] **Step 2:** Đăng ký `DbSet` trong `AppDbContext` và map constraint trong `UnitOfWork.Translate`.
- [ ] **Step 3:** Tạo migration `AddCareProducts` và bổ sung SQL cho `ux_care_products_name_unaccent`.
- [ ] **Step 4:** Chạy `dotnet test backend/NhuNguyetSpa.sln -c Release --filter "FullyQualifiedName~PersistenceModelTests"` → PASS.

---

### Task 4: Application — Options, Contracts, DTOs, Validators & `CareEditWindow`

**Files:**
- Create: `backend/src/Application/Common/Options/CareProductsOptions.cs` (`SectionName = "CareProducts"`, `MaxPerAppointment = 15`, `RequireToComplete = false`, `MaxImportRows = 500`, `MaxImportFileSizeMb = 5`)
- Create: `backend/src/Application/DTOs/CareProducts/CareProductDtos.cs` (`CareProductDto`, `CareProductListQuery`, `CareProductSearchCriteria`, `CreateCareProductRequest`, `UpdateCareProductRequest`, `CareProductImportRowErrorDto`, `CareProductImportResultDto`, `CareProductImportRow`)
- Create: `backend/src/Application/DTOs/Care/AppointmentProductDtos.cs` (`AppointmentProductItemDto`, `AppointmentProductsDto`, `AppointmentProductSummaryDto`, `SaveAppointmentProductItem`, `SaveAppointmentProductsRequest`)
- Modify: `backend/src/Application/DTOs/Bookings/AppointmentDetailDto.cs` (thêm `IReadOnlyList<AppointmentProductSummaryDto> ProductsUsed`)
- Modify: `backend/src/Application/DTOs/Treatments/TreatmentManageDtos.cs` (thêm `IReadOnlyList<AppointmentProductSummaryDto> ProductsUsed` trên `TreatmentSessionDto`)
- Modify: `backend/src/Application/DTOs/Care/CareHistoryDtos.cs` (thêm `int ProductCount` trên `CareHistoryItemDto`)
- Create: `backend/src/Application/Interfaces/Repositories/ICareProductRepository.cs`
- Create: `backend/src/Application/Interfaces/Repositories/IAppointmentProductRepository.cs`
- Create: `backend/src/Application/Interfaces/Services/CareProducts/ICareProductService.cs`
- Create: `backend/src/Application/Interfaces/Services/CareProducts/ICareProductImageService.cs`
- Create: `backend/src/Application/Interfaces/Services/CareProducts/ICareProductImportService.cs`
- Create: `backend/src/Application/Interfaces/Services/CareProducts/ICareProductExcelCodec.cs`
- Create: `backend/src/Application/Interfaces/Services/Care/IAppointmentProductService.cs`
- Create: `backend/src/Application/UseCases/Care/CareEditWindow.cs` (gom logic dùng chung với `SkinProfileService`)
- Modify: `backend/src/Application/UseCases/Care/SkinProfileService.cs` (gọi `CareEditWindow`, giữ nguyên 100% hành vi & mã lỗi cũ)
- Create: `backend/src/Application/UseCases/CareProducts/CareProductErrors.cs`, `CareProductCategoryLabels.cs`, `CareProductValidators.cs`
- Create: `backend/src/Application/UseCases/Care/AppointmentProductValidators.cs`
- Modify: `backend/src/Application/UseCases/Care/CareErrors.cs` (thêm `CareProductsTooEarly`, `CareProductsLocked`, `CareProductsRequired`)

- [ ] **Step 1:** Định nghĩa `CareProductsOptions`, các DTO mới và mở rộng các DTO nội bộ (giữ giá trị mặc định/optional hợp lý để không phá vỡ call-site hiện có).
- [ ] **Step 2:** Trích `CareEditWindow` và kiểm tra hồi quy `SkinProfileServiceTests` vẫn pass.
- [ ] **Step 3:** Tạo validators cho CRUD `CareProduct` (`BR-CPR-01`) và `SaveAppointmentProductsRequest` (`BR-CPR-06`: tối đa `MaxPerAppointment`, không trùng `CareProductId`, `Note` ≤ 255).

---

### Task 5: Application & Infrastructure — UC-SPA-35 (CRUD, Ảnh & Nhập Excel)

**Files:**
- Create: `backend/src/Infrastructure/Repositories/CareProductRepository.cs` (tìm kiếm `f_unaccent` trên `name`/`brand`, lọc `category`/`isActive`, đếm `usageCount`, `ExistsByNameAsync`, `GetAllNormalizedNamesAsync`)
- Create: `backend/src/Infrastructure/Services/CareProducts/ClosedXmlCareProductExcelCodec.cs` (sinh template `SanPham` + `HuongDan` với dropdown validation; đọc `.xlsx` bỏ qua dòng trống, trả `IReadOnlyList<CareProductImportRow>`, kiểm tra cấu trúc cột bắt buộc)
- Create: `backend/src/Application/UseCases/CareProducts/CareProductService.cs`
- Create: `backend/src/Application/UseCases/CareProducts/CareProductImageService.cs`
- Create: `backend/src/Application/UseCases/CareProducts/CareProductImportService.cs`
- Modify: `backend/src/Application/DependencyInjection.cs`, `backend/src/Infrastructure/DependencyInjection.cs`, `backend/src/API/appsettings.json`
- Test: `backend/tests/Application.Tests/CareProducts/CareProductServiceTests.cs`
- Test: `backend/tests/Application.Tests/CareProducts/CareProductImageServiceTests.cs`
- Test: `backend/tests/Application.Tests/CareProducts/CareProductImportServiceTests.cs`

- [ ] **Step 1:** Viết unit tests thất bại cho:
  - `CareProductServiceTests`: tạo, trùng tên (`409`), sửa, ngừng dùng, xóa chưa dùng (`204`, xóa ảnh nếu có; lỗi xóa ảnh không làm fail), xóa đã dùng (`409 care_product_in_use`), staff gọi `ListAsync` với `status=inactive` vẫn bị ép `isActive=true`.
  - `CareProductImageServiceTests`: upload JPEG/PNG/WebP, sai định dạng, vượt 5 MB, lỗi storage `502`, xóa ảnh 2 lần idempotent.
  - `CareProductImportServiceTests`: file sai/rỗng/vượt 5 MB/vượt 500 dòng → `400`; file hỗn hợp gồm enum code + nhãn tiếng Việt + trùng DB + trùng trong file + dòng sai → tạo dòng hợp lệ & báo đúng `rowNumber` + `code`.
- [ ] **Step 2:** Cài đặt `CareProductRepository`, `ClosedXmlCareProductExcelCodec`, `CareProductService`, `CareProductImageService`, `CareProductImportService` và đăng ký DI + `CareProductsOptions`.
- [ ] **Step 3:** Chạy unit tests `CareProducts` → PASS.

---

### Task 6: Application & Infrastructure — UC-SPA-36 & Xem Nội Bộ

**Files:**
- Create: `backend/src/Infrastructure/Repositories/AppointmentProductRepository.cs` (`GetByAppointmentIdAsync`, `GetByAppointmentIdsAsync`, `GetCountsByAppointmentIdsAsync`, `ReplaceAsync`, `HasAnyForAppointmentAsync`)
- Create: `backend/src/Application/UseCases/Care/AppointmentProductService.cs` (`GetAsync`, `SaveAsync`)
- Modify: `backend/src/Application/UseCases/Care/AppointmentCompletionService.cs` (khi `CareProductsOptions.RequireToComplete == true` và chưa có sản phẩm nào → `409 care_products_required`)
- Modify: `backend/src/Application/UseCases/Bookings/AppointmentManagementService.cs` (điền `ProductsUsed` vào `AppointmentDetailDto`)
- Modify: `backend/src/Application/UseCases/Treatments/TreatmentManagementService.cs` (điền `ProductsUsed` vào từng `TreatmentSessionDto` của `GET /treatments/{id}`)
- Modify: `backend/src/Application/UseCases/Care/CareHistoryService.cs` (điền `ProductCount` vào `CareHistoryItemDto`)
- Test: `backend/tests/Application.Tests/Care/AppointmentProductServiceTests.cs`

- [ ] **Step 1:** Viết unit tests thất bại trong `AppointmentProductServiceTests.cs` (đọc owner/staff, `canEdit`/`editDeadlineDate`, lưu 2 SP + ghi chú, rỗng xóa hết, giữ snapshot cũ + cho giữ SP ngừng dùng đã có, chặn thêm mới SP ngừng dùng, chặn quá sớm/quá 7 ngày/sai trạng thái/chưa phân công, `RequireToComplete = true` trả `409 care_products_required`).
- [ ] **Step 2:** Cài đặt `AppointmentProductRepository`, `AppointmentProductService` (dùng `ExecuteInTransactionAsync` + `GetForUpdateAsync`), cập nhật `AppointmentCompletionService`, `AppointmentManagementService`, `TreatmentManagementService`, `CareHistoryService`.
- [ ] **Step 3:** Chạy unit tests `Care` + `Bookings` + `Treatments` → PASS.

---

### Task 7: API Controllers, RBAC & Integration Tests (`CPR-T01…T17`)

**Files:**
- Modify: `backend/src/API/Authorization/Permissions.cs` (thêm `CareProductManage = "care_product.manage"` cho `Roles.Owner`)
- Create: `backend/src/API/Controllers/CareProductsController.cs` (9 endpoints: `GET /`, `GET /{id}`, `POST /`, `PUT /{id}`, `DELETE /{id}`, `POST /{id}/image`, `DELETE /{id}/image`, `GET /import-template`, `POST /import`)
- Modify: `backend/src/API/Controllers/AppointmentCareController.cs` (thêm `GET /appointments/{id}/products`, `PUT /appointments/{id}/products`)
- Test: `backend/tests/IntegrationTests/CareProducts/CareProductsApiTests.cs` (`CPR-T01…T08`)
- Test: `backend/tests/IntegrationTests/CareProducts/AppointmentProductsApiTests.cs` (`CPR-T09…T16` kể cả concurrent `PUT` `CPR-T15` và kiểm tra endpoint khách hàng không lộ `productsUsed`)

- [ ] **Step 1:** Thêm `Permissions.CareProductManage`, tạo `CareProductsController` và mở rộng `AppointmentCareController`.
- [ ] **Step 2:** Viết integration tests phủ đủ `CPR-T01…T16` dùng `PostgresFixture` + `AuthApiFactory` + `FakeFileStorage` (bao gồm kiểm tra file `.xlsx` thật sinh từ `/import-template` có thể upload ngược lại vào `/import`).
- [ ] **Step 3:** Chạy toàn bộ test suite (`CPR-T17` hồi quy): `dotnet test backend/NhuNguyetSpa.sln -c Release` → PASS 100%.

---

### Task 8: Seed Data, Postman & Tài liệu

**Files:**
- Modify: `backend/src/Infrastructure/Persistence/Seed/FullDataSeeder.cs` (seed ~15 `CareProduct` trải đều các loại, gắn 1–3 `AppointmentProduct` vào các lịch `completed`)
- Modify: `backend/postman/generate_collection.py` & chạy lại sinh Postman collection
- Modify: `docs/progress.md` (cập nhật trạng thái backend UC-SPA-35, UC-SPA-36 → ✅)

- [ ] **Step 1:** Bổ sung seed idempotent trong `FullDataSeeder` (kiểm tra trùng tên không dấu trước khi thêm).
- [ ] **Step 2:** Cập nhật `backend/postman/generate_collection.py` thêm folder `Care Products` & endpoint `/appointments/{id}/products`, chạy sinh lại JSON Postman.
- [ ] **Step 3:** Cập nhật `docs/progress.md` và chạy lại `dotnet build backend/NhuNguyetSpa.sln -c Release` + `dotnet test backend/NhuNguyetSpa.sln -c Release` xác nhận sạch 100%.
