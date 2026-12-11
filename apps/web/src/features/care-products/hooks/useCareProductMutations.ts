import { useMutation, useQueryClient } from '@tanstack/react-query';
import { careProductsQueryKeys } from '@spa/api-client';
import type { CreateCareProductRequest, UpdateCareProductRequest } from '@spa/shared-types';
import {
  callCareProducts,
  callCareProductsBlob,
  callCareProductsVoid,
} from '@/lib/api/careProducts';

export function useCreateCareProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCareProductRequest) => callCareProducts((api) => api.create(body)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
    },
  });
}

export function useUpdateCareProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCareProductRequest }) =>
      callCareProducts((api) => api.update(id, body)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
    },
  });
}

export function useDeleteCareProduct() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => callCareProductsVoid((api) => api.delete(id)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
    },
  });
}

export function useUploadCareProductImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      callCareProducts((api) => api.uploadImage(id, file)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
    },
  });
}

export function useDeleteCareProductImage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => callCareProductsVoid((api) => api.deleteImage(id)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
    },
  });
}

export function useDownloadCareProductTemplate() {
  return useMutation({
    mutationFn: () => callCareProductsBlob((api) => api.downloadImportTemplate()),
  });
}

export function useImportCareProductsExcel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => callCareProducts((api) => api.importExcel(file)),
    onSuccess: (result) => {
      if (result.createdCount > 0) {
        void queryClient.invalidateQueries({ queryKey: careProductsQueryKeys.all });
      }
    },
  });
}
