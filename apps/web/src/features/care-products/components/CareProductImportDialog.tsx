import { useEffect, useRef, useState } from 'react';
import { DownloadIcon, FileSpreadsheetIcon, UploadCloudIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiClientError, careProductErrorCodes, errorCodeOf } from '@spa/api-client';
import type { CareProductImportResultDto } from '@spa/shared-types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { careProductPolicies } from '../constants';
import {
  useDownloadCareProductTemplate,
  useImportCareProductsExcel,
} from '../hooks/useCareProductMutations';

export interface CareProductImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CareProductImportDialog({ open, onOpenChange }: CareProductImportDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<CareProductImportResultDto | null>(null);

  const downloadMutation = useDownloadCareProductTemplate();
  const importMutation = useImportCareProductsExcel();
  const isPending = downloadMutation.isPending || importMutation.isPending;

  useEffect(() => {
    if (!open) {
      setFile(null);
      setDragging(false);
      setErrorMessage(null);
      setResult(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }, [open]);

  const handleDownloadTemplate = async () => {
    setErrorMessage(null);
    try {
      const blob = await downloadMutation.mutateAsync();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'care-products-template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Đã tải file mẫu.');
    } catch (err: unknown) {
      toast.error(err instanceof ApiClientError ? err.message : 'Không tải được file mẫu.');
    }
  };

  const acceptFile = (chosen: File | undefined) => {
    setErrorMessage(null);
    setResult(null);
    if (!chosen) {
      setFile(null);
      return;
    }

    if (!chosen.name.toLowerCase().endsWith('.xlsx')) {
      setErrorMessage('Chỉ hỗ trợ định dạng .xlsx.');
      setFile(null);
      return;
    }

    if (chosen.size > careProductPolicies.maxImportFileSizeBytes) {
      setErrorMessage('File vượt quá 5 MB.');
      setFile(null);
      return;
    }

    setFile(chosen);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    acceptFile(e.target.files?.[0]);
  };

  const handleClearFile = () => {
    setFile(null);
    setErrorMessage(null);
    setResult(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (isPending) return;
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const handleImport = async () => {
    if (!file) {
      setErrorMessage('Vui lòng chọn file .xlsx.');
      return;
    }
    setErrorMessage(null);

    try {
      const data = await importMutation.mutateAsync(file);
      setResult(data);
      if (data.failedCount === 0) {
        toast.success(`Đã nhập ${data.createdCount} sản phẩm.`);
      } else if (data.createdCount > 0) {
        toast.warning(
          `Đã nhập ${data.createdCount}/${data.totalRows} sản phẩm (${data.failedCount} lỗi).`,
        );
      } else {
        toast.error(`Không tạo được sản phẩm nào (${data.failedCount} lỗi).`);
      }
    } catch (err: unknown) {
      const code = errorCodeOf(err);
      if (
        code === careProductErrorCodes.importFileInvalid ||
        code === careProductErrorCodes.importFileTooLarge ||
        code === careProductErrorCodes.importTooManyRows ||
        code === careProductErrorCodes.importEmpty ||
        code === careProductErrorCodes.fileRequired
      ) {
        setErrorMessage(err instanceof ApiClientError ? err.message : 'File Excel không hợp lệ.');
      } else if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Không thể nhập file lúc này.');
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md gap-4">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="text-xl font-semibold">Nhập từ Excel</DialogTitle>
          <DialogDescription className="sr-only">
            Định dạng .xlsx · tối đa 500 dòng, 5 MB.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2">
            <div className="flex items-center gap-2 text-sm text-foreground">
              <FileSpreadsheetIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
              <span className="font-medium">File mẫu (.xlsx)</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-primary hover:text-primary"
              onClick={handleDownloadTemplate}
              disabled={isPending}
            >
              <DownloadIcon className="size-3.5" aria-hidden="true" />
              {downloadMutation.isPending ? 'Đang tải...' : 'Tải mẫu'}
            </Button>
          </div>

          <input
            ref={inputRef}
            id="care-product-import-file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={handleFileChange}
            disabled={isPending}
            aria-label="Chọn file Excel"
            className="sr-only"
          />

          {!file ? (
            <div
              role="button"
              tabIndex={isPending ? -1 : 0}
              onClick={() => !isPending && inputRef.current?.click()}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !isPending) {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (!isPending) setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-7 text-center transition-colors',
                dragging
                  ? 'border-primary bg-primary/5'
                  : 'border-border bg-muted/15 hover:border-primary/60 hover:bg-muted/30',
                isPending && 'pointer-events-none opacity-60',
              )}
            >
              <div className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <UploadCloudIcon className="size-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-foreground">Kéo thả hoặc chọn file .xlsx</p>
              <p className="text-xs text-muted-foreground">Hỗ trợ tối đa 5 MB</p>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border bg-muted/20 px-3.5 py-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <FileSpreadsheetIcon className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{file.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
                onClick={handleClearFile}
                disabled={isPending}
                aria-label="Bỏ chọn file"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          )}

          {errorMessage && (
            <Alert variant="destructive">
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          )}

          {result && (
            <div className="space-y-2.5 rounded-xl border bg-muted/20 p-3 text-sm">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border bg-card px-2 py-1.5">
                  <div className="text-[11px] text-muted-foreground">Tổng</div>
                  <div className="text-base font-semibold tabular-nums">{result.totalRows}</div>
                </div>
                <div className="rounded-lg border bg-card px-2 py-1.5">
                  <div className="text-[11px] text-muted-foreground">Đã tạo</div>
                  <div className="text-base font-semibold text-primary tabular-nums">
                    {result.createdCount}
                  </div>
                </div>
                <div className="rounded-lg border bg-card px-2 py-1.5">
                  <div className="text-[11px] text-muted-foreground">Lỗi</div>
                  <div className="text-base font-semibold text-destructive tabular-nums">
                    {result.failedCount}
                  </div>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border bg-card p-2.5 text-xs">
                  <p className="font-semibold text-foreground">Chi tiết dòng lỗi:</p>
                  <ul className="space-y-1">
                    {result.errors.map((err, index) => (
                      <li
                        key={`${err.rowNumber}-${index}`}
                        className="rounded-md bg-destructive/5 px-2 py-1.5"
                      >
                        <span className="font-semibold text-foreground">Dòng {err.rowNumber}</span>
                        {err.name && <span className="text-muted-foreground"> · {err.name}</span>}
                        <p className="text-destructive">{err.message}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-row justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Đóng
          </Button>
          <Button type="button" onClick={handleImport} disabled={isPending || !file}>
            {importMutation.isPending ? 'Đang nhập...' : 'Nhập sản phẩm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
