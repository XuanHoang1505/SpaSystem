import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { SortDirection } from '@spa/shared-types';

/** Một cột của DataTable. Khai báo bằng object thường, không dùng ColumnDef của TanStack trực tiếp. */
export interface DataTableColumn<TData> {
  /** Định danh ổn định của cột (camelCase), dùng làm key và lưu cấu hình ẩn/hiện. */
  id: string;
  /** Tiêu đề cột hiển thị (tiếng Việt). */
  header: string;
  /** Nội dung ô. Định dạng tiền/ngày/enum ở đây bằng helper trong `lib/formatting`. */
  cell: (row: TData) => ReactNode;
  /** Nội dung dòng tổng kết ở `<tfoot>`; bỏ trống nếu cột không có tổng kết. */
  footer?: ReactNode | ((rows: readonly TData[]) => ReactNode);
  /** Có giá trị thì cột sắp xếp được; giá trị được gửi lên server ở tham số `sortBy`. */
  sortKey?: string;
  align?: 'start' | 'center' | 'end';
  /** Ẩn cột dưới breakpoint này để bảng vẫn đọc được trên màn hình hẹp. */
  hideBelow?: 'sm' | 'md' | 'lg';
  /** Class cho cả `th`, `td` và ô `tfoot`, thường là độ rộng (`w-32`) hoặc `whitespace-nowrap`. */
  className?: string;
  /** Cho phép ẩn/đổi thứ tự cột trong drawer tùy chỉnh cột (mặc định `true`). Đặt `false` cho cột cố định. */
  hideable?: boolean;
  /** Trạng thái hiển thị mặc định khi chưa có cấu hình đã lưu (mặc định `true`). */
  defaultVisible?: boolean;
}

export interface DataTableSort {
  sortBy: string;
  sortDirection: SortDirection;
}

/** Metadata phân trang, lấy thẳng từ `PagedResponse` của backend. */
export interface DataTablePage {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface DataTableRowAction<TData> {
  label: string;
  icon?: LucideIcon;
  onSelect: (row: TData) => void;
  variant?: 'default' | 'destructive';
  disabled?: boolean;
}

export type DataTableColumnVisibility = Record<string, boolean>;

export interface DataTableColumnPreferences {
  visibility: DataTableColumnVisibility;
  order: string[];
  version: number;
}

export interface DataTableColumnSettingsConfig {
  /** Khóa lưu localStorage (tự gắn scope theo người dùng đang đăng nhập). Bỏ trống nếu chỉ lưu trong phiên. */
  storageKey?: string;
  /** Tăng khi đổi danh sách/ý nghĩa cột để reset cấu hình cũ của trình duyệt. */
  schemaVersion?: number;
}

export interface DataTableRowSelection<TData> {
  /** Danh sách id dòng đang được chọn (theo `getRowId`). */
  selectedRowIds: readonly string[];
  onSelectedRowIdsChange: (ids: string[]) => void;
  /** Tùy chọn khóa chọn từng dòng (mặc định mọi dòng đều chọn được). */
  isRowSelectable?: (row: TData) => boolean;
  /** Các nút thao tác hàng loạt hiện trên thanh BulkActionBar khi có ít nhất 1 dòng được chọn. */
  bulkActions?: (selectedRows: readonly TData[], selectedIds: readonly string[]) => ReactNode;
  /** Nhãn đếm số mục đã chọn (mặc định: "Đã chọn X mục"). */
  selectionLabel?: (count: number) => string;
}
