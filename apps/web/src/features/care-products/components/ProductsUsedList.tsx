import { FlaskConicalIcon } from 'lucide-react';
import type { AppointmentProductSummaryDto } from '@spa/shared-types';
import { cn } from '@/lib/utils';

export interface ProductsUsedListProps {
  products?: readonly AppointmentProductSummaryDto[] | null;
  title?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Internal-only read-only list of care products used during a visit (Q-94).
 * Hidden completely when there are no recorded products.
 */
export function ProductsUsedList({
  products,
  title = 'Sản phẩm đã dùng',
  compact = false,
  className,
}: ProductsUsedListProps) {
  if (!products || products.length === 0) return null;

  return (
    <div className={cn('space-y-2', className)}>
      {title && (
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <FlaskConicalIcon className="size-3.5" aria-hidden="true" />
          <span>{title}</span>
          <span className="font-normal">({products.length})</span>
        </div>
      )}
      <ul className={cn('space-y-1.5', compact && 'space-y-1')}>
        {products.map((item) => (
          <li
            key={item.careProductId}
            className={cn(
              'flex items-start gap-2.5 rounded-lg border bg-muted/20 px-2.5 py-2 text-sm',
              compact && 'px-2 py-1.5 text-xs',
            )}
          >
            <div
              className={cn(
                'flex shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50',
                compact ? 'size-7' : 'size-9',
              )}
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="size-full object-cover"
                  loading="lazy"
                />
              ) : (
                <FlaskConicalIcon
                  className={cn('text-muted-foreground', compact ? 'size-3.5' : 'size-4')}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                <span className="font-medium text-foreground">{item.name}</span>
                {item.brand && (
                  <span className="text-xs text-muted-foreground">· {item.brand}</span>
                )}
              </div>
              {item.note && <p className="mt-0.5 text-xs text-muted-foreground">{item.note}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
