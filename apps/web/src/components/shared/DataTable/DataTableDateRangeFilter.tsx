import { useState } from 'react';
import { AlertCircleIcon, CalendarRangeIcon, ChevronDownIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface DataTableDateRangePreset {
  id: string;
  label: string;
  fromDate: string;
  toDate: string;
}

export interface DataTableDateRangeFilterProps {
  fromDate: string;
  toDate: string;
  onChange: (next: { fromDate: string; toDate: string }) => void;
  presets?: readonly DataTableDateRangePreset[];
  /** Nhãn hiển thị khi chưa chọn ngày nào (mặc định "Khoảng ngày"). */
  placeholder?: string;
  /** Cho phép xóa trắng khoảng ngày (mặc định `true`). Đặt `false` nếu khoảng ngày luôn bắt buộc. */
  clearable?: boolean;
  invalid?: boolean;
  errorMessage?: string | null;
  fromInputId?: string;
  toInputId?: string;
  ariaLabel?: string;
  className?: string;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function formatFullDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function summarizeRange(
  fromDate: string,
  toDate: string,
  activePreset: DataTableDateRangePreset | undefined,
  placeholder: string,
): string {
  if (activePreset) {
    if (activePreset.fromDate === activePreset.toDate) {
      return `${activePreset.label} · ${formatShortDate(activePreset.fromDate)}`;
    }
    return `${activePreset.label} · ${formatShortDate(activePreset.fromDate)}–${formatShortDate(activePreset.toDate)}`;
  }

  if (fromDate && toDate) {
    const sameYear = fromDate.slice(0, 4) === toDate.slice(0, 4);
    return sameYear
      ? `${formatShortDate(fromDate)} – ${formatFullDate(toDate)}`
      : `${formatFullDate(fromDate)} – ${formatFullDate(toDate)}`;
  }

  if (fromDate) return `Từ ${formatFullDate(fromDate)}`;
  if (toDate) return `Đến ${formatFullDate(toDate)}`;
  return placeholder;
}

/**
 * Bộ lọc khoảng ngày gọn 1 nút Popover dùng chung cho DataTableToolbar
 * (preset chọn nhanh + Từ ngày / Đến ngày + xóa khoảng ngày).
 */
export function DataTableDateRangeFilter({
  fromDate,
  toDate,
  onChange,
  presets = [],
  placeholder = 'Khoảng ngày',
  clearable = true,
  invalid = false,
  errorMessage,
  fromInputId = 'table-filter-from-date',
  toInputId = 'table-filter-to-date',
  ariaLabel = 'Chọn khoảng ngày lọc',
  className,
}: DataTableDateRangeFilterProps) {
  const [open, setOpen] = useState(false);

  const activePreset = presets.find(
    (preset) => preset.fromDate === fromDate && preset.toDate === toDate,
  );
  const hasValue = Boolean(fromDate || toDate);
  const label = summarizeRange(fromDate, toDate, activePreset, placeholder);

  const handleSelectPreset = (preset: DataTableDateRangePreset) => {
    onChange({ fromDate: preset.fromDate, toDate: preset.toDate });
    setOpen(false);
  };

  const handleClear = () => {
    onChange({ fromDate: '', toDate: '' });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={ariaLabel}
          className={cn(
            'h-9 gap-1.5 px-3 text-sm font-normal',
            !hasValue && 'text-muted-foreground',
            invalid && 'border-destructive text-destructive',
            className,
          )}
        >
          <CalendarRangeIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{label}</span>
          <ChevronDownIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3 p-3.5">
        {presets.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">Chọn nhanh</p>
              {clearable && hasValue && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClear}
                  className="h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  <XIcon className="size-3" aria-hidden="true" />
                  Xóa ngày
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => {
                const isActive = activePreset?.id === preset.id;
                return (
                  <Button
                    key={preset.id}
                    type="button"
                    variant={isActive ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => handleSelectPreset(preset)}
                    className={cn(
                      'h-8 px-2.5 text-xs',
                      isActive &&
                        'border border-primary/40 bg-primary/10 font-medium text-primary hover:bg-primary/15',
                    )}
                  >
                    {preset.label}
                  </Button>
                );
              })}
            </div>
          </div>
        )}

        <div className={cn('grid grid-cols-2 gap-2.5', presets.length > 0 && 'border-t pt-3')}>
          <div className="space-y-1">
            <Label htmlFor={fromInputId} className="text-xs font-medium text-muted-foreground">
              Từ ngày
            </Label>
            <Input
              id={fromInputId}
              type="date"
              value={fromDate}
              onChange={(event) => onChange({ fromDate: event.target.value, toDate })}
              aria-invalid={invalid || undefined}
              className="h-9 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={toInputId} className="text-xs font-medium text-muted-foreground">
              Đến ngày
            </Label>
            <Input
              id={toInputId}
              type="date"
              value={toDate}
              onChange={(event) => onChange({ fromDate, toDate: event.target.value })}
              aria-invalid={invalid || undefined}
              className="h-9 text-xs"
            />
          </div>
        </div>

        {presets.length === 0 && clearable && hasValue && (
          <div className="flex justify-end border-t pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClear}
              className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3" aria-hidden="true" />
              Xóa khoảng ngày
            </Button>
          </div>
        )}

        {errorMessage && (
          <p role="alert" className="flex items-center gap-1.5 text-xs text-destructive">
            <AlertCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
