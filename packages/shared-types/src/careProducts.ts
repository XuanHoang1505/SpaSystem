import type { PaginationParams } from './index';

/** Care product category (`CareProductCategory` enum, snake_case on the wire, UC-SPA-35). */
export type CareProductCategory =
  | 'cleanser'
  | 'toner'
  | 'exfoliant'
  | 'serum'
  | 'mask'
  | 'moisturizer'
  | 'sunscreen'
  | 'massage_oil'
  | 'hair_care'
  | 'body_care'
  | 'other';

export type CareProductStatusFilter = 'active' | 'inactive';

export interface CareProductDto {
  id: string;
  name: string;
  brand: string | null;
  category: CareProductCategory;
  description: string | null;
  imageUrl: string | null;
  isActive: boolean;
  usageCount: number;
}

export interface CareProductListParams extends PaginationParams {
  category?: CareProductCategory;
  status?: CareProductStatusFilter;
}

export interface CreateCareProductRequest {
  name: string;
  brand?: string | null;
  category: CareProductCategory;
  description?: string | null;
}

export interface UpdateCareProductRequest extends CreateCareProductRequest {
  isActive: boolean;
}

export interface CareProductImportRowErrorDto {
  rowNumber: number;
  name: string | null;
  code: string;
  message: string;
}

export interface CareProductImportResultDto {
  totalRows: number;
  createdCount: number;
  failedCount: number;
  errors: readonly CareProductImportRowErrorDto[];
}
