import { z } from 'zod';
import { careProductCategories } from './constants';

export const careProductFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên sản phẩm.')
    .max(150, 'Tên sản phẩm không được vượt quá 150 ký tự.'),
  brand: z
    .string()
    .trim()
    .max(100, 'Thương hiệu không được vượt quá 100 ký tự.')
    .optional()
    .or(z.literal('')),
  category: z.enum(
    careProductCategories as [
      (typeof careProductCategories)[number],
      ...(typeof careProductCategories)[number][],
    ],
    {
      message: 'Vui lòng chọn loại sản phẩm.',
    },
  ),
  description: z
    .string()
    .trim()
    .max(1000, 'Mô tả không được vượt quá 1000 ký tự.')
    .optional()
    .or(z.literal('')),
  isActive: z.boolean(),
});

export type CareProductFormValues = z.infer<typeof careProductFormSchema>;
