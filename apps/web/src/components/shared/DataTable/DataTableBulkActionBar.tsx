import type { ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface DataTableBulkActionBarProps {
  selectedCount: number;
  label?: string;
  actions?: ReactNode;
  onClear: () => void;
  className?: string;
}

/**
 * Thanh thao tác hàng loạt hiện khi người dùng chọn ít nhất 1 dòng trên DataTable.
 */
export function DataTableBulkActionBar({
  selectedCount,
  label,
  actions,
  onClear,
  className,
}: DataTableBulkActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div
      role="region"
      aria-label="Thao tác hàng loạt"
      className={cn(
        'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm',
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <span className="font-medium text-foreground">
          {label ?? `Đã chọn ${selectedCount} mục`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {actions}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClear}
          className="h-8 gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-3.5" aria-hidden="true" />
          Bỏ chọn
        </Button>
      </div>
    </div>
  );
}
