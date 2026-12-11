import { Image, StyleSheet, View } from 'react-native';
import { FlaskConical } from 'lucide-react-native';
import type { AppointmentProductSummaryDto } from '@spa/shared-types';
import { AppText } from '@components/common/AppText';
import { colors } from '@/theme/colors';

interface Props {
  products?: readonly AppointmentProductSummaryDto[] | null;
  title?: string;
}

/**
 * Internal-only read-only list of care products used in a visit (Q-94).
 * Returns null when empty so it never takes extra space.
 */
export function ProductsUsedSection({ products, title = 'Sản phẩm đã dùng' }: Props) {
  if (!products || products.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <FlaskConical size={14} color={colors.primary} />
        <AppText style={styles.title}>
          {title} ({products.length})
        </AppText>
      </View>

      <View style={styles.list}>
        {products.map((item) => (
          <View key={item.careProductId} style={styles.row}>
            <View style={styles.thumb}>
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.thumbImg} resizeMode="cover" />
              ) : (
                <FlaskConical size={16} color={colors.muted} />
              )}
            </View>
            <View style={styles.info}>
              <AppText style={styles.name}>{item.name}</AppText>
              {item.brand ? <AppText style={styles.brand}>{item.brand}</AppText> : null}
              {item.note ? <AppText style={styles.note}>{item.note}</AppText> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  list: {
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 8,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumb: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  thumbImg: {
    width: 36,
    height: 36,
  },
  info: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  brand: {
    fontSize: 11,
    color: colors.muted,
  },
  note: {
    fontSize: 12,
    color: colors.muted,
  },
});
