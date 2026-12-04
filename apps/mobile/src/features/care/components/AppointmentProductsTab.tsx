import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { ArrowDown, ArrowUp, FlaskConical, Trash2 } from 'lucide-react-native';
import { ApiClientError, careErrorCodes, careProductsQueryKeys } from '@spa/api-client';
import type {
  AppointmentDetail,
  AppointmentProductItemDto,
  CareProductDto,
} from '@spa/shared-types';
import { useQueryClient } from '@tanstack/react-query';
import { AppButton } from '@components/common/AppButton';
import { AppInput } from '@components/common/AppInput';
import { AppLoader } from '@components/common/AppLoader';
import { AppNotice } from '@components/common/AppNotice';
import { AppText } from '@components/common/AppText';
import { ErrorState } from '@components/common/ErrorState';
import { colors } from '@/theme/colors';
import {
  useAppointmentProducts,
  useSaveAppointmentProducts,
} from '../hooks/useAppointmentProducts';
import { formatDisplayDate } from '../utils/careHelpers';
import { CareProductPickerModal } from './CareProductPickerModal';

const MAX_PRODUCTS = 15;

interface DraftItem {
  careProductId: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  note: string;
  isProductActive: boolean;
}

function toDraft(item: AppointmentProductItemDto): DraftItem {
  return {
    careProductId: item.careProductId,
    name: item.name,
    brand: item.brand,
    imageUrl: item.imageUrl,
    note: item.note ?? '',
    isProductActive: item.isProductActive,
  };
}

interface Props {
  appointment: AppointmentDetail;
}

export function AppointmentProductsTab({ appointment }: Props) {
  const queryClient = useQueryClient();
  const query = useAppointmentProducts(appointment.id);
  const saveMutation = useSaveAppointmentProducts(appointment.id);

  const [draft, setDraft] = useState<DraftItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const items = useMemo<DraftItem[]>(
    () => (dirty ? draft : (query.data?.items.map(toDraft) ?? [])),
    [dirty, draft, query.data],
  );

  const selectedIds = useMemo(() => new Set(items.map((i) => i.careProductId)), [items]);

  if (query.isLoading) {
    return (
      <View style={styles.center}>
        <AppLoader />
      </View>
    );
  }

  if (query.isError || !query.data) {
    return (
      <View style={styles.container}>
        <ErrorState
          message="Không tải được danh sách sản phẩm đã dùng."
          onRetry={() => void query.refetch()}
        />
      </View>
    );
  }

  const { canEdit, editDeadlineDate } = query.data;
  const atLimit = items.length >= MAX_PRODUCTS;

  const updateItems = (updater: (current: DraftItem[]) => DraftItem[]) => {
    setDraft(updater(items));
    setDirty(true);
  };

  const handleSelectProduct = (product: CareProductDto) => {
    if (selectedIds.has(product.id) || items.length >= MAX_PRODUCTS) return;
    updateItems((prev) => [
      ...prev,
      {
        careProductId: product.id,
        name: product.name,
        brand: product.brand,
        imageUrl: product.imageUrl,
        note: '',
        isProductActive: product.isActive,
      },
    ]);
  };

  const handleRemove = (careProductId: string) => {
    updateItems((prev) => prev.filter((item) => item.careProductId !== careProductId));
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    updateItems((prev) => {
      const next = [...prev];
      const current = next[index];
      const other = next[target];
      if (!current || !other) return prev;
      next[index] = other;
      next[target] = current;
      return next;
    });
  };

  const handleNoteChange = (careProductId: string, note: string) => {
    updateItems((prev) =>
      prev.map((item) => (item.careProductId === careProductId ? { ...item, note } : item)),
    );
  };

  const handleSave = async () => {
    try {
      await saveMutation.mutateAsync({
        products: items.map((item) => ({
          careProductId: item.careProductId,
          note: item.note.trim() ? item.note.trim() : null,
        })),
      });
      setDirty(false);
      Alert.alert('Thành công', 'Đã lưu sản phẩm dùng trong buổi chăm sóc.');
    } catch (err: unknown) {
      const code = err instanceof ApiClientError ? err.errors[0]?.code : undefined;
      if (code === careErrorCodes.careProductInactive) {
        void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
      } else if (
        code === careErrorCodes.careProductsTooEarly ||
        code === careErrorCodes.careProductsLocked ||
        code === careErrorCodes.appointmentStatusInvalid
      ) {
        setDirty(false);
        void query.refetch();
      }
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Không thể lưu danh sách sản phẩm. Vui lòng thử lại.';
      Alert.alert('Không thể lưu', message);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <AppText style={styles.heading}>
            Sản phẩm dùng trong buổi ({items.length}/{MAX_PRODUCTS})
          </AppText>
          {editDeadlineDate ? (
            <AppText style={styles.deadline}>
              {canEdit
                ? `Chỉnh sửa đến hết ${formatDisplayDate(editDeadlineDate)}`
                : `Đã khóa sau ${formatDisplayDate(editDeadlineDate)}`}
            </AppText>
          ) : null}
        </View>
      </View>

      {!canEdit ? (
        <AppNotice
          tone="info"
          message={
            appointment.status === 'confirmed'
              ? 'Chưa tới ngày hẹn nên chưa thể ghi nhận sản phẩm.'
              : appointment.status === 'completed'
                ? 'Đã quá hạn chỉnh sửa sản phẩm cho buổi này (chỉ xem).'
                : 'Trạng thái lịch hẹn hiện tại chỉ cho phép xem lại sản phẩm đã ghi.'
          }
        />
      ) : null}

      {items.length === 0 ? (
        <View style={styles.emptyCard}>
          <FlaskConical size={28} color={colors.muted} />
          <AppText style={styles.emptyTitle}>Chưa ghi nhận sản phẩm nào cho buổi này</AppText>
          <AppText style={styles.emptySub}>
            {canEdit
              ? 'Chọn các sản phẩm chăm sóc đã dùng cho khách trong buổi này.'
              : 'Buổi chăm sóc này chưa có sản phẩm nào được ghi nhận.'}
          </AppText>
        </View>
      ) : (
        <View style={styles.list}>
          {items.map((item, index) => (
            <View key={item.careProductId} style={styles.itemCard}>
              <View style={styles.itemTop}>
                <View style={styles.thumb}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.thumbImg}
                      resizeMode="cover"
                    />
                  ) : (
                    <FlaskConical size={18} color={colors.muted} />
                  )}
                </View>

                <View style={styles.itemInfo}>
                  <View style={styles.nameRow}>
                    <AppText style={styles.orderNum}>#{index + 1}</AppText>
                    <AppText style={styles.itemName}>{item.name}</AppText>
                  </View>
                  {item.brand ? <AppText style={styles.itemBrand}>{item.brand}</AppText> : null}
                  {!item.isProductActive ? (
                    <View style={styles.inactiveBadge}>
                      <AppText style={styles.inactiveText}>Ngừng dùng</AppText>
                    </View>
                  ) : null}
                </View>

                {canEdit ? (
                  <View style={styles.iconActions}>
                    <Pressable
                      onPress={() => handleMove(index, -1)}
                      disabled={index === 0 || saveMutation.isPending}
                      style={[styles.iconBtn, index === 0 && styles.iconBtnDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel={`Đưa ${item.name} lên`}
                    >
                      <ArrowUp size={16} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleMove(index, 1)}
                      disabled={index === items.length - 1 || saveMutation.isPending}
                      style={[styles.iconBtn, index === items.length - 1 && styles.iconBtnDisabled]}
                      accessibilityRole="button"
                      accessibilityLabel={`Đưa ${item.name} xuống`}
                    >
                      <ArrowDown size={16} color={colors.text} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleRemove(item.careProductId)}
                      disabled={saveMutation.isPending}
                      style={styles.iconBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Gỡ ${item.name}`}
                    >
                      <Trash2 size={16} color={colors.error} />
                    </Pressable>
                  </View>
                ) : null}
              </View>

              {canEdit ? (
                <AppInput
                  label={`Ghi chú cho ${item.name}`}
                  hideLabel
                  value={item.note}
                  onChangeText={(text) => handleNoteChange(item.careProductId, text)}
                  placeholder="Ghi chú ngắn (ví dụ: vùng chữ T)..."
                  maxLength={255}
                  editable={!saveMutation.isPending}
                  accessibilityLabel={`Ghi chú cho ${item.name}`}
                />
              ) : item.note ? (
                <AppText style={styles.noteReadOnly}>{item.note}</AppText>
              ) : null}
            </View>
          ))}
        </View>
      )}

      {canEdit ? (
        <View style={styles.actions}>
          <AppButton
            title="+ Thêm sản phẩm"
            variant="outline"
            disabled={atLimit || saveMutation.isPending}
            onPress={() => setPickerOpen(true)}
          />
          <AppButton
            title={saveMutation.isPending ? 'Đang lưu...' : 'Lưu sản phẩm'}
            loading={saveMutation.isPending}
            disabled={!dirty || saveMutation.isPending}
            onPress={() => void handleSave()}
          />
        </View>
      ) : null}

      <CareProductPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selectedIds={selectedIds}
        atLimit={atLimit}
        onSelect={handleSelectProduct}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    gap: 12,
  },
  center: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: {
    gap: 2,
  },
  heading: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  deadline: {
    fontSize: 12,
    color: colors.muted,
  },
  emptyCard: {
    padding: 24,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  list: {
    gap: 10,
  },
  itemCard: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: 10,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  thumb: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: 42,
    height: 42,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  orderNum: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    flexShrink: 1,
  },
  itemBrand: {
    fontSize: 12,
    color: colors.muted,
  },
  inactiveBadge: {
    alignSelf: 'flex-start',
    marginTop: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  inactiveText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.muted,
  },
  iconActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
  noteReadOnly: {
    fontSize: 13,
    color: colors.muted,
  },
  actions: {
    gap: 10,
    marginTop: 4,
  },
});
