# UC-SPA-35 & UC-SPA-36 Sản phẩm chăm sóc — Frontend (Web & Mobile) Implementation Plan

> **For agentic workers:** Execute AFTER Backend plan (`2026-12-03-uc-spa-35-36-care-products.md`) is complete and verified. Steps follow exact FE layer order: `shared-types` → `api-client` (+ test) → `lib/api` → hooks → schemas → components → pages/routes → tests → docs.

**Goal:**
- **Web (`apps/web`):**
  1. `SCR-W42` (`/owner/care-products`): Chủ spa quản lý danh mục sản phẩm chăm sóc (`DataTable` có ảnh, bộ lọc, Sheet thêm/sửa, Dialog đổi/xóa ảnh, Dialog nhập hàng loạt Excel + tải file mẫu, ngừng dùng/dùng lại, xóa).
  2. `SCR-W27` (`/staff/bookings/:appointmentId?tab=products`): Tab thứ 4 **"Sản phẩm"** cho KTV chọn sản phẩm đang dùng (có ảnh, tìm kiếm/lọc loại), nhập ghi chú, đổi thứ tự và lưu.
  3. Khối chỉ đọc **"Sản phẩm đã dùng"** (ẩn khi rỗng) trên `SCR-W28` (`CareHistoryTable` + chi tiết), `OwnerAppointmentSheet` và `TreatmentDetailSheet`.
- **Mobile (`apps/mobile`):**
  1. `SCR-M26` (`app/(staff)/bookings/[bookingId].tsx`): Tab thứ 4 **"Sản phẩm"** cho KTV chọn sản phẩm qua Bottom Sheet có tìm kiếm, nhập ghi chú, đổi thứ tự và lưu.
  2. Khối chỉ đọc **"Sản phẩm đã dùng"** trên `SCR-M27` (`StaffCareHistoryScreen` / `CareHistoryCard` + chi tiết) và `OwnerAppointmentSheet` (`SCR-M31`).
- **Phạm vi loại trừ (Q-94, `CPR-LATER-07`):** Không hiển thị sản phẩm chăm sóc trên bất kỳ màn hình nào của khách hàng; không làm màn danh mục chủ spa trên mobile.

**Spec:** [docs/specs/care-products.md](../../specs/care-products.md) (mục `## Giao diện` & `CPR-UI-T01…T08`, đã duyệt 03/12/2026).

## Global Constraints

- Tên theo [docs/domain/glossary.md](../../domain/glossary.md); thư mục `src/features/care-products/` (kebab-case) gồm `components/`, `hooks/`, `schemas.ts`, `index.ts`; dùng named export; không dùng `any`, `@ts-ignore`, `as unknown as`.
- **Web:**
  - Chỉ ghép UI từ `components/ui` (shadcn) và `components/shared`.
  - Mọi bảng dữ liệu dùng `DataTable` dùng chung (`DataTable` + `DataTableToolbar` + `columnSettings` + `stickyHeader`). Không tự dựng `<table>`, không gọi shadcn `Table` trực tiếp.
  - Style bằng Tailwind với token trong `theme.css`. Không viết màu cứng (`text-[#...]`), không dùng CSS Modules.
- **Mobile:**
  - Dùng `AppScreen` và các component `App*` cùng token `src/theme`. Vùng chạm tối thiểu 48dp, nút chỉ có icon phải có `accessibilityLabel`.
  - Thư viện native chỉ thêm qua `npx expo install` (không cần thêm gói mới cho tính năng này).
- Luồng dữ liệu: `api-client` → hook (TanStack Query) → component; component không gọi `fetch` trực tiếp; không lưu dữ liệu server vào Zustand.
- Xử lý lỗi theo `ApiClientError.errors[].code` (theo bảng mã lỗi trong spec), không so sánh chuỗi message.
- Dựa hoàn toàn vào cờ backend (`canEdit`, `editDeadlineDate`, `usageCount`, `isProductActive`, `productCount`) — không tự suy luận lại rule ở FE.
- Mỗi màn dữ liệu đủ 4 trạng thái: đang tải (skeleton), lỗi (kèm nút Thử lại), rỗng (hướng dẫn/CTA), có dữ liệu.
- Văn bản tiếng Việt có dấu; ngày giờ lịch hẹn giữ đúng giờ `Asia/Ho_Chi_Minh` (ADR-0003).
- TDD: test đặt cạnh file (Vitest + Testing Library cho web, Jest + Testing Library Native cho mobile), dùng `fetch` giả, phủ đủ `CPR-UI-T01…T08`.
- Lệnh kiểm tra: `eslint --max-warnings 0`, `typecheck`, `test`, `format:check`, `web:build` (web), `mobile:check` (mobile).
- Cập nhật `apps/web/src/app/routes.ts`, `docs/frontend.md`, `docs/mobile.md`, `docs/progress.md`.
- Git do người dùng tự chạy: không commit/push trừ khi được yêu cầu; không thêm Co-Authored-By hay "Generated with".

---

### Task 1: Shared Types (`packages/shared-types`)

**Files:**
- Create: `packages/shared-types/src/careProducts.ts`
- Modify: `packages/shared-types/src/care.ts` (thêm `AppointmentProductItemDto`, `AppointmentProductsDto`, `AppointmentProductSummaryDto`, `SaveAppointmentProductItem`, `SaveAppointmentProductsRequest`, mở rộng `CareHistoryItemDto.productCount`)
- Modify: `packages/shared-types/src/bookings.ts` (mở rộng `AppointmentDetailDto.productsUsed?: readonly AppointmentProductSummaryDto[]`)
- Modify: `packages/shared-types/src/treatments.ts` (mở rộng `TreatmentSessionDto.productsUsed?: readonly AppointmentProductSummaryDto[]`)
- Modify: `packages/shared-types/src/index.ts` (export `careProducts.ts`)

- [ ] **Step 1:** Định nghĩa `CareProductCategory`, `CareProductStatusFilter`, `CareProductDto`, `CareProductListParams`, `CreateCareProductRequest`, `UpdateCareProductRequest`, `CareProductImportRowErrorDto`, `CareProductImportResultDto` khớp 100% với DTO backend.
- [ ] **Step 2:** Mở rộng các DTO nội bộ trong `care.ts`, `bookings.ts`, `treatments.ts`.
- [ ] **Step 3:** Chạy `npm run typecheck --workspace @spa/shared-types` → PASS.

---

### Task 2: API Client (`packages/api-client`) & Unit Tests

**Files:**
- Create: `packages/api-client/src/careProducts.ts` (`CareProductsApi`, `careProductsQueryKeys`, `careProductErrorCodes`)
- Modify: `packages/api-client/src/care.ts` (thêm `getAppointmentProducts`, `saveAppointmentProducts`, `careQueryKeys.appointmentProducts`, bổ sung mã lỗi `care_products_too_early`, `care_products_locked`, `care_products_required`, `care_product_inactive`)
- Modify: `packages/api-client/src/index.ts` (export `careProducts.ts`)
- Test: `packages/api-client/src/careProducts.test.ts`

**Interfaces:**
- `CareProductsApi`:
  - `list(params?, options?)` → `GET /api/v1/care-products`
  - `getById(id, options?)` → `GET /api/v1/care-products/{id}`
  - `create(body, options?)` → `POST /api/v1/care-products`
  - `update(id, body, options?)` → `PUT /api/v1/care-products/{id}`
  - `delete(id, options?)` → `DELETE /api/v1/care-products/{id}`
  - `uploadImage(id, file, options?)` → `POST /api/v1/care-products/{id}/image` (multipart `file`)
  - `deleteImage(id, options?)` → `DELETE /api/v1/care-products/{id}/image`
  - `downloadImportTemplate(options?)` → `GET /api/v1/care-products/import-template` (trả `Blob`)
  - `importExcel(file, options?)` → `POST /api/v1/care-products/import` (multipart `file` → `CareProductImportResultDto`)
- `careProductsQueryKeys`: `all`, `list(params)`, `picker(params)`, `detail(id)`.

- [ ] **Step 1:** Viết test thất bại `packages/api-client/src/careProducts.test.ts` (query string, CRUD, multipart upload ảnh & import Excel, download template binary, `getAppointmentProducts`/`saveAppointmentProducts`).
- [ ] **Step 2:** Cài đặt `careProducts.ts` và mở rộng `care.ts`, `index.ts`.
- [ ] **Step 3:** Chạy `npm run test --workspace @spa/api-client` & `npm run typecheck --workspace @spa/api-client` → PASS.

---

### Task 3: Web — `lib/api`, Feature `care-products` & Màn `SCR-W42` (`/owner/care-products`)

**Files:**
- Modify: `apps/web/src/lib/api/client.ts` (hoặc file expose API instances — thêm `careProductsApi`)
- Create: `apps/web/src/features/care-products/constants.ts` (map `CareProductCategory` → nhãn tiếng Việt, options chọn lọc)
- Create: `apps/web/src/features/care-products/schemas.ts` (Zod schema cho tạo/sửa sản phẩm, validate file ảnh JPEG/PNG/WebP ≤ 5 MB và file `.xlsx` ≤ 5 MB)
- Create: `apps/web/src/features/care-products/hooks/useCareProducts.ts` (`useCareProductsList`, `useCareProductPicker`)
- Create: `apps/web/src/features/care-products/hooks/useCareProductMutations.ts` (create, update, toggleActive, delete, uploadImage, deleteImage, downloadTemplate, importExcel — invalidate `careProductsQueryKeys.all`)
- Create: `apps/web/src/features/care-products/components/CareProductFormSheet.tsx` (Sheet thêm/sửa, gắn lỗi `care_product_exists` dưới ô Tên sản phẩm)
- Create: `apps/web/src/features/care-products/components/CareProductImageDialog.tsx` (Dialog đổi/xóa ảnh tương tự `ServiceImageDialog`, preview + validate client + xử lý `file_*` / `storage_error`)
- Create: `apps/web/src/features/care-products/components/CareProductImportDialog.tsx` (Dialog tải file mẫu `.xlsx` + chọn file + nhập + tổng kết `totalRows/createdCount/failedCount` + bảng dòng lỗi `rowNumber/name/message`)
- Create: `apps/web/src/features/care-products/components/OwnerCareProductsView.tsx` (`PageHeader` có nút `Nhập Excel` + `+ Thêm sản phẩm`, `DataTable` + `DataTableToolbar` + `columnSettings={{ storageKey: 'owner-care-products' }}` + `stickyHeader`, `AlertDialog` xác nhận xóa/ngừng dùng, xử lý `409 care_product_in_use`)
- Create: `apps/web/src/features/care-products/components/ProductsUsedList.tsx` (khối chỉ đọc dùng chung cho nội bộ KTV & Chủ spa; ẩn khi rỗng)
- Create: `apps/web/src/features/care-products/index.ts`
- Create: `apps/web/src/pages/owner/OwnerCareProductsPage.tsx`
- Modify: `apps/web/src/app/routes.ts`, `apps/web/src/app/router.tsx`, `apps/web/src/config/navigation.ts` (thêm mục `"Sản phẩm chăm sóc"` vào nhóm **Danh mục** của sidebar Owner)
- Test: `apps/web/src/features/care-products/components/OwnerCareProductsView.test.tsx` (`CPR-UI-T01…T05`)

- [ ] **Step 1:** Đăng ký `careProductsApi`, tạo `constants.ts`, `schemas.ts`, hooks.
- [ ] **Step 2:** Tạo `CareProductFormSheet`, `CareProductImageDialog`, `CareProductImportDialog`, `ProductsUsedList`, `OwnerCareProductsView`, `OwnerCareProductsPage`.
- [ ] **Step 3:** Gắn route `/owner/care-products` trong `routes.ts`, `router.tsx`, `navigation.ts`.
- [ ] **Step 4:** Viết & chạy Vitest cho `CPR-UI-T01…T05` → PASS.

---

### Task 4: Web — Tab "Sản phẩm" (`SCR-W27`) & Khối Nội Bộ (`SCR-W28`, `OwnerAppointmentSheet`, `TreatmentDetailSheet`)

**Files:**
- Create: `apps/web/src/features/care/hooks/useAppointmentProducts.ts` (`useAppointmentProducts`, `useSaveAppointmentProducts`)
- Create: `apps/web/src/features/care/components/AppointmentProductsTab.tsx` (chọn sản phẩm đang dùng có ảnh + tìm kiếm/lọc loại trong Dialog/Popover, ghi chú ≤ 255, đổi thứ tự lên/xuống, xóa dòng, bộ đếm `X/15`, nhãn `Ngừng dùng` cho SP đã tắt, chế độ chỉ đọc theo `canEdit` + `editDeadlineDate`)
- Modify: `apps/web/src/features/care/components/StaffAppointmentDetailView.tsx` (thêm tab thứ 4 `"Sản phẩm"` với `tab=products`; khi `complete` gặp `care_products_required` thì chuyển sang tab `products`)
- Modify: `apps/web/src/features/care/components/history/CareHistoryTable.tsx` (và detail view nếu có) — thêm cột/nhãn `productCount` + `ProductsUsedList` ở chi tiết
- Modify: `apps/web/src/features/bookings/components/owner/OwnerAppointmentSheet.tsx` — thêm khối `ProductsUsedList`
- Modify: `apps/web/src/features/treatments/components/owner/TreatmentDetailSheet.tsx` — thêm khối `ProductsUsedList` theo từng buổi đã ghi
- Test: `apps/web/src/features/care/components/AppointmentProductsTab.test.tsx` (`CPR-UI-T06…T08`)

- [ ] **Step 1:** Tạo `useAppointmentProducts` và `AppointmentProductsTab`.
- [ ] **Step 2:** Tích hợp tab `"Sản phẩm"` vào `StaffAppointmentDetailView` và khối chỉ đọc `ProductsUsedList` vào `CareHistoryTable`, `OwnerAppointmentSheet`, `TreatmentDetailSheet`.
- [ ] **Step 3:** Viết & chạy Vitest cho `CPR-UI-T06…T08` → PASS.
- [ ] **Step 4:** Chạy kiểm tra web: `npx eslint` trên file đã sửa/tạo (`--max-warnings 0`), `npm run typecheck --workspace @spa/web`, `npm run web:build` → PASS.

---

### Task 5: Mobile — Tab "Sản phẩm" (`SCR-M26`) & Khối Nội Bộ (`SCR-M27`, `SCR-M31`)

**Files:**
- Modify: `apps/mobile/src/lib/api/client.ts` (hoặc file api mobile — thêm `careProductsApi`)
- Create: `apps/mobile/src/features/care/hooks/useAppointmentProducts.ts` (`useAppointmentProducts`, `useSaveAppointmentProducts`, `useCareProductPicker`)
- Create: `apps/mobile/src/features/care/components/CareProductPickerModal.tsx` (Bottom Sheet/Modal có ô tìm kiếm + lọc loại, ảnh thumbnail, vùng chạm ≥ 48dp, `accessibilityLabel`)
- Create: `apps/mobile/src/features/care/components/AppointmentProductsTab.tsx` (tab thứ 4 `"Sản phẩm"` dùng `AppCard`/`AppButton`/`AppInput`, hỗ trợ `canEdit`, ghi chú, đổi thứ tự, xóa, nhãn `"Ngừng dùng"`)
- Create: `apps/mobile/src/features/care/components/ProductsUsedSection.tsx` (khối chỉ đọc nội bộ, ẩn khi rỗng)
- Modify: `apps/mobile/src/features/care/screens/StaffAppointmentDetailScreen.tsx` (thêm tab thứ 4 `"Sản phẩm"`, xử lý `care_products_required` khi hoàn thành buổi)
- Modify: `apps/mobile/src/features/care/components/history/CareHistoryCard.tsx` (hiện badge `productCount` khi > 0)
- Modify: `apps/mobile/src/features/bookings/components/OwnerAppointmentSheet.tsx` (hoặc file chi tiết lịch chủ spa tương ứng — thêm `ProductsUsedSection`)
- Test: `apps/mobile/src/features/care/components/AppointmentProductsTab.test.tsx` (Jest + Testing Library Native cho `CPR-UI-T06…T08`)

- [ ] **Step 1:** Đăng ký `careProductsApi` trên mobile và tạo hooks `useAppointmentProducts`.
- [ ] **Step 2:** Tạo `CareProductPickerModal`, `AppointmentProductsTab`, `ProductsUsedSection`.
- [ ] **Step 3:** Tích hợp vào `StaffAppointmentDetailScreen`, `CareHistoryCard` và chi tiết lịch hẹn chủ spa.
- [ ] **Step 4:** Viết & chạy Jest tests cho mobile + `npm run typecheck --workspace @spa/mobile` + `npm run mobile:check` → PASS.

---

### Task 6: Đồng bộ Tài liệu & Kiểm tra Toàn diện

**Files:**
- Modify: `docs/frontend.md` (thêm route `/owner/care-products` và ghi chú tab `products` trên `/staff/bookings/:appointmentId`)
- Modify: `docs/mobile.md` (ghi chú tab `"Sản phẩm"` trên `app/(staff)/bookings/[bookingId].tsx`)
- Modify: `docs/progress.md` (cập nhật Web & Mobile cho UC-SPA-35, UC-SPA-36 → ✅)

- [ ] **Step 1:** Cập nhật `docs/frontend.md`, `docs/mobile.md`, `docs/progress.md`.
- [ ] **Step 2:** Chạy kiểm tra cuối: lint, typecheck, format:check, unit/UI tests trên `shared-types`, `api-client`, `web`, `mobile`, `web:build`, `mobile:check`.
