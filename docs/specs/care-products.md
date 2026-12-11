# Sản phẩm chăm sóc — đặc tả

- **Nhóm:** `CareProducts` (mới), mở rộng `Care`, ảnh hưởng `Treatments` (nội bộ) · **Nguồn:** ĐX (ngoài 34 UC của DA; thêm UC-SPA-35, 36, mở rộng UC-SPA-26 và chi tiết lịch/liệu trình nội bộ)
- **Entity:** **mới** `CareProduct` (`care_products`), **mới** `AppointmentProduct` (`appointment_products`); đọc `Appointment` — xem [glossary](../domain/glossary.md), [data-model](../domain/data-model.md)
- **Spec liên quan:** [care.md](care.md) (hồ sơ da, dị ứng, hoàn thành buổi), [catalog.md](catalog.md) (cơ chế ảnh `IFileStorage` / Cloudinary), [purchases-treatments.md](purchases-treatments.md) (liệu trình nội bộ).
- **Trạng thái:** đặc tả 25/11/2026, **cập nhật 03/12/2026** (bỏ thành phần & so khớp dị ứng tự động, chỉ hiển thị nội bộ cho KTV & chủ spa, **bổ sung ảnh sản phẩm & nhập hàng loạt từ Excel**). **Đã duyệt 03/12/2026.**
- **Quyết định:** Q-92…Q-96, Q-98 trong [open-questions.md](../decisions/open-questions.md).

## Mục tiêu

Spa ghi lại **sản phẩm đã dùng trong từng buổi chăm sóc** phục vụ theo dõi nội bộ, chọn từ danh mục do chủ spa quản lý:

1. **Chủ spa** quản lý danh mục sản phẩm: tên, thương hiệu, loại, mô tả, **ảnh đại diện**, trạng thái đang dùng/ngừng dùng, và hỗ trợ **nhập hàng loạt từ file Excel (`.xlsx`)** kèm tải file mẫu.
2. **Kỹ thuật viên** chọn các sản phẩm đã dùng (kèm ghi chú ngắn nếu cần) cho lịch hẹn mình được phân công.
3. **Kỹ thuật viên buổi sau** và **chủ spa** xem lại *"Buổi này đã dùng sản phẩm gì"* trong chi tiết lịch hẹn, lịch sử khách đã chăm sóc và chi tiết liệu trình nội bộ, giúp chăm sóc liền mạch.

**Không làm** (`CPR-LATER`, cuối file): danh sách thành phần và so khớp dị ứng tự động, hiển thị cho khách hàng, tồn kho, nhập/xuất kho, định mức sản phẩm theo dịch vụ, giá vốn, bán sản phẩm cho khách, màn danh mục chủ spa trên mobile.

## Use case

### UC-SPA-35 — Quản lý danh mục sản phẩm chăm sóc (mới, ĐX)

| Mục            | Nội dung                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Actor          | Chủ spa (xem danh sách đang dùng: cả nhân viên)                                                                  |
| Mô tả          | Chủ spa thêm, sửa, đổi/xóa ảnh, ngừng dùng/dùng lại, xóa khi chưa dùng và nhập hàng loạt sản phẩm từ file Excel  |
| Tiền điều kiện | Đã đăng nhập, `role = owner` (quyền mới `care_product.manage`)                                                   |
| Input          | `name`, `brand?`, `category`, `description?`, `isActive`; file ảnh (`POST /image`); file Excel (`.xlsx`)         |
| Output         | Sản phẩm trong danh mục; danh sách có tìm kiếm, lọc, số lần đã dùng; báo cáo kết quả nhập Excel                  |

**Luồng chính**

1. Chủ spa mở "Sản phẩm chăm sóc" (`GET /care-products`), tìm theo tên hoặc thương hiệu (không dấu), lọc theo loại và trạng thái.
2. Chọn "Thêm sản phẩm", nhập thông tin, client gọi `POST /care-products`.
3. Hệ thống kiểm tra dữ liệu (BR-CPR-01) và tên không trùng (BR-CPR-02), lưu với `is_active = true`. Trả `201` + `Location`.

**Luồng rẽ nhánh**

- A1. **Sửa:** `PUT /care-products/{id}` thay toàn bộ trường thông tin (không đụng `image_url`). Lịch hẹn đã ghi sản phẩm giữ **tên và thương hiệu lúc dùng** (BR-CPR-04), không đổi theo.
- A2. **Ngừng dùng / dùng lại:** `PUT` với `isActive = false/true`. Sản phẩm ngừng dùng không hiện trong ô chọn của kỹ thuật viên, nhưng vẫn hiện ở các buổi đã ghi.
- A3. **Xóa:** `DELETE /care-products/{id}` chỉ khi chưa buổi nào dùng (BR-CPR-05). Đã dùng thì phải ngừng dùng. Nếu sản phẩm có ảnh thì xóa ảnh trên storage sau khi xóa bản ghi (lỗi xóa ảnh ghi log, không hoàn tác).
- A4. **Tải / xóa ảnh sản phẩm:** `POST /care-products/{id}/image` (multipart `file`) tải lên Cloudinary (`care-products/{id}`) theo cùng quy tắc ảnh dịch vụ (BR-CPR-07); `DELETE /care-products/{id}/image` xóa ảnh (idempotent nếu chưa có ảnh).
- A5. **Nhập hàng loạt từ Excel:**
  1. Chủ spa tải file mẫu `GET /care-products/import-template` (`care-products-template.xlsx`, gồm sheet `SanPham` có 2 dòng ví dụ + dropdown chọn loại/trạng thái và sheet `HuongDan` liệt kê 11 loại sản phẩm).
  2. Chủ spa điền danh sách sản phẩm rồi tải lên qua `POST /care-products/import` (multipart `file`).
  3. Hệ thống kiểm tra định dạng `.xlsx`, kích thước ≤ `MaxImportFileSizeMb` (5 MB), header hợp lệ, số dòng dữ liệu ≤ `MaxImportRows` (500). Với từng dòng không rỗng: kiểm tra dữ liệu (BR-CPR-01), chấp nhận cột `Loai` theo **mã enum** hoặc **nhãn tiếng Việt không dấu**, kiểm tra trùng tên (với DB và với dòng trước trong cùng file). Các dòng hợp lệ được thêm mới; dòng lỗi/trùng tên được ghi nhận chi tiết số dòng và lý do, trả `200 CareProductImportResultDto` (BR-CPR-08, Q-98).

**Ngoại lệ**

- E1. Dữ liệu sai (thiếu tên, quá độ dài, `category` sai) → `400 validation_error`.
- E2. Trùng tên (không phân biệt hoa thường, dấu, khoảng trắng hai đầu; cả hai yêu cầu đồng thời, chặn bằng `ux_care_products_name_unaccent`) → `409 care_product_exists`.
- E3. Xóa sản phẩm đã được dùng → `409 care_product_in_use`.
- E4. Lỗi ảnh: thiếu file → `400 file_required`; sai định dạng (ngoài JPEG/PNG/WebP) → `400 file_type_not_allowed`; vượt 5 MB → `400 file_too_large`; lỗi dịch vụ lưu trữ → `502 storage_error`.
- E5. Lỗi file Excel nhập hàng loạt: thiếu file → `400 file_required`; sai định dạng/không phải `.xlsx` hoặc thiếu cột bắt buộc → `400 import_file_invalid`; vượt 5 MB → `400 import_file_too_large`; vượt 500 dòng → `400 import_too_many_rows`; không có dòng dữ liệu nào → `400 import_empty`.
- E6. Không tồn tại → `404 care_product_not_found`; chưa đăng nhập → `401`; nhân viên hoặc khách gọi endpoint ghi/import → `403`.

**Quy tắc áp dụng:** BR-CPR-01, 02, 04, 05, 07, 08, RBAC `care_product.manage`.

### UC-SPA-36 — Ghi nhận sản phẩm dùng trong buổi chăm sóc (mới, ĐX)

| Mục            | Nội dung                                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Actor          | Nhân viên (xem: cả chủ spa)                                                                                                    |
| Mô tả          | Kỹ thuật viên chọn các sản phẩm đã dùng cho một lịch hẹn mình được phân công                                                   |
| Tiền điều kiện | `role = staff` (quyền `care.write`); là nhân viên **được phân công** lịch (BR-CARE-01); lịch trong khoảng được ghi (BR-CPR-03) |
| Input          | Lịch hẹn; `products[]: { careProductId, note? }`                                                                               |
| Output         | Danh sách sản phẩm của lịch được thay bằng danh sách mới                                                                       |

**Luồng chính** (vào từ chi tiết buổi chăm sóc SCR-W27 / SCR-M26, tab "Sản phẩm")

1. Client tải danh sách đã ghi `GET /appointments/{id}/products` và danh sách sản phẩm đang dùng `GET /care-products` (có tìm kiếm/lọc theo loại).
2. Kỹ thuật viên chọn sản phẩm (tùy chọn ghi chú từng sản phẩm, ví dụ "vùng chữ T"), bấm lưu. Client gọi `PUT /appointments/{id}/products`.
3. Trong một giao dịch: khóa dòng lịch hẹn (`GetForUpdateAsync`, như hoàn thành buổi) → kiểm tra phân công (BR-CARE-01), khoảng được ghi (BR-CPR-03), sản phẩm tồn tại và đang dùng (sản phẩm đã có trong lịch thì được giữ dù đã ngừng dùng, BR-CPR-04).
4. Xóa danh sách cũ, ghi danh sách mới theo thứ tự gửi lên (`sort_order` 1..n), chụp `product_name`, `brand`. Trả `200 AppointmentProductsDto`.

**Luồng rẽ nhánh**

- A1. **Danh sách rỗng** → xóa hết sản phẩm của lịch (khi ghi nhầm).
- A2. **Chủ spa xem** `GET /appointments/{id}/products` của mọi lịch, không ghi.
- A3. **Hoàn thành buổi** (UC-SPA-28) không bắt buộc đã ghi sản phẩm, trừ khi bật `CareProducts:RequireToComplete` → `409 care_products_required` (mặc định tắt, Q-95).

**Ngoại lệ**

- E1. Dữ liệu sai (trùng `careProductId` trong danh sách, quá `CareProducts:MaxPerAppointment`, `note` > 255) → `400 validation_error`.
- E2. Sản phẩm không tồn tại → `404 care_product_not_found`; sản phẩm ngừng dùng chưa có trong lịch → `409 care_product_inactive`.
- E3. Lịch không ở trạng thái/thời điểm cho phép → như hồ sơ da: `409 appointment_status_invalid`, `400 care_products_too_early`, `409 care_products_locked`.
- E4. Không được phân công → `403 appointment_not_assigned`; lịch không tồn tại → `404 appointment_not_found`; `401`; khách, chủ spa ghi → `403`.

**Quy tắc áp dụng:** BR-CARE-01, BR-CPR-03, 04, 06, BR-SEC-01, RBAC `care.write`.

### UC-SPA-26 & xem nội bộ — Xem sản phẩm đã dùng (thay đổi)

- **Nhân viên** (lịch sử khách đã chăm sóc UC-SPA-26, chi tiết lịch `GET /appointments/{id}`): thêm `productsUsed: [{ careProductId, name, brand, imageUrl, note }]` theo `sort_order` và `CareHistoryItemDto.productCount`, để buổi sau xem buổi trước dùng gì.
- **Chủ spa** (`GET /treatments/{id}` chi tiết liệu trình nội bộ, chi tiết lịch `GET /appointments/{id}`): như nhân viên.
- **Khách hàng:** **không** trả sản phẩm đã dùng trên các endpoint khách (`/me/service-history`, `/me/treatments`, `/me/appointments`) (Q-94).

## Business rules

| Mã        | Quy tắc                                                                                                                                                                                                                                                                  | Enforce ở đâu                         | Nguồn     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- | --------- |
| BR-CPR-01 | Sản phẩm: `name` 1–150 ký tự (trim); `brand` ≤ 100, rỗng → null; `category` ∈ `CareProductCategory`; `description` ≤ 1000, rỗng → null                                                                                                                                   | Validator + Application               | ĐX        |
| BR-CPR-02 | Tên sản phẩm duy nhất, không phân biệt hoa thường và dấu (`ux_care_products_name_unaccent` trên `lower(f_unaccent(name))`, như danh mục dịch vụ); vi phạm `23505` → `409 care_product_exists`                                                                            | CSDL UQ + `UnitOfWork.Translate`      | ĐX        |
| BR-CPR-03 | Ghi/sửa sản phẩm của lịch theo **cùng khoảng với hồ sơ da** (BR-CARE-04): lịch `confirmed` và `date ≤ hôm nay (VN)`, hoặc lịch `completed` và `hôm nay ≤ date + Care:SkinProfileEditWindowDays` (7). Chỉ nhân viên **đang** được phân công lịch. Chủ spa chỉ đọc         | Application                           | ĐX (Q-95) |
| BR-CPR-04 | Mỗi dòng `appointment_products` **chụp** `product_name` và `brand` lúc ghi; sửa hay ngừng dùng sản phẩm sau đó không đổi lịch sử. Khi sửa danh sách, dòng đã có giữ nguyên ảnh chụp cũ; sản phẩm ngừng dùng đã có trong lịch được giữ lại, nhưng không thêm mới được     | Application                           | ĐX (Q-96) |
| BR-CPR-05 | Xóa cứng sản phẩm chỉ khi chưa có dòng `appointment_products` nào trỏ tới (`FK ... ON DELETE RESTRICT`); còn lại phải ngừng dùng. Không có xóa mềm                                                                                                                       | CSDL FK + Application                 | ĐX (Q-96) |
| BR-CPR-06 | Một lịch: tối đa `CareProducts:MaxPerAppointment` (15) sản phẩm, không trùng sản phẩm (`ux_appointment_products_appointment_product`); `note` ≤ 255. `PUT` thay **toàn bộ** danh sách trong một giao dịch, khóa dòng lịch trước (hai lần lưu đồng thời không trộn danh sách) | Validator + CSDL UQ + Application     | ĐX        |
| BR-CPR-07 | Ảnh sản phẩm: JPEG/PNG/WebP, dung lượng ≤ 5 MB (dùng chung `ImageUploadReader` + `IFileStorage`, publicId `care-products/{id}`); chỉ lưu `image_url` vào CSDL sau khi upload/xóa trên storage thành công                                                                | Application + `IFileStorage`          | ĐX        |
| BR-CPR-08 | Nhập Excel (`.xlsx`): dung lượng ≤ `CareProducts:MaxImportFileSizeMb` (5 MB), tối đa `CareProducts:MaxImportRows` (500) dòng dữ liệu (bỏ qua dòng trống); hỗ trợ cả mã enum và nhãn tiếng Việt cho cột `Loai`; nhập từng phần — dòng hợp lệ tạo mới, dòng sai/trùng tên (với DB hoặc dòng trước trong file) trả danh sách lỗi theo `rowNumber` | Application + `ICareProductExcelCodec` | ĐX (Q-98) |

**Phân quyền:** thêm `care_product.manage` → `owner` vào `Permissions.cs` cho `POST`/`PUT`/`DELETE /care-products`, `GET /care-products/{id}`, `POST`/`DELETE /care-products/{id}/image`, `GET /care-products/import-template`, `POST /care-products/import`. `GET /care-products` cho `owner,staff` (nhân viên chỉ nhận sản phẩm đang dùng, bỏ qua `status`). `PUT /appointments/{id}/products` dùng `care.write` có sẵn; `GET /appointments/{id}/products` cho `owner,staff`, service kiểm tra phạm vi nhân viên như hồ sơ da. Khách hàng không có quyền truy cập các endpoint này (`403`).

## Dữ liệu

Thêm vào `docs/spec-source/data_db.py`, rồi sinh lại `data-model.md` và file Excel (không sửa tay `data-model.md`).

**`care_products`** (`CareProduct : BaseAuditableEntity`)

| Cột           | Kiểu            | Ràng buộc                                                                        |
| ------------- | --------------- | -------------------------------------------------------------------------------- |
| `id`          | `uuid`          | PK                                                                               |
| `name`        | `varchar(150)`  | NOT NULL; `ux_care_products_name_unaccent` UNIQUE trên `lower(f_unaccent(name))` |
| `brand`       | `varchar(100)`  | NULL                                                                             |
| `category`    | `varchar(30)`   | NOT NULL, `CHECK` theo `CareProductCategory`                                     |
| `description` | `varchar(1000)` | NULL                                                                             |
| `image_url`   | `varchar(500)`  | NULL (URL ảnh trên Cloudinary `care-products/{id}`, BR-CPR-07)                   |
| `is_active`   | `boolean`       | NOT NULL, mặc định `true`                                                        |
| audit         |                 | `created_at_utc`, `created_by`, `updated_at_utc`, `updated_by`                   |

**`appointment_products`** (`AppointmentProduct : BaseAuditableEntity`)

| Cột               | Kiểu           | Ràng buộc                                                     |
| ----------------- | -------------- | ------------------------------------------------------------- |
| `id`              | `uuid`         | PK                                                            |
| `appointment_id`  | `uuid`         | NOT NULL, FK `appointments` `ON DELETE CASCADE`               |
| `care_product_id` | `uuid`         | NOT NULL, FK `care_products` `ON DELETE RESTRICT` (BR-CPR-05) |
| `product_name`    | `varchar(150)` | NOT NULL (ảnh chụp, BR-CPR-04)                                |
| `brand`           | `varchar(100)` | NULL (ảnh chụp)                                               |
| `note`            | `varchar(255)` | NULL                                                          |
| `sort_order`      | `integer`      | NOT NULL, `CHECK sort_order >= 1`                             |
| audit             |                | như trên                                                      |

Chỉ mục: `ux_appointment_products_appointment_product` UNIQUE (`appointment_id`, `care_product_id`); `ix_appointment_products_care_product_id` (đếm số lần dùng, kiểm tra xóa).

**Enum mới `CareProductCategory`** (`snake_case` trong CSDL/JSON): `cleanser` (làm sạch), `toner` (cân bằng), `exfoliant` (tẩy tế bào chết), `serum` (tinh chất), `mask` (mặt nạ), `moisturizer` (dưỡng ẩm), `sunscreen` (chống nắng), `massage_oil` (dầu massage), `hair_care` (chăm sóc tóc), `body_care` (chăm sóc cơ thể), `other` (khác).

**Migration:** `AddCareProducts` (hai bảng, enum CHECK, các chỉ mục; `ux_care_products_name_unaccent` viết bằng SQL như `ux_service_categories_name_unaccent`). Ánh xạ `ux_care_products_name_unaccent` → `care_product_exists` và `ux_appointment_products_appointment_product` → `validation_error` trong `UnitOfWork.Translate`.

## API

Tiền tố `/api/v1`, envelope chuẩn (trừ `GET /care-products/import-template` trả file nhị phân `.xlsx`).

| Method | Đường dẫn                         | Vai trò                           | Request                                                                               | Response                                                                                                                                                       | Lỗi                                                                                                                                                                   |
| ------ | --------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/care-products`                  | Chủ spa, nhân viên                | `search?`, `category?`, `status?` (`active`\|`inactive`, chỉ chủ spa), `PagedQuery`   | 200 `PagedResponse<CareProductDto { id, name, brand, category, description, imageUrl, isActive, usageCount }>`; tên A→Z                                        | 400, 401, 403                                                                                                                                                         |
| GET    | `/care-products/{id}`             | Chủ spa                           | —                                                                                     | 200 `CareProductDto`                                                                                                                                           | 401, 403, 404 `care_product_not_found`                                                                                                                                |
| POST   | `/care-products`                  | Chủ spa                           | `{ name, brand?, category, description? }`                                            | 201 + `Location`, `CareProductDto`                                                                                                                             | 400, 401, 403, 409 `care_product_exists`                                                                                                                              |
| PUT    | `/care-products/{id}`             | Chủ spa                           | như POST + `isActive`                                                                 | 200 `CareProductDto`                                                                                                                                           | 400, 401, 403, 404, 409 `care_product_exists`                                                                                                                         |
| DELETE | `/care-products/{id}`             | Chủ spa                           | —                                                                                     | 204                                                                                                                                                            | 401, 403, 404, 409 `care_product_in_use`                                                                                                                              |
| POST   | `/care-products/{id}/image`       | Chủ spa                           | `multipart/form-data` (`file`)                                                        | 200 `ImageUrlDto { imageUrl }`                                                                                                                                 | 400 `file_required`/`file_type_not_allowed`/`file_too_large`, 401, 403, 404 `care_product_not_found`, 502 `storage_error`                                             |
| DELETE | `/care-products/{id}/image`       | Chủ spa                           | —                                                                                     | 204                                                                                                                                                            | 401, 403, 404 `care_product_not_found`, 502 `storage_error`                                                                                                           |
| GET    | `/care-products/import-template`  | Chủ spa                           | —                                                                                     | 200 `.xlsx` (`care-products-template.xlsx`)                                                                                                                    | 401, 403                                                                                                                                                              |
| POST   | `/care-products/import`           | Chủ spa                           | `multipart/form-data` (`file`, `.xlsx`)                                               | 200 `CareProductImportResultDto { totalRows, createdCount, failedCount, errors: [{ rowNumber, name?, code, message }] }`                                      | 400 `file_required`/`import_file_invalid`/`import_file_too_large`/`import_too_many_rows`/`import_empty`, 401, 403                                                     |
| GET    | `/appointments/{id}/products`     | Chủ spa, nhân viên được phân công | —                                                                                     | 200 `AppointmentProductsDto { appointmentId, canEdit, editDeadlineDate?, items: [{ id, careProductId, name, brand, imageUrl, note, sortOrder, isProductActive }] }` | 401, 403 `appointment_not_assigned`, 404 `appointment_not_found`                                                                                                      |
| PUT    | `/appointments/{id}/products`     | Nhân viên được phân công          | `{ products: [{ careProductId, note? }] }`                                            | 200 `AppointmentProductsDto`                                                                                                                                   | 400 `validation_error`/`care_products_too_early`, 401, 403, 404 `appointment_not_found`/`care_product_not_found`, 409 `care_product_inactive`/`appointment_status_invalid`/`care_products_locked` |

- `canEdit` và `editDeadlineDate` tính từ cùng một hàm thuần với BR-CPR-03 (gom chung với điều kiện của hồ sơ da thành `CareEditWindow`), để giao diện và lệnh ghi luôn khớp.
- Đổi DTO nội bộ có sẵn (chỉ **thêm** trường): `AppointmentDetailDto.productsUsed[]`, chi tiết buổi liệu trình nội bộ (`GET /treatments/{id}`) `productsUsed[]`, `CareHistoryItemDto.productCount`. Không thay đổi DTO phía khách hàng.
- `data_api.py`: thêm cuối danh sách các dòng mới (`SPA-API-123…133`).

## Giao diện

*(Không có MCP Stitch trong môi trường hiện tại — dựng giao diện trực tiếp theo spec, `docs/design/DESIGN.md`, `components/ui`, `components/shared/DataTable` trên web và `AppScreen` / `App*` trên mobile.)*

### Tổng quan màn hình

| Mã            | Nền tảng    | Route                                                    | Vai trò      | Hành động chính                                                                                                                          |
| ------------- | ----------- | -------------------------------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| SCR-W42 (mới) | Web         | `/owner/care-products`                                   | Chủ spa      | `DataTable` danh mục (có ảnh); tìm, lọc loại/trạng thái; Sheet thêm/sửa; Dialog đổi/xóa ảnh; Dialog nhập Excel (kèm tải file mẫu); xóa/ngừng dùng |
| SCR-W27 (sửa) | Web         | `/staff/bookings/:appointmentId?tab=products`            | Nhân viên    | Tab thứ 4 "Sản phẩm": xem/chọn sản phẩm đang dùng (có ảnh + tìm kiếm/lọc loại), nhập ghi chú từng dòng, sắp xếp/xóa và lưu                |
| SCR-M26 (sửa) | Mobile      | `app/(staff)/bookings/[bookingId].tsx`                   | Nhân viên    | Tab thứ 4 "Sản phẩm" cùng hành vi; chọn sản phẩm trong bottom sheet có tìm kiếm                                                          |
| SCR-W28 / M27 | Web, mobile | `/staff/care-history`, `app/(staff)/care-history.tsx`    | Nhân viên    | Cột/nhãn `productCount` ở danh sách; khối chỉ đọc "Sản phẩm đã dùng" (ảnh, tên, thương hiệu, ghi chú) ở chi tiết                         |
| Nội bộ khác   | Web, mobile | `OwnerAppointmentSheet`, `TreatmentDetailSheet`, SCR-M31 | Chủ spa, KTV | Khối chỉ đọc "Sản phẩm đã dùng" trong chi tiết lịch hẹn và chi tiết buổi liệu trình nội bộ; ẩn khi rỗng                                  |

Chủ spa **không** có màn danh mục trên mobile (`CPR-LATER-07`). Khách hàng **không** thấy phần sản phẩm chăm sóc trên web hay mobile (Q-94).

### 1. SCR-W42 — Quản lý danh mục sản phẩm chăm sóc (Web, Chủ spa)

- **Route & Layout:** `/owner/care-products`, vai trò `owner`, nằm trong Owner Workspace (`WorkspaceLayout`), mục mới **"Sản phẩm chăm sóc"** trong nhóm **Danh mục** của sidebar (cùng nhóm với Dịch vụ, Gói dịch vụ, Khuyến mãi).
- **Mẫu bố cục:** Danh sách (`DataTable` + `DataTableToolbar` + `columnSettings={{ storageKey: 'owner-care-products' }}` + `stickyHeader`), thêm/sửa kèm chọn/đổi/xóa ảnh trong `Dialog` (`CareProductFormDialog`), đổi/xóa ảnh nhanh trong `Dialog` (`CareProductImageDialog`), nhập Excel trong `Dialog` (`CareProductImportDialog`), xác nhận xóa/ngừng dùng bằng `AlertDialog`. Không mở route riêng cho form.
- **Dữ liệu & query key:**
  - Endpoint: `GET /care-products` → `careProductsQueryKeys.list(params)`; `GET /care-products/{id}` → `careProductsQueryKeys.detail(id)`.
  - Cột bảng: `image` (`w-14`, thumbnail bo tròn có fallback icon như `ServiceTable`), `name` (`hideable: false`, kèm `description` rút gọn nếu có), `brand` (rỗng → `—`), `category` (`hideBelow: 'sm'`), `usageCount` (`align: 'end'`, `hideBelow: 'md'`, ví dụ `"12 buổi"`), `isActive` (`StatusBadge`: `true` → `"Đang dùng"` tone `success`, `false` → `"Ngừng dùng"` tone `neutral`), cộng `rowActions`.
  - Bảng nhãn `CareProductCategory`: `cleanser` → *Làm sạch*, `toner` → *Cân bằng*, `exfoliant` → *Tẩy tế bào chết*, `serum` → *Tinh chất*, `mask` → *Mặt nạ*, `moisturizer` → *Dưỡng ẩm*, `sunscreen` → *Chống nắng*, `massage_oil` → *Dầu massage*, `hair_care` → *Chăm sóc tóc*, `body_care` → *Chăm sóc cơ thể*, `other` → *Khác*.
- **Bộ lọc & phân trang:** `search` (debounce 300ms, tìm tên/thương hiệu), `category`, `status` (`active` | `inactive`), `pageNumber`, `pageSize` đồng bộ lên URL bằng `useTableSearchParams`. Đổi bộ lọc hoặc từ khóa tự về trang 1; có nút `Đặt lại` (kèm `activeFilterCount`) và nút `Làm mới`.
- **Hành động & làm mới cache:**
  - `Nhập Excel` (nút `outline` cạnh `+ Thêm sản phẩm`) → mở `CareProductImportDialog`: nút **Tải file mẫu (.xlsx)** (`GET /care-products/import-template`), chọn file `.xlsx` (≤ 5 MB), bấm **Nhập sản phẩm** (`POST /care-products/import`) → hiển thị tổng kết (`Tổng dòng / Đã tạo / Lỗi`) + danh sách dòng lỗi (`Dòng #`, `Tên SP`, `Lý do`) nếu có; tự `invalidateQueries(careProductsQueryKeys.all)` khi `createdCount > 0`.
  - `+ Thêm sản phẩm` → `POST /care-products` → toast thành công + `invalidateQueries(careProductsQueryKeys.all)`.
  - Click dòng / `Sửa` → mở `CareProductFormSheet` → `PUT /care-products/{id}` → `invalidateQueries(careProductsQueryKeys.all)`.
  - `Đổi ảnh` → mở `CareProductImageDialog` → `POST /care-products/{id}/image` hoặc `DELETE /care-products/{id}/image` (validate client JPEG/PNG/WebP ≤ 5 MB) → `invalidateQueries(careProductsQueryKeys.all)`.
  - `Ngừng dùng` / `Dùng lại` → `PUT /care-products/{id}` (đảo `isActive`) → `invalidateQueries(careProductsQueryKeys.all)`.
  - `Xóa` → chỉ hiện/kích hoạt khi `row.usageCount === 0` (theo server); xác nhận `AlertDialog` → `DELETE /care-products/{id}` → `invalidateQueries(careProductsQueryKeys.all)`.
- **Trạng thái, Responsive & a11y:** Đủ 4 trạng thái (skeleton, `ErrorState` + Thử lại, `EmptyState` phân biệt có/không filter kèm nút đặt lại hoặc `+ Thêm sản phẩm`, có dữ liệu). Ở 320px `DataTable` tự chuyển thành Card, `Sheet` và `Dialog` hiển thị 1 cột, trả focus khi đóng modal.

### 2. SCR-W27 & SCR-M26 — Tab "Sản phẩm" trong Chi tiết buổi chăm sóc (Web & Mobile, KTV)

- **Route & Layout:**
  - Web: `/staff/bookings/:appointmentId?tab=products` (thêm tab `"Sản phẩm"` vào `StaffAppointmentDetailView`, đồng bộ query `tab=products`).
  - Mobile: `app/(staff)/bookings/[bookingId].tsx` (thêm tab thứ 4 `"Sản phẩm"` vào `StaffAppointmentDetailScreen`).
- **Dữ liệu & query key:**
  - `GET /appointments/{id}/products` → `careQueryKeys.appointmentProducts(appointmentId)` trả `{ appointmentId, canEdit, editDeadlineDate, items }`.
  - Ô chọn sản phẩm: `GET /care-products` (`search`, `category`, `pageSize: 50`) → `careProductsQueryKeys.picker(params)` (API tự lọc `isActive = true` cho nhân viên).
- **Hành động & quy tắc hiển thị:**
  - Dựa hoàn toàn vào cờ `canEdit` từ backend (FE **không** tự suy luận lại cửa sổ 7 ngày).
  - Khi `canEdit = true`: hiện nút **Thêm sản phẩm** (Web: Popover/Dialog tìm kiếm + lọc loại; Mobile: Bottom Sheet có ô tìm kiếm, vùng chạm ≥ 48dp), mỗi mục hiển thị ảnh thumbnail + tên + thương hiệu; danh sách đã chọn cho phép nhập `note` (tối đa 255 ký tự), đổi thứ tự lên/xuống, gỡ từng dòng (cho phép lưu danh sách rỗng để xóa hết), hiển thị bộ đếm `X/15 sản phẩm` và dòng thông tin `editDeadlineDate` (nếu có). Bấm **Lưu sản phẩm** gọi `PUT /appointments/{id}/products` → toast thành công + invalidate `careQueryKeys.appointmentProducts(id)`, `careQueryKeys.appointment(id)`, `careQueryKeys.history()`.
  - Khi `canEdit = false`: hiển thị danh sách chỉ đọc + banner/ghi chú giải thích ngắn (chưa tới ngày hẹn / đã hết hạn chỉnh sửa / lịch không cho phép ghi).
  - Sản phẩm đã ngừng dùng (`isProductActive = false`) có sẵn trong lịch vẫn giữ nguyên kèm nhãn phụ `"Ngừng dùng"`, KTV có thể giữ lại hoặc gỡ bỏ nhưng không thể thêm mới.
- **Trạng thái, Responsive & a11y:** Đủ 4 trạng thái (skeleton, `ErrorState` + Thử lại, `EmptyState` *"Chưa ghi nhận sản phẩm nào cho buổi này"*, có dữ liệu). Mobile: nút icon có `accessibilityLabel`, vùng chạm ≥ 48dp, form cuộn được khi mở bàn phím.

### 3. Khối "Sản phẩm đã dùng" nội bộ (Chỉ đọc — KTV & Chủ spa)

- **Lịch sử khách đã chăm sóc (`SCR-W28` web & `SCR-M27` mobile):** thêm cột/nhãn `productCount` (ví dụ badge `"2 SP"` khi > 0) và hiện danh sách `productsUsed` (`imageUrl`, `name`, `brand`, `note`) ở chi tiết buổi.
- **Chi tiết lịch hẹn chủ spa (`OwnerAppointmentSheet`, `SCR-M31`) & Chi tiết liệu trình nội bộ (`TreatmentDetailSheet`):** hiển thị khối *"Sản phẩm đã dùng"* từ `productsUsed[]` (ảnh nhỏ, tên, thương hiệu, ghi chú); ẩn khối khi mảng rỗng để tránh thừa khoảng trắng.

### Bảng xử lý mã lỗi trên giao diện

| Mã lỗi (`errors[].code`)                                         | Hành vi giao diện (Web & Mobile)                                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `validation_error`                                               | Gắn lỗi theo từng `field` trong form (nếu có) và hiển thị toast tóm tắt                                        |
| `care_product_exists`                                            | Gắn lỗi trực tiếp dưới ô `Tên sản phẩm` (*"Tên sản phẩm đã tồn tại."*)                                         |
| `care_product_in_use`                                            | Toast thông báo sản phẩm đã được dùng trong lịch hẹn, gợi ý chuyển sang **Ngừng dùng** + tải lại bảng          |
| `care_product_not_found`                                         | Toast sản phẩm không còn tồn tại + đóng sheet/dialog và tải lại danh sách                                      |
| `care_product_inactive`                                          | Toast sản phẩm vừa ngừng dùng + tải lại danh sách chọn sản phẩm                                                |
| `file_required` / `file_type_not_allowed` / `file_too_large`     | Hiển thị lỗi trong `CareProductImageDialog` hoặc `CareProductImportDialog`, giữ modal mở để chọn lại file      |
| `storage_error`                                                  | Hiển thị lỗi dịch vụ ảnh trong `CareProductImageDialog`, giữ nguyên ảnh cũ                                     |
| `import_file_invalid` / `import_file_too_large` / `import_too_many_rows` / `import_empty` | Hiển thị Alert lỗi ngay trong `CareProductImportDialog` kèm hướng dẫn tải lại file mẫu                         |
| `care_products_too_early`                                        | Hiển thị thông báo chỉ ghi nhận từ ngày hẹn + tải lại `GET /appointments/{id}/products`                        |
| `care_products_locked`                                           | Hiển thị thông báo đã quá hạn chỉnh sửa + tải lại để chuyển sang chế độ chỉ đọc                                |
| `appointment_status_invalid`                                     | Hiển thị trạng thái lịch không cho phép ghi + tải lại chi tiết lịch                                            |
| `care_products_required`                                         | Khi bấm hoàn thành buổi (nếu bật config): chuyển sang tab **"Sản phẩm"** + hiển thị thông báo cần ghi sản phẩm |
| `appointment_not_assigned`                                       | Hiển thị màn `ErrorState` không có quyền thao tác lịch này                                                     |
| `401` / `403`                                                    | Điều hướng đăng nhập lại / hiển thị thông báo không đủ quyền theo interceptor chung                            |

### Thiếu từ backend

Không có — toàn bộ endpoint (kể cả ảnh và import/template Excel), cờ `canEdit`, `editDeadlineDate`, `usageCount`, `productCount` và `productsUsed[]` đã được đặc tả đồng bộ ở phần **API** phía trên và sẽ triển khai trong bước Backend trước khi làm FE.

## Cấu hình

| Khóa                               | Mặc định | Ý nghĩa                                                |
| ---------------------------------- | -------- | ------------------------------------------------------ |
| `CareProducts:MaxPerAppointment`   | 15       | Số sản phẩm tối đa mỗi lịch                            |
| `CareProducts:RequireToComplete`   | `false`  | Bắt buộc ghi sản phẩm trước khi hoàn thành buổi (Q-95) |
| `CareProducts:MaxImportRows`       | 500      | Số dòng dữ liệu tối đa mỗi lần nhập Excel (Q-98)       |
| `CareProducts:MaxImportFileSizeMb` | 5        | Dung lượng tối đa file `.xlsx` khi nhập hàng loạt      |

Khoảng được ghi dùng lại `Care:SkinProfileEditWindowDays` (7); giới hạn file ảnh dùng lại `ImageUpload` (5 MB, JPEG/PNG/WebP).

## Kiểm thử bắt buộc

| Mã      | Tình huống                                                                                             | Kết quả mong đợi                                                                            |
| ------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| CPR-T01 | Chủ spa tạo sản phẩm; tạo lại cùng tên khác hoa thường và dấu                                          | `201`; `409 care_product_exists`                                                            |
| CPR-T02 | Dữ liệu sai (thiếu tên, tên > 150, `brand` > 100, `description` > 1000, `category` sai)                | `400 validation_error`                                                                      |
| CPR-T03 | Xóa sản phẩm chưa dùng (có/không ảnh); đã dùng                                                         | `204` (xóa ảnh trên storage nếu có); `409 care_product_in_use`                              |
| CPR-T04 | Nhân viên `GET /care-products` với `status=inactive`; khách gọi `/care-products`                       | Chỉ nhận sản phẩm đang dùng; `403`                                                          |
| CPR-T05 | Chủ spa upload ảnh hợp lệ, sai định dạng, quá 5 MB, và xóa ảnh (2 lần idempotent)                      | `200` + lưu `image_url`; `400 file_type_not_allowed` / `file_too_large`; `204`              |
| CPR-T06 | Chủ spa tải file mẫu `GET /care-products/import-template`; nhân viên/khách gọi                         | `200` `.xlsx` có sheet `SanPham` + `HuongDan`; `403`                                        |
| CPR-T07 | Nhập Excel hỗn hợp (dòng hợp lệ dùng cả enum & nhãn tiếng Việt, dòng trùng tên trong file & DB, dòng sai) | `200`, tạo các dòng hợp lệ, báo đúng `rowNumber` + `code` cho dòng lỗi (partial import)     |
| CPR-T08 | Nhập Excel sai định dạng, rỗng, thiếu cột bắt buộc, vượt 500 dòng                                      | `400 import_file_invalid` / `import_empty` / `import_too_many_rows`                         |
| CPR-T09 | KTV được phân công lưu 2 sản phẩm kèm ghi chú; chủ spa đọc `GET /appointments/{id}/products`           | `200`, đúng `sortOrder`, có ảnh chụp tên/thương hiệu & `imageUrl`; chủ spa đọc `200`        |
| CPR-T10 | Lưu trước ngày hẹn; lịch `completed` quá 7 ngày; lịch `cancelled`                                      | `400 care_products_too_early`; `409 care_products_locked`; `409 appointment_status_invalid` |
| CPR-T11 | KTV không được phân công ghi/đọc; chủ spa ghi; khách gọi `/appointments/{id}/products`                 | `403`; `403`; `403`                                                                         |
| CPR-T12 | Trùng `careProductId` trong danh sách; quá 15 sản phẩm; `note` > 255                                   | `400 validation_error`                                                                      |
| CPR-T13 | Sản phẩm ngừng dùng: thêm mới vào lịch; giữ lại khi đã có trong lịch                                   | `409 care_product_inactive`; `200`                                                          |
| CPR-T14 | Đổi tên/thương hiệu sản phẩm sau khi đã ghi                                                            | Lịch cũ vẫn hiện tên/thương hiệu cũ                                                         |
| CPR-T15 | Hai lần `PUT` đồng thời cho một lịch                                                                   | Kết quả là một trong hai danh sách, không trộn                                              |
| CPR-T16 | `RequireToComplete = true`, hoàn thành lịch chưa ghi sản phẩm                                          | `409 care_products_required`                                                                |
| CPR-T17 | Hồi quy: hồ sơ da, dị ứng, hoàn thành buổi, lịch sử, `PersistenceModelTests`                           | Toàn bộ test hiện có vẫn pass                                                               |

### Kiểm thử giao diện

| Mã         | Tình huống                                                                                     | Kết quả mong đợi                                                                                  |
| ---------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| CPR-UI-T01 | SCR-W42: đủ 4 trạng thái (loading skeleton, error + Thử lại, empty không/có filter, có dữ liệu) | Hiển thị đúng từng trạng thái; tìm kiếm, lọc `category`/`status`, đổi trang gửi đúng query lên URL |
| CPR-UI-T02 | SCR-W42: thêm & sửa sản phẩm; lỗi `validation_error` và `409 care_product_exists`              | Lưu thành công làm mới bảng; trùng tên gắn lỗi ngay dưới ô Tên sản phẩm                           |
| CPR-UI-T03 | SCR-W42: đổi/xóa ảnh sản phẩm (file hợp lệ, sai định dạng, quá 5 MB)                           | Upload/xóa thành công cập nhật thumbnail trên bảng; file sai hiện lỗi trong dialog                |
| CPR-UI-T04 | SCR-W42: tải file mẫu & nhập Excel hàng loạt (thành công toàn bộ, lỗi từng phần, file sai)     | Hiện tổng kết `createdCount/failedCount` và bảng lỗi theo dòng; làm mới danh sách khi có SP mới   |
| CPR-UI-T05 | SCR-W42: ngừng dùng/dùng lại; xóa sản phẩm `usageCount = 0` và xử lý `409 care_product_in_use` | Nút Xóa ẩn/khóa khi đã dùng; nếu race trả `409` hiện toast gợi ý Ngừng dùng và refetch            |
| CPR-UI-T06 | SCR-W27 (web) & SCR-M26 (mobile): tab Sản phẩm khi `canEdit = true` và `canEdit = false`       | Chọn SP có ảnh, nhập ghi chú, giới hạn 15 SP, lưu đúng thứ tự; khi khóa chuyển sang chỉ đọc       |
| CPR-UI-T07 | SCR-W27 & SCR-M26: lịch chứa sản phẩm đã ngừng dùng (`isProductActive = false`)                | Giữ nguyên kèm nhãn "Ngừng dùng"; cho phép giữ lại hoặc bỏ ra nhưng không thêm mới được           |
| CPR-UI-T08 | Chi tiết lịch sử chăm sóc (SCR-W28/M27), `OwnerAppointmentSheet`, `TreatmentDetailSheet` & 320px/a11y | Hiện khối "Sản phẩm đã dùng" khi có dữ liệu, ẩn khi rỗng; khách hàng không thấy; 320px & 48dp pass |

## Thứ tự triển khai

1. Cập nhật `data_db.py`, `data_api.py`, sinh lại `data-model.md` và Excel.
2. Domain: `CareProduct` (có `ImageUrl`, `SetImage`/`RemoveImage`), `AppointmentProduct`, `CareProductCategory`.
3. Application: `UseCases/CareProducts` (CRUD danh mục, ảnh qua `IFileStorage`, nhập/mẫu Excel qua `ICareProductExcelCodec`), mở rộng `UseCases/Care` (sản phẩm của lịch, `CareEditWindow`), validator, mở rộng DTO nội bộ.
4. Infrastructure: cấu hình EF, migration `AddCareProducts`, repository, `ClosedXmlCareProductExcelCodec` (tái dùng `ClosedXML` có sẵn), `UnitOfWork.Translate`.
5. API: `CareProductsController` (gồm `/image`, `/import-template`, `/import`), endpoint `/appointments/{id}/products`, `Permissions.cs`; integration test CPR-T01…T17 + Postman.
6. `shared-types`, `api-client` (`CareProductsApi`, `careProductsQueryKeys`, mở rộng `CareApi`).
7. Web: SCR-W42 (kèm `CareProductImageDialog` & `CareProductImportDialog`), tab sản phẩm SCR-W27, khối sản phẩm nội bộ cho KTV & chủ spa. Mobile: tab SCR-M26, khối sản phẩm nội bộ cho KTV & chủ spa.
8. Seed: `FullDataSeeder` thêm khoảng 15 sản phẩm và gắn vào các buổi đã hoàn thành.
9. Cập nhật `progress.md`, `docs/frontend.md`, `docs/mobile.md`, `CLAUDE.md`.

## Câu hỏi đã chốt / chờ duyệt

- **Q-92 (Đã chốt 03/12/2026):** Không lưu thành phần sản phẩm và không so khớp dị ứng tự động ở đợt đầu (để vào `CPR-LATER-05`).
- **Q-93 (Đã chốt 03/12/2026):** Không áp dụng theo Q-92 (không có bước xác nhận cảnh báo dị ứng, không có cột `allergy_acknowledged`).
- **Q-94 (Đã chốt 03/12/2026):** Chỉ hiển thị nội bộ cho kỹ thuật viên và chủ spa; không hiển thị cho khách hàng (`CPR-LATER-06`).
- **Q-95 (Đã chốt 03/12/2026):** Ghi trong cùng khoảng với hồ sơ da, không bắt buộc để hoàn thành buổi (`RequireToComplete = false`).
- **Q-96 (Đã chốt 03/12/2026):** Chụp tên và thương hiệu lúc dùng; xóa cứng chỉ khi chưa dùng (`409 care_product_in_use`).
- **Q-98 (Đã chốt 03/12/2026):** Nhập Excel hàng loạt dùng chế độ **nhập từng phần (partial import)** — tạo mới các dòng hợp lệ, trả danh sách dòng lỗi/trùng tên theo `rowNumber` để chủ spa sửa lại; giới hạn ≤ 5 MB và ≤ 500 dòng (`CareProducts:MaxImportRows`), chỉ tạo mới (không ghi đè sản phẩm trùng tên).

## Việc để sau

- **CPR-LATER-01** Tồn kho: số lượng, nhập/xuất, trừ tồn theo buổi, cảnh báo sắp hết.
- **CPR-LATER-02** Định mức sản phẩm theo dịch vụ (dịch vụ X mặc định dùng A, B; tự điền sẵn khi mở buổi).
- **CPR-LATER-03** Báo cáo mức dùng sản phẩm theo tháng, theo kỹ thuật viên.
- **CPR-LATER-04** Nhập Excel hỗ trợ cập nhật (upsert) sản phẩm đã tồn tại và tải kèm ảnh qua URL.
- **CPR-LATER-05** Danh sách thành phần (`ingredients`) và so khớp tự động với dị ứng khách hàng.
- **CPR-LATER-06** Hiển thị sản phẩm đã dùng cho khách hàng (và Trợ lý AI tra cứu buổi trước dùng sản phẩm gì).
- **CPR-LATER-07** Chủ spa quản lý danh mục trên mobile.
