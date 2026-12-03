import type {
  DataTableColumn,
  DataTableColumnPreferences,
  DataTableColumnVisibility,
} from './dataTable.types';

/** Phiên bản mặc định của schema cấu hình cột trong localStorage. */
export const COLUMN_PREFERENCES_VERSION = 1;

export function isColumnHideable<TData>(column: DataTableColumn<TData>): boolean {
  return column.hideable !== false;
}

export function buildDefaultVisibility<TData>(
  columns: readonly DataTableColumn<TData>[],
): DataTableColumnVisibility {
  return Object.fromEntries(
    columns.map((column) => [
      column.id,
      isColumnHideable(column) ? (column.defaultVisible ?? true) : true,
    ]),
  );
}

export function buildDefaultOrder<TData>(columns: readonly DataTableColumn<TData>[]): string[] {
  return columns.map((column) => column.id);
}

export function buildDefaultPreferences<TData>(
  columns: readonly DataTableColumn<TData>[],
): DataTableColumnPreferences {
  return {
    visibility: buildDefaultVisibility(columns),
    order: buildDefaultOrder(columns),
    version: COLUMN_PREFERENCES_VERSION,
  };
}

/** Bỏ id lạ/trùng và nối các cột mới phát sinh vào cuối thứ tự đã lưu. */
export function normalizeColumnOrder<TData>(
  order: readonly string[] | undefined,
  columns: readonly DataTableColumn<TData>[],
): string[] {
  const allowed = new Set(columns.map((column) => column.id));
  const seen = new Set<string>();
  const next: string[] = [];

  for (const id of order ?? []) {
    if (!allowed.has(id) || seen.has(id)) continue;
    next.push(id);
    seen.add(id);
  }

  for (const column of columns) {
    if (!seen.has(column.id)) next.push(column.id);
  }

  return next;
}

/**
 * Chuẩn hóa visibility: ép cột cố định (`hideable: false`) luôn hiện, bỏ id lạ,
 * và đảm bảo luôn có tối thiểu 1 cột đang hiển thị.
 */
export function normalizeColumnVisibility<TData>(
  visibility: DataTableColumnVisibility | undefined,
  columns: readonly DataTableColumn<TData>[],
): DataTableColumnVisibility {
  const next: DataTableColumnVisibility = {};
  for (const column of columns) {
    if (!isColumnHideable(column)) {
      next[column.id] = true;
    } else {
      next[column.id] = visibility?.[column.id] ?? column.defaultVisible ?? true;
    }
  }

  const hasAnyVisible = columns.some((column) => next[column.id] !== false);
  if (!hasAnyVisible) {
    return buildDefaultVisibility(columns);
  }

  return next;
}

/** Trả về danh sách cột đã sắp thứ tự và lọc theo visibility. */
export function applyColumnPreferences<TData>(
  columns: readonly DataTableColumn<TData>[],
  preferences: DataTableColumnPreferences,
): DataTableColumn<TData>[] {
  const byId = new Map(columns.map((column) => [column.id, column] as const));
  const normalizedOrder = normalizeColumnOrder(preferences.order, columns);
  const normalizedVisibility = normalizeColumnVisibility(preferences.visibility, columns);

  const resolved: DataTableColumn<TData>[] = [];
  for (const id of normalizedOrder) {
    const column = byId.get(id);
    if (!column) continue;
    if (normalizedVisibility[id] === false) continue;
    resolved.push(column);
  }

  return resolved.length > 0 ? resolved : [...columns];
}

/** Kiểm tra cấu hình hiện tại có khác mặc định hay không (để hiện badge trên nút Cột). */
export function hasCustomColumnPreferences<TData>(
  columns: readonly DataTableColumn<TData>[],
  preferences: DataTableColumnPreferences,
): boolean {
  const defaults = buildDefaultPreferences(columns);
  const order = normalizeColumnOrder(preferences.order, columns);
  const visibility = normalizeColumnVisibility(preferences.visibility, columns);

  if (order.some((id, index) => id !== defaults.order[index])) return true;
  return columns.some((column) => visibility[column.id] !== defaults.visibility[column.id]);
}

/** Khóa lưu theo user + tên bảng + schemaVersion để người dùng khác không đọc nhầm cấu hình. */
export function scopeColumnStorageKey({
  storageKey,
  userId,
  schemaVersion,
}: {
  storageKey?: string;
  userId?: string | null;
  schemaVersion?: number;
}): string | undefined {
  if (!storageKey) return undefined;
  const userScope = userId || 'anonymous';
  return `spa:table-columns:${userScope}:${storageKey}:${schemaVersion ?? COLUMN_PREFERENCES_VERSION}`;
}

export function readStoredColumnPreferences<TData>(
  scopedStorageKey: string | undefined,
  columns: readonly DataTableColumn<TData>[],
): DataTableColumnPreferences {
  const defaults = buildDefaultPreferences(columns);
  if (!scopedStorageKey || typeof window === 'undefined') return defaults;

  try {
    const raw = window.localStorage.getItem(scopedStorageKey);
    if (!raw) return defaults;

    const parsed = JSON.parse(raw) as Partial<DataTableColumnPreferences>;
    return {
      visibility: normalizeColumnVisibility(parsed.visibility, columns),
      order: normalizeColumnOrder(parsed.order, columns),
      version: COLUMN_PREFERENCES_VERSION,
    };
  } catch {
    return defaults;
  }
}

export function writeStoredColumnPreferences(
  scopedStorageKey: string | undefined,
  preferences: DataTableColumnPreferences,
) {
  if (!scopedStorageKey || typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(scopedStorageKey, JSON.stringify(preferences));
  } catch {
    // Bỏ qua khi localStorage bị chặn hoặc đầy; state trong phiên vẫn hoạt động bình thường.
  }
}
