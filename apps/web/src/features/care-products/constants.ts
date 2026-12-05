import type { CareProductCategory } from '@spa/shared-types';

export const careProductCategoryLabels: Record<CareProductCategory, string> = {
  cleanser: 'Làm sạch',
  toner: 'Cân bằng',
  exfoliant: 'Tẩy tế bào chết',
  serum: 'Tinh chất',
  mask: 'Mặt nạ',
  moisturizer: 'Dưỡng ẩm',
  sunscreen: 'Chống nắng',
  massage_oil: 'Dầu massage',
  hair_care: 'Chăm sóc tóc',
  body_care: 'Chăm sóc cơ thể',
  other: 'Khác',
};

export const careProductCategories: readonly CareProductCategory[] = [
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

export const careProductCategoryOptions = careProductCategories.map((value) => ({
  value,
  label: careProductCategoryLabels[value],
}));

export const careProductStatusOptions = [
  { value: 'active', label: 'Đang dùng' },
  { value: 'inactive', label: 'Ngừng dùng' },
] as const;

export const careProductPolicies = {
  maxImageSizeBytes: 5 * 1024 * 1024,
  allowedImageMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  maxImportFileSizeBytes: 5 * 1024 * 1024,
  maxPerAppointment: 15,
} as const;
