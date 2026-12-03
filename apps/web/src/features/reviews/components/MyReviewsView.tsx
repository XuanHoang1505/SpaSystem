import { useState } from 'react';
import { ClockIcon, MessageSquareCheckIcon, SparklesIcon, StarIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { MyReview, ReviewableProduct } from '@spa/shared-types';
import { AccountPage } from '@/components/layout/AccountLayout/AccountPage';
import { EmptyState } from '@/components/shared/EmptyState/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState/ErrorState';
import { SimplePager } from '@/components/shared/SimplePager/SimplePager';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useMyReviewMutations } from '../hooks/useMyReviewMutations';
import { useMyReviews } from '../hooks/useMyReviews';
import { useReviewableProducts } from '../hooks/useReviewableProducts';
import { MyReviewCard } from './MyReviewCard';
import { ReviewableProductCard } from './ReviewableProductCard';
import { ReviewFormDialog, type ReviewDialogProduct } from './ReviewFormDialog';
import { ReviewImageDialog } from './ReviewImageDialog';

type ReviewsTab = 'pending' | 'reviewed';

const parseTab = (value: string | null): ReviewsTab =>
  value === 'reviewed' ? 'reviewed' : 'pending';
const parsePage = (value: string | null) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

export function MyReviewsView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = parseTab(searchParams.get('tab'));
  const reviewedPage = parsePage(searchParams.get('page'));

  // Dialog & preview states
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogProduct, setDialogProduct] = useState<ReviewDialogProduct | null>(null);
  const [editingReview, setEditingReview] = useState<MyReview | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const updateUrl = (next: { tab: ReviewsTab; page?: number }) => {
    const params = new URLSearchParams();
    if (next.tab === 'reviewed') {
      params.set('tab', 'reviewed');
      if (next.page && next.page > 1) params.set('page', String(next.page));
    }
    setSearchParams(params);
  };

  // Data queries
  const {
    data: pendingProducts = [],
    isLoading: isLoadingPending,
    isFetching: isFetchingPending,
    isError: isPendingError,
    refetch: refetchPending,
  } = useReviewableProducts();

  const {
    data: myReviewsPage,
    isLoading: isLoadingReviews,
    isFetching: isFetchingReviews,
    isError: isReviewsError,
    refetch: refetchReviews,
  } = useMyReviews({ pageNumber: reviewedPage, pageSize: 10 });

  const { createReview, updateReview } = useMyReviewMutations();
  const isSubmitting = createReview.isPending || updateReview.isPending;

  // Handlers
  const handleStartReview = (product: ReviewableProduct) => {
    setEditingReview(null);
    setDialogProduct({
      id: product.productId,
      name: product.name,
      type: product.productType,
      thumbnail: product.imageUrl,
    });
    setIsDialogOpen(true);
  };

  const handleEditReview = (review: MyReview) => {
    setEditingReview(review);
    setDialogProduct({
      id: review.productId,
      name: review.productName,
      type: review.productType,
      thumbnail: review.productImageUrl,
    });
    setIsDialogOpen(true);
  };

  const handleSubmitReview = async (values: {
    rating: number;
    comment?: string;
    imageFile: File | null;
    removeExistingImage: boolean;
  }) => {
    if (!dialogProduct) return;

    try {
      if (editingReview) {
        await updateReview.mutateAsync({
          id: editingReview.id,
          request: {
            rating: values.rating,
            comment: values.comment,
          },
          imageFile: values.imageFile,
          removeImage: values.removeExistingImage,
        });
        toast.success('Đã cập nhật đánh giá thành công');
      } else {
        const isPackage = dialogProduct.type === 'package';
        await createReview.mutateAsync({
          request: {
            spaServiceId: isPackage ? undefined : dialogProduct.id,
            servicePackageId: isPackage ? dialogProduct.id : undefined,
            rating: values.rating,
            comment: values.comment,
          },
          imageFile: values.imageFile,
        });
        toast.success('Cảm ơn bạn đã gửi đánh giá!');
        updateUrl({ tab: 'reviewed', page: 1 });
      }
      setIsDialogOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi lưu đánh giá';
      toast.error(msg);
    }
  };

  const pendingEligibleCount = pendingProducts.filter((p) => p.eligible).length;
  const totalReviewed = myReviewsPage?.totalCount ?? 0;
  const totalPages = myReviewsPage?.totalPages ?? 1;

  return (
    <AccountPage
      breadcrumbs={[
        { label: 'Trang chủ', to: '/' },
        { label: 'Tài khoản', to: '/account' },
        { label: 'Đánh giá của tôi' },
      ]}
      title="Đánh giá của tôi"
      toolbar={
        <div role="group" aria-label="Nhóm đánh giá" className="flex gap-6 border-b">
          <button
            type="button"
            aria-pressed={activeTab === 'pending'}
            onClick={() => updateUrl({ tab: 'pending' })}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
              activeTab === 'pending'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <ClockIcon className="size-4" aria-hidden="true" />
            <span>Chờ đánh giá</span>
            {pendingEligibleCount > 0 && (
              <Badge variant="secondary" className="h-5 px-1.5 py-0 text-xs">
                {pendingEligibleCount}
              </Badge>
            )}
          </button>

          <button
            type="button"
            aria-pressed={activeTab === 'reviewed'}
            onClick={() => updateUrl({ tab: 'reviewed', page: 1 })}
            className={cn(
              '-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
              activeTab === 'reviewed'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <MessageSquareCheckIcon className="size-4" aria-hidden="true" />
            <span>Đã đánh giá</span>
            {totalReviewed > 0 && (
              <Badge variant="secondary" className="h-5 px-1.5 py-0 text-xs">
                {totalReviewed}
              </Badge>
            )}
          </button>
        </div>
      }
    >
      {activeTab === 'pending' ? (
        isLoadingPending ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="space-y-3 rounded-2xl border p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-16 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-5 w-48" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : isPendingError ? (
          <ErrorState
            title="Không thể tải danh sách dịch vụ chờ đánh giá"
            message="Vui lòng kiểm tra kết nối mạng và thử lại."
            onRetry={() => void refetchPending()}
            retrying={isFetchingPending}
          />
        ) : pendingProducts.length === 0 ? (
          <EmptyState
            icon={SparklesIcon}
            title="Không có dịch vụ chờ đánh giá"
            description="Sau khi hoàn thành buổi dịch vụ hoặc liệu trình, bạn có thể quay lại đây để chia sẻ trải nghiệm."
          />
        ) : (
          <div className="space-y-3">
            {pendingProducts.map((product) => (
              <ReviewableProductCard
                key={`${product.productType}-${product.productId}`}
                product={product}
                onReviewClick={handleStartReview}
              />
            ))}
          </div>
        )
      ) : isLoadingReviews ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="space-y-3 rounded-2xl border p-5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-16" />
              </div>
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      ) : isReviewsError ? (
        <ErrorState
          title="Không thể tải danh sách đánh giá"
          message="Vui lòng kiểm tra kết nối mạng và thử lại."
          onRetry={() => void refetchReviews()}
          retrying={isFetchingReviews}
        />
      ) : !myReviewsPage?.items || myReviewsPage.items.length === 0 ? (
        <EmptyState
          icon={StarIcon}
          title="Bạn chưa có đánh giá nào"
          description="Hãy chia sẻ cảm nhận về các dịch vụ đã trải nghiệm ở tab 'Chờ đánh giá'."
        />
      ) : (
        <div className="space-y-4">
          {myReviewsPage.items.map((review) => (
            <MyReviewCard
              key={review.id}
              review={review}
              onEdit={handleEditReview}
              onImageClick={(url) => setPreviewImageUrl(url)}
            />
          ))}
          <SimplePager
            pageNumber={reviewedPage}
            totalPages={totalPages}
            onPageChange={(page) => updateUrl({ tab: 'reviewed', page })}
          />
        </div>
      )}

      {/* Review Dialog (Create or Edit) */}
      <ReviewFormDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        product={dialogProduct}
        existingReview={editingReview}
        isSubmitting={isSubmitting}
        onSubmit={handleSubmitReview}
      />

      {/* Full image preview dialog */}
      <ReviewImageDialog imageUrl={previewImageUrl} onClose={() => setPreviewImageUrl(null)} />
    </AccountPage>
  );
}
