import { useState } from 'react';
import { FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Check, FlaskConical, X } from 'lucide-react-native';
import type { CareProductCategory, CareProductDto } from '@spa/shared-types';
import { AppButton } from '@components/common/AppButton';
import { AppInput } from '@components/common/AppInput';
import { AppLoader } from '@components/common/AppLoader';
import { AppText } from '@components/common/AppText';
import { ErrorState } from '@components/common/ErrorState';
import { colors } from '@/theme/colors';
import { useCareProductPicker } from '../hooks/useAppointmentProducts';

const categoryLabels: Record<CareProductCategory, string> = {
  cleanser: 'Làm sạch',
  toner: 'Cân bằng',
  exfoliant: 'Tẩy TBC',
  serum: 'Tinh chất',
  mask: 'Mặt nạ',
  moisturizer: 'Dưỡng ẩm',
  sunscreen: 'Chống nắng',
  massage_oil: 'Dầu massage',
  hair_care: 'Tóc',
  body_care: 'Cơ thể',
  other: 'Khác',
};

const categoryList: readonly CareProductCategory[] = [
  'cleanser',
  'toner',
  'exfoliant',
  'serum',
  'mask',
  'moisturizer',
  'sunscreen',
  'massage_oil',
  'hair_care',
  'body_care',
  'other',
];

interface Props {
  visible: boolean;
  onClose: () => void;
  selectedIds: ReadonlySet<string>;
  atLimit: boolean;
  onSelect: (product: CareProductDto) => void;
}

export function CareProductPickerModal({
  visible,
  onClose,
  selectedIds,
  atLimit,
  onSelect,
}: Props) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CareProductCategory | undefined>(undefined);

  const query = useCareProductPicker(
    {
      search: search.trim() || undefined,
      category,
      pageNumber: 1,
      pageSize: 50,
    },
    visible,
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText style={styles.title}>Chọn sản phẩm chăm sóc</AppText>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Đóng hộp chọn sản phẩm"
            >
              <X size={20} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.filters}>
            <AppInput
              label="Tìm sản phẩm"
              hideLabel
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo tên hoặc thương hiệu..."
              accessibilityLabel="Tìm sản phẩm chăm sóc"
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <Pressable
                onPress={() => setCategory(undefined)}
                style={[styles.chip, !category && styles.chipActive]}
                accessibilityRole="button"
                accessibilityLabel="Tất cả loại sản phẩm"
              >
                <AppText style={[styles.chipText, !category && styles.chipTextActive]}>
                  Tất cả
                </AppText>
              </Pressable>
              {categoryList.map((cat) => {
                const active = category === cat;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(active ? undefined : cat)}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityLabel={`Lọc loại ${categoryLabels[cat]}`}
                  >
                    <AppText style={[styles.chipText, active && styles.chipTextActive]}>
                      {categoryLabels[cat]}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {query.isLoading ? (
            <View style={styles.center}>
              <AppLoader />
            </View>
          ) : query.isError ? (
            <ErrorState
              message="Không tải được danh mục sản phẩm."
              onRetry={() => void query.refetch()}
            />
          ) : (
            <FlatList
              data={query.data?.items ?? []}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <View style={styles.center}>
                  <AppText style={styles.emptyText}>
                    Không có sản phẩm đang dùng nào khớp tìm kiếm.
                  </AppText>
                </View>
              }
              renderItem={({ item }) => {
                const picked = selectedIds.has(item.id);
                return (
                  <Pressable
                    onPress={() => onSelect(item)}
                    disabled={picked || atLimit}
                    style={[styles.row, (picked || atLimit) && styles.rowDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn sản phẩm ${item.name}`}
                  >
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
                    <View style={styles.rowBody}>
                      <AppText style={styles.rowName} numberOfLines={1}>
                        {item.name}
                      </AppText>
                      <AppText style={styles.rowMeta} numberOfLines={1}>
                        {item.brand ? `${item.brand} · ` : ''}
                        {categoryLabels[item.category]}
                      </AppText>
                    </View>
                    {picked ? (
                      <View style={styles.pickedTag}>
                        <Check size={14} color={colors.primary} />
                        <AppText style={styles.pickedText}>Đã chọn</AppText>
                      </View>
                    ) : (
                      <AppText style={styles.addText}>+ Chọn</AppText>
                    )}
                  </Pressable>
                );
              }}
            />
          )}

          <View style={styles.footer}>
            <AppButton title="Xong" variant="outline" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    minHeight: '60%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  closeBtn: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  chips: {
    gap: 8,
    paddingBottom: 6,
  },
  chip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
  },
  chipTextActive: {
    color: colors.primaryPressed,
  },
  list: {
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowDisabled: {
    opacity: 0.6,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: 40,
    height: 40,
  },
  rowBody: {
    flex: 1,
    gap: 2,
  },
  rowName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  rowMeta: {
    fontSize: 12,
    color: colors.muted,
  },
  pickedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pickedText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary,
  },
  addText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  center: {
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
