import { useCallback, useMemo, useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import {
  applyColumnPreferences,
  buildDefaultPreferences,
  COLUMN_PREFERENCES_VERSION,
  hasCustomColumnPreferences,
  normalizeColumnOrder,
  normalizeColumnVisibility,
  readStoredColumnPreferences,
  scopeColumnStorageKey,
  writeStoredColumnPreferences,
} from './columnPreferences';
import type {
  DataTableColumn,
  DataTableColumnPreferences,
  DataTableSort,
} from './dataTable.types';

export interface UseColumnPreferencesOptions<TData> {
  columns: readonly DataTableColumn<TData>[];
  storageKey?: string;
  schemaVersion?: number;
  sort?: DataTableSort | null;
  onSortChange?: (sort: DataTableSort | null) => void;
}

export interface UseColumnPreferencesResult<TData> {
  preferences: DataTableColumnPreferences;
  visibleColumns: DataTableColumn<TData>[];
  visibleCount: number;
  totalCount: number;
  isCustomized: boolean;
  applyPreferences: (next: DataTableColumnPreferences) => void;
  resetPreferences: () => void;
}

/**
 * Quản lý trạng thái ẩn/hiện & thứ tự cột, đồng bộ localStorage theo user + storageKey.
 */
export function useColumnPreferences<TData>({
  columns,
  storageKey,
  schemaVersion,
  sort,
  onSortChange,
}: UseColumnPreferencesOptions<TData>): UseColumnPreferencesResult<TData> {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const scopedStorageKey = useMemo(
    () => scopeColumnStorageKey({ storageKey, userId, schemaVersion }),
    [storageKey, userId, schemaVersion],
  );

  const [storedKey, setStoredKey] = useState(scopedStorageKey);
  const [preferences, setPreferences] = useState<DataTableColumnPreferences>(() =>
    readStoredColumnPreferences(scopedStorageKey, columns),
  );

  if (scopedStorageKey !== storedKey) {
    setStoredKey(scopedStorageKey);
    setPreferences(readStoredColumnPreferences(scopedStorageKey, columns));
  }

  const normalizedPreferences = useMemo<DataTableColumnPreferences>(
    () => ({
      visibility: normalizeColumnVisibility(preferences.visibility, columns),
      order: normalizeColumnOrder(preferences.order, columns),
      version: COLUMN_PREFERENCES_VERSION,
    }),
    [preferences, columns],
  );

  const visibleColumns = useMemo(
    () => applyColumnPreferences(columns, normalizedPreferences),
    [columns, normalizedPreferences],
  );

  const isCustomized = useMemo(
    () => hasCustomColumnPreferences(columns, normalizedPreferences),
    [columns, normalizedPreferences],
  );

  const applyPreferences = useCallback(
    (next: DataTableColumnPreferences) => {
      const accepted: DataTableColumnPreferences = {
        visibility: normalizeColumnVisibility(next.visibility, columns),
        order: normalizeColumnOrder(next.order, columns),
        version: COLUMN_PREFERENCES_VERSION,
      };
      setPreferences(accepted);
      writeStoredColumnPreferences(scopedStorageKey, accepted);

      // Nếu người dùng ẩn cột đang sắp xếp thì bỏ sort để tránh bảng sắp theo cột khuất.
      if (sort && onSortChange) {
        const sortedColumn = columns.find((column) => column.sortKey === sort.sortBy);
        if (sortedColumn && accepted.visibility[sortedColumn.id] === false) {
          onSortChange(null);
        }
      }
    },
    [columns, scopedStorageKey, sort, onSortChange],
  );

  const resetPreferences = useCallback(() => {
    applyPreferences(buildDefaultPreferences(columns));
  }, [applyPreferences, columns]);

  return {
    preferences: normalizedPreferences,
    visibleColumns,
    visibleCount: visibleColumns.length,
    totalCount: columns.length,
    isCustomized,
    applyPreferences,
    resetPreferences,
  };
}
