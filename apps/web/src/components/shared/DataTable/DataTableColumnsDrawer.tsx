import { useMemo, useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import {
  buildDefaultOrder,
  buildDefaultVisibility,
  COLUMN_PREFERENCES_VERSION,
  isColumnHideable,
  normalizeColumnOrder,
} from './columnPreferences';
import type {
  DataTableColumn,
  DataTableColumnPreferences,
  DataTableColumnVisibility,
} from './dataTable.types';

export interface DataTableColumnsButtonProps {
  visibleCount: number;
  totalCount: number;
  isCustomized?: boolean;
  onClick: () => void;
  className?: string;
}

/** Nút mở Drawer tùy chỉnh cột hiển thị (tương tự nút Cột của FIN-Solution). */
export function DataTableColumnsButton({
  visibleCount,
  totalCount,
  isCustomized = false,
  onClick,
  className,
}: DataTableColumnsButtonProps) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      aria-label={`Tùy chỉnh cột hiển thị (${visibleCount}/${totalCount})`}
      className={cn('h-9 shrink-0 gap-1.5 text-xs font-medium', className)}
    >
      <SlidersHorizontalIcon className="size-3.5" aria-hidden="true" />
      <span>Cột</span>
      <span
        className={cn(
          'rounded-full px-1.5 py-0.5 font-mono text-[11px] leading-none',
          isCustomized
            ? 'bg-primary/15 text-primary'
            : 'bg-muted text-muted-foreground',
        )}
      >
        {visibleCount}/{totalCount}
      </span>
    </Button>
  );
}

export interface DataTableColumnsDrawerProps<TData> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  columns: readonly DataTableColumn<TData>[];
  preferences: DataTableColumnPreferences;
  onApply: (preferences: DataTableColumnPreferences) => void;
}

function reorderIds(ids: readonly string[], fromIndex: number, toIndex: number): string[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= ids.length ||
    toIndex >= ids.length
  ) {
    return [...ids];
  }
  const next = [...ids];
  const [moved] = next.splice(fromIndex, 1);
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved);
  }
  return next;
}

interface ColumnsDrawerBodyProps<TData> {
  columns: readonly DataTableColumn<TData>[];
  preferences: DataTableColumnPreferences;
  onApply: (preferences: DataTableColumnPreferences) => void;
  onClose: () => void;
}

/**
 * Nội dung bên trong Sheet — chỉ mount khi Drawer mở để draft tự khởi tạo sạch theo preferences hiện tại.
 */
function ColumnsDrawerBody<TData>({
  columns,
  preferences,
  onApply,
  onClose,
}: ColumnsDrawerBodyProps<TData>) {
  const [draftVisibility, setDraftVisibility] = useState<DataTableColumnVisibility>(
    () => ({ ...preferences.visibility }),
  );
  const [draftOrder, setDraftOrder] = useState<string[]>(() =>
    normalizeColumnOrder(preferences.order, columns),
  );
  const [query, setQuery] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const columnsById = useMemo(
    () => new Map(columns.map((column) => [column.id, column] as const)),
    [columns],
  );

  const orderedColumns = useMemo(() => {
    const list: DataTableColumn<TData>[] = [];
    for (const id of draftOrder) {
      const column = columnsById.get(id);
      if (column) list.push(column);
    }
    return list;
  }, [draftOrder, columnsById]);

  const keyword = query.trim().toLowerCase();
  const filteredColumns = keyword
    ? orderedColumns.filter((column) => column.header.toLowerCase().includes(keyword))
    : orderedColumns;

  const visibleCount = columns.filter((column) => draftVisibility[column.id] !== false).length;
  const canReorder = !keyword && orderedColumns.length > 1;

  const isLocked = (column: DataTableColumn<TData>) => {
    if (!isColumnHideable(column)) return true;
    if (draftVisibility[column.id] === false) return false;
    return visibleCount <= 1;
  };

  const moveByDelta = (columnId: string, delta: -1 | 1) => {
    const currentIndex = draftOrder.indexOf(columnId);
    const targetIndex = currentIndex + delta;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= draftOrder.length) return;
    setDraftOrder((prev) => reorderIds(prev, currentIndex, targetIndex));
  };

  const handleDropOn = (targetId: string) => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const fromIndex = draftOrder.indexOf(draggingId);
    const toIndex = draftOrder.indexOf(targetId);
    setDraftOrder((prev) => reorderIds(prev, fromIndex, toIndex));
    setDraggingId(null);
    setDragOverId(null);
  };

  const handleShowAll = () => {
    setDraftVisibility(Object.fromEntries(columns.map((column) => [column.id, true])));
  };

  const handleRestoreDefault = () => {
    setDraftVisibility(buildDefaultVisibility(columns));
    setDraftOrder(buildDefaultOrder(columns));
  };

  const handleSave = () => {
    onApply({
      visibility: draftVisibility,
      order: normalizeColumnOrder(draftOrder, columns),
      version: COLUMN_PREFERENCES_VERSION,
    });
    onClose();
  };

  return (
    <>
      <SheetHeader className="shrink-0 border-b px-4 py-3 text-left">
        <SheetTitle>Tùy chỉnh cột</SheetTitle>
        <SheetDescription>Chọn cột hiển thị và kéo thả hoặc di chuyển để đổi thứ tự.</SheetDescription>
      </SheetHeader>

      <div className="shrink-0 space-y-2 border-b px-4 py-3">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm tên cột…"
            aria-label="Tìm tên cột"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Đang hiển thị {visibleCount}/{columns.length} cột
          </span>
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={handleShowAll}
            disabled={visibleCount === columns.length}
            className="h-auto px-0 text-xs"
          >
            Hiện tất cả
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {filteredColumns.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Không tìm thấy cột phù hợp.
          </p>
        ) : (
          <ul className="space-y-1.5" aria-label="Danh sách cột hiển thị">
            {filteredColumns.map((column) => {
              const fixed = !isColumnHideable(column);
              const locked = isLocked(column);
              const checked = draftVisibility[column.id] !== false;
              const orderIndex = draftOrder.indexOf(column.id);
              const itemDraggable = canReorder && !fixed;

              return (
                <li
                  key={column.id}
                  draggable={itemDraggable}
                  onDragStart={() => {
                    if (!itemDraggable) return;
                    setDraggingId(column.id);
                  }}
                  onDragOver={(event) => {
                    if (!itemDraggable || !draggingId) return;
                    event.preventDefault();
                    if (dragOverId !== column.id) setDragOverId(column.id);
                  }}
                  onDrop={(event) => {
                    if (!itemDraggable) return;
                    event.preventDefault();
                    handleDropOn(column.id);
                  }}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setDragOverId(null);
                  }}
                  className={cn(
                    'flex items-center gap-2 rounded-md border bg-card px-2.5 py-2 transition-colors',
                    draggingId === column.id && 'opacity-50',
                    dragOverId === column.id &&
                      draggingId !== column.id &&
                      'border-primary bg-primary/5',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'shrink-0 text-muted-foreground',
                      itemDraggable ? 'cursor-grab active:cursor-grabbing' : 'opacity-35',
                    )}
                    title={itemDraggable ? 'Kéo để đổi thứ tự cột' : undefined}
                  >
                    <GripVerticalIcon className="size-4" />
                  </span>

                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <Checkbox
                      checked={checked}
                      disabled={locked}
                      aria-label={column.header}
                      onCheckedChange={(value) =>
                        setDraftVisibility((current) => ({
                          ...current,
                          [column.id]: Boolean(value),
                        }))
                      }
                    />
                    <span className="truncate text-sm text-foreground">{column.header}</span>
                  </label>

                  {fixed ? (
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      Cố định
                    </span>
                  ) : (
                    canReorder && (
                      <div className="flex shrink-0 items-center gap-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Đưa cột ${column.header} lên trên`}
                          disabled={orderIndex <= 0}
                          onClick={() => moveByDelta(column.id, -1)}
                        >
                          <ArrowUpIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={`Đưa cột ${column.header} xuống dưới`}
                          disabled={orderIndex >= draftOrder.length - 1}
                          onClick={() => moveByDelta(column.id, 1)}
                        >
                          <ArrowDownIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <SheetFooter className="flex-row items-center justify-between gap-2 border-t px-4 py-3">
        <Button type="button" variant="ghost" size="sm" onClick={handleRestoreDefault}>
          Khôi phục mặc định
        </Button>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Hủy
          </Button>
          <Button type="button" size="sm" onClick={handleSave}>
            Áp dụng
          </Button>
        </div>
      </SheetFooter>
    </>
  );
}

/**
 * Drawer tùy chỉnh cột bên phải (học theo FIN-Solution): chỉnh draft ẩn/hiện + thứ tự,
 * chỉ lưu khi bấm "Áp dụng".
 */
export function DataTableColumnsDrawer<TData>({
  open,
  onOpenChange,
  columns,
  preferences,
  onApply,
}: DataTableColumnsDrawerProps<TData>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-sm">
        {open && (
          <ColumnsDrawerBody
            columns={columns}
            preferences={preferences}
            onApply={onApply}
            onClose={() => onOpenChange(false)}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}
