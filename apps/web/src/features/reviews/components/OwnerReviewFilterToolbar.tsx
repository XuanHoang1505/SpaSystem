import { SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { DataTableToolbar } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export interface OwnerReviewFilterToolbarProps {
  search: string;
  onSearchChange: (search: string) => void;
  rating: string;
  onRatingChange: (rating: string) => void;
  productType: string;
  onProductTypeChange: (productType: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
  hasReply: string;
  onHasReplyChange: (hasReply: string) => void;
  hasFilters: boolean;
  onReset: () => void;
  onClearSecondary?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function OwnerReviewFilterToolbar({
  search,
  onSearchChange,
  rating,
  onRatingChange,
  productType,
  onProductTypeChange,
  status,
  onStatusChange,
  hasReply,
  onHasReplyChange,
  hasFilters,
  onReset,
  onClearSecondary,
  onRefresh,
  isRefreshing = false,
}: OwnerReviewFilterToolbarProps) {
  const secondaryCount = [Boolean(rating), Boolean(productType)].filter(Boolean).length;
  const activeFilterCount = [
    Boolean(search),
    Boolean(rating),
    Boolean(productType),
    Boolean(status),
    Boolean(hasReply),
  ].filter(Boolean).length;

  return (
    <DataTableToolbar
      search={{
        value: search,
        onChange: onSearchChange,
        ariaLabel: 'Tìm kiếm đánh giá',
        placeholder: 'Tìm tên khách, SĐT, nội dung...',
      }}
      filters={
        <>
          <Select
            value={status || 'all'}
            onValueChange={(val) => onStatusChange(val === 'all' ? '' : val)}
          >
            <SelectTrigger className="h-9 w-[150px] text-sm" aria-label="Lọc theo trạng thái">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả trạng thái</SelectItem>
              <SelectItem value="visible">Đang hiển thị</SelectItem>
              <SelectItem value="hidden">Đã ẩn</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={hasReply || 'all'}
            onValueChange={(val) => onHasReplyChange(val === 'all' ? '' : val)}
          >
            <SelectTrigger className="h-9 w-[150px] text-sm" aria-label="Lọc theo phản hồi">
              <SelectValue placeholder="Phản hồi" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả phản hồi</SelectItem>
              <SelectItem value="true">Đã phản hồi</SelectItem>
              <SelectItem value="false">Chưa phản hồi</SelectItem>
            </SelectContent>
          </Select>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label="Bộ lọc bổ sung (số sao, loại sản phẩm)"
                className={cn(
                  'h-9 gap-1.5 px-3 text-sm font-normal',
                  secondaryCount > 0 && 'border-primary/40 bg-primary/5 text-primary',
                )}
              >
                <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
                <span>Lọc thêm</span>
                {secondaryCount > 0 && (
                  <span className="rounded-full bg-primary px-1.5 py-0.5 font-mono text-[11px] leading-none text-primary-foreground">
                    {secondaryCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-3 p-3.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">Lọc đánh giá bổ sung</p>
                {secondaryCount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (onClearSecondary) {
                        onClearSecondary();
                      } else {
                        onRatingChange('');
                        onProductTypeChange('');
                      }
                    }}
                    className="h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <XIcon className="size-3" aria-hidden="true" />
                    Xóa
                  </Button>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="review-filter-rating" className="text-xs text-muted-foreground">
                  Số sao
                </Label>
                <Select
                  value={rating || 'all'}
                  onValueChange={(val) => onRatingChange(val === 'all' ? '' : val)}
                >
                  <SelectTrigger id="review-filter-rating" className="h-9 w-full text-sm">
                    <SelectValue placeholder="Tất cả số sao" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả số sao</SelectItem>
                    <SelectItem value="5">5 sao</SelectItem>
                    <SelectItem value="4">4 sao</SelectItem>
                    <SelectItem value="3">3 sao</SelectItem>
                    <SelectItem value="2">2 sao</SelectItem>
                    <SelectItem value="1">1 sao</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="review-filter-product-type"
                  className="text-xs text-muted-foreground"
                >
                  Loại sản phẩm
                </Label>
                <Select
                  value={productType || 'all'}
                  onValueChange={(val) => onProductTypeChange(val === 'all' ? '' : val)}
                >
                  <SelectTrigger id="review-filter-product-type" className="h-9 w-full text-sm">
                    <SelectValue placeholder="Tất cả loại" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả loại</SelectItem>
                    <SelectItem value="service">Dịch vụ lẻ</SelectItem>
                    <SelectItem value="package">Gói dịch vụ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </PopoverContent>
          </Popover>
        </>
      }
      hasFilters={hasFilters}
      activeFilterCount={activeFilterCount}
      onReset={onReset}
      onRefresh={onRefresh}
      isRefreshing={isRefreshing}
    />
  );
}

/** Alias to support legacy/backwards compatibility */
export { OwnerReviewFilterToolbar as OwnerReviewFilterBar };
