import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCwIcon, SearchIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export interface DataTableToolbarSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  maxLength?: number;
  /** Độ trễ debounce (ms), mặc định 300ms. */
  delayMs?: number;
  className?: string;
}

export interface DataTableToolbarProps {
  /** Ô tìm kiếm dùng chung có sẵn debounce + đồng bộ ngược khi URL reset. */
  search?: DataTableToolbarSearchConfig;
  /** Các bộ lọc đặc thù của từng màn hình (`Select`, date input…). */
  filters?: ReactNode;
  /** Số bộ lọc đang bật (hoặc dùng `hasFilters` nếu chỉ cần cờ boolean). */
  activeFilterCount?: number;
  hasFilters?: boolean;
  onReset?: () => void;
  resetLabel?: string;
  /** Nút làm mới dữ liệu (tùy chọn). */
  onRefresh?: () => void;
  isRefreshing?: boolean;
  /** Nhóm nút hành động bên phải (`+ Tạo mới`, nút `Cột`, xuất Excel…). */
  actions?: ReactNode;
  /** Dòng cảnh báo/lỗi validation (ví dụ khoảng ngày không hợp lệ) hiện ngay dưới thanh lọc. */
  validationMessage?: ReactNode;
  className?: string;
}

const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_SEARCH_MAX = 100;

/**
 * Thanh công cụ chuẩn hóa dùng chung cho các bảng dữ liệu:
 * ô tìm kiếm debounce + nhóm filter + nút đặt lại + nút làm mới + cụm nút hành động.
 */
export function DataTableToolbar({
  search,
  filters,
  activeFilterCount,
  hasFilters,
  onReset,
  resetLabel = 'Đặt lại',
  onRefresh,
  isRefreshing = false,
  actions,
  validationMessage,
  className,
}: DataTableToolbarProps) {
  const externalValue = search?.value ?? '';
  const searchOnChange = search?.onChange;
  const delayMs = search?.delayMs ?? DEFAULT_DEBOUNCE_MS;

  const [draft, setDraft] = useState(externalValue);
  const [syncedValue, setSyncedValue] = useState(externalValue);

  // Chỉ ghi đè draft khi URL/props bên ngoài đổi khác giá trị đang gõ (giữ nguyên khoảng trắng cuối khi người dùng đang nhập).
  if (externalValue !== syncedValue) {
    setSyncedValue(externalValue);
    if (draft.trim() !== externalValue) {
      setDraft(externalValue);
    }
  }

  useEffect(() => {
    if (!searchOnChange || draft.trim() === externalValue) return;
    const timer = setTimeout(() => searchOnChange(draft), delayMs);
    return () => clearTimeout(timer);
  }, [draft, externalValue, searchOnChange, delayMs]);

  const showReset = Boolean(
    onReset && (hasFilters || (activeFilterCount !== undefined && activeFilterCount > 0)),
  );

  const handleReset = () => {
    setDraft('');
    onReset?.();
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
          {search && (
            <div
              className={cn(
                'relative w-full sm:w-auto sm:min-w-[200px] sm:flex-1 sm:max-w-xs',
                search.className,
              )}
            >
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label={search.ariaLabel ?? search.placeholder ?? 'Tìm kiếm'}
                placeholder={search.placeholder ?? 'Tìm kiếm…'}
                maxLength={search.maxLength ?? DEFAULT_SEARCH_MAX}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="h-9 pl-9 text-sm"
              />
            </div>
          )}

          {filters}

          {showReset && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="h-9 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
              <span>{resetLabel}</span>
              {activeFilterCount !== undefined && activeFilterCount > 0 && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[11px] leading-none text-foreground">
                  {activeFilterCount}
                </span>
              )}
            </Button>
          )}
        </div>

        {(onRefresh || actions) && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {onRefresh && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="Làm mới dữ liệu"
                className="h-9 gap-1.5 text-xs"
              >
                <RefreshCwIcon
                  className={cn('size-3.5', isRefreshing && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>Làm mới</span>
              </Button>
            )}
            {actions}
          </div>
        )}
      </div>

      {validationMessage}
    </div>
  );
}
