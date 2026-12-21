import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { ServiceListItem } from '@spa/shared-types';
import { ArrowRight, Clock, Sparkles, Star } from 'lucide-react-native';
import { AppText } from '@components/common/AppText';
import { formatCurrency } from '@/lib/formatting/formatters';
import { colors, radius, spacing } from '@theme/index';
import { containerCardRole } from '@/lib/accessibility/cardRole';

export function ServiceCard({
  service,
  onPress,
  onBookPress,
}: {
  service: ServiceListItem;
  onPress: () => void;
  onBookPress?: () => void;
}) {
  const isDiscontinued = service.status === 'discontinued';
  const hasReviews = service.reviewCount > 0 && service.averageRating !== null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={containerCardRole}
      accessibilityLabel={`Dịch vụ ${service.name}, giá ${formatCurrency(service.price)}, thời lượng ${service.durationMinutes} phút`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {/* Top Row: Thumbnail + Information */}
      <View style={styles.topRow}>
        <View style={styles.imageContainer}>
          {service.imageUrl ? (
            <Image
              source={{ uri: service.imageUrl }}
              style={styles.image}
              resizeMode="cover"
              accessibilityLabel={service.name}
            />
          ) : (
            <View style={styles.imageFallback}>
              <Sparkles size={28} color={colors.primary} />
            </View>
          )}
          {isDiscontinued && (
            <View style={styles.discontinuedBadge}>
              <AppText style={styles.discontinuedText}>Ngừng bán</AppText>
            </View>
          )}
        </View>

        <View style={styles.content}>
          {/* Badge Row: Category + Star Rating */}
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <AppText style={styles.categoryText} numberOfLines={1}>
                {service.category}
              </AppText>
            </View>
            <View style={styles.ratingBadge}>
              <Star
                size={12}
                color="#df8543"
                fill={hasReviews ? '#df8543' : 'none'}
              />
              <AppText style={styles.ratingText}>
                {hasReviews
                  ? `${service.averageRating!.toFixed(1)} (${service.reviewCount})`
                  : 'Chưa đánh giá'}
              </AppText>
            </View>
          </View>

          {/* Service Title */}
          <AppText numberOfLines={1} style={styles.title}>
            {service.name}
          </AppText>

          {/* Duration Row */}
          <View style={styles.durationRow}>
            <Clock size={12} color={colors.muted} />
            <AppText style={styles.durationText}>{service.durationMinutes} phút liệu trình</AppText>
          </View>

          {/* Short Description */}
          <AppText numberOfLines={2} style={styles.shortDescription}>
            {service.shortDescription ||
              'Dịch vụ chăm sóc theo quy trình của spa, do kỹ thuật viên thực hiện.'}
          </AppText>
        </View>
      </View>

      {/* Subtle Divider */}
      <View style={styles.divider} />

      {/* Bottom Row: Price + CTA Button */}
      <View style={styles.bottomRow}>
        <View style={styles.priceColumn}>
          <AppText style={styles.priceLabel}>GIÁ LIỆU TRÌNH</AppText>
          <AppText style={styles.priceValue}>{formatCurrency(service.price)}</AppText>
        </View>

        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            if (isDiscontinued) return;
            if (onBookPress) {
              onBookPress();
            } else {
              onPress();
            }
          }}
          disabled={isDiscontinued}
          accessibilityRole="button"
          accessibilityLabel={
            isDiscontinued ? `${service.name} tạm ngưng` : `Đặt ngay ${service.name}`
          }
          hitSlop={6}
          style={[styles.actionButton, isDiscontinued && styles.actionButtonDisabled]}
        >
          <AppText
            style={[styles.actionButtonText, isDiscontinued && styles.actionButtonTextDisabled]}
          >
            {isDiscontinued ? 'Tạm ngưng' : 'Đặt ngay'}
          </AppText>
          {!isDiscontinued && <ArrowRight size={14} color={colors.onPrimary} />}
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: '#eee7e1',
    padding: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  imageContainer: {
    width: 88,
    height: 88,
    borderRadius: radius.small,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#f5ede6',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    width: '100%',
    height: '100%',
    backgroundColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discontinuedBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    backgroundColor: 'rgba(52, 46, 48, 0.85)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discontinuedText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    gap: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 1,
  },
  categoryBadge: {
    backgroundColor: '#e6ede8',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 9999,
    maxWidth: '65%',
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2e593f',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6c625c',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.2,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  durationText: {
    fontSize: 12,
    color: colors.muted,
  },
  shortDescription: {
    fontSize: 12,
    lineHeight: 16,
    color: '#7a7067',
  },
  divider: {
    height: 1,
    backgroundColor: '#f0e9e2',
    marginVertical: spacing.sm,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceColumn: {
    gap: 1,
  },
  priceLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9e948a',
    letterSpacing: 0.5,
  },
  priceValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 9999,
    minHeight: 40,
  },
  actionButtonDisabled: {
    backgroundColor: '#e5dadb',
  },
  actionButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.onPrimary,
  },
  actionButtonTextDisabled: {
    color: colors.muted,
  },
});
