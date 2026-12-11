import type { NotificationType } from '@spa/shared-types';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { notificationTypeLabels } from '../types';

interface NotificationFilterTabsProps {
  unreadOnly: boolean;
  onUnreadOnlyChange: (unreadOnly: boolean) => void;
  type?: NotificationType;
  onTypeChange: (type: NotificationType | undefined) => void;
  unreadCount: number;
}

const typeOptions: { value: NotificationType | 'all'; label: string }[] = [
  { value: 'all', label: 'Tất cả loại' },
  { value: 'appointment', label: notificationTypeLabels.appointment },
  { value: 'payment', label: notificationTypeLabels.payment },
  { value: 'treatment', label: notificationTypeLabels.treatment },
  { value: 'promotion', label: notificationTypeLabels.promotion },
  { value: 'system', label: notificationTypeLabels.system },
];

export function NotificationFilterTabs({
  unreadOnly,
  onUnreadOnlyChange,
  type,
  onTypeChange,
  unreadCount,
}: NotificationFilterTabsProps) {
  return (
    <div className="flex flex-col gap-3 border-b sm:flex-row sm:items-end sm:justify-between">
      <div role="group" aria-label="Lọc trạng thái đọc" className="flex gap-6">
        <button
          type="button"
          aria-pressed={!unreadOnly}
          onClick={() => onUnreadOnlyChange(false)}
          className={cn(
            '-mb-px border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
            !unreadOnly
              ? 'border-primary font-semibold text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          Tất cả
        </button>

        <button
          type="button"
          aria-pressed={unreadOnly}
          onClick={() => onUnreadOnlyChange(true)}
          className={cn(
            '-mb-px inline-flex items-center gap-1.5 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
            unreadOnly
              ? 'border-primary font-semibold text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <span>Chưa đọc</span>
          {unreadCount > 0 && (
            <Badge
              variant="secondary"
              className="flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 py-0 text-[11px]"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </button>
      </div>

      <div className="w-full pb-2 sm:w-48">
        <Select
          value={type ?? 'all'}
          onValueChange={(val) =>
            onTypeChange(val === 'all' ? undefined : (val as NotificationType))
          }
        >
          <SelectTrigger aria-label="Lọc theo loại thông báo" className="h-9 text-xs">
            <SelectValue placeholder="Lọc theo loại" />
          </SelectTrigger>
          <SelectContent>
            {typeOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
