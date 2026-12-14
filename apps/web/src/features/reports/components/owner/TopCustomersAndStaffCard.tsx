import { useMemo } from 'react';
import { CrownIcon, UserCheckIcon, UsersIcon } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRevenueLeaders } from '../../hooks/useRevenueLeaders';
import { formatCurrency, formatNumber } from '@/lib/formatting/formatters';

export interface TopCustomersAndStaffCardProps {
  readonly fromDate: string;
  readonly toDate: string;
}

export function TopCustomersAndStaffCard({ fromDate, toDate }: TopCustomersAndStaffCardProps) {
  const leadersQuery = useRevenueLeaders({ fromDate, toDate, top: 5 });

  const topCustomers = useMemo(
    () =>
      (leadersQuery.data?.topCustomers ?? []).map((customer) => ({
        id: customer.customerId,
        name: customer.fullName || 'Khách hàng',
        phone: customer.phoneNumber,
        totalSpent: customer.revenue,
        orderCount: customer.orderCount,
      })),
    [leadersQuery.data?.topCustomers],
  );

  const topStaff = useMemo(
    () =>
      (leadersQuery.data?.topStaff ?? []).map((staff) => ({
        id: staff.staffMemberId,
        name: staff.fullName || 'Kỹ thuật viên',
        completedCount: staff.completedCount,
        totalCount: staff.appointmentCount,
      })),
    [leadersQuery.data?.topStaff],
  );

  const maxCustomerSpent = Math.max(topCustomers[0]?.totalSpent ?? 0, 1);
  const maxStaffAppts = Math.max(topStaff[0]?.completedCount ?? 0, 1);

  const isLoading = leadersQuery.isLoading;

  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const p1 = parts[parts.length - 2] ?? '';
      const p2 = parts[parts.length - 1] ?? '';
      const c1 = p1.charAt(0);
      const c2 = p2.charAt(0);
      return `${c1}${c2}`.toUpperCase() || 'KH';
    }
    return (name.slice(0, 2) || 'KH').toUpperCase();
  };

  return (
    <Card className="overflow-hidden rounded-xl border border-border/70 bg-card p-0 shadow-xs">
      <CardHeader className="border-b border-border/40 bg-muted/15 px-4 py-4 pb-3 sm:px-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary shadow-2xs">
              <UsersIcon className="size-5" />
            </div>
            <div>
              <CardTitle className="font-heading text-base font-semibold tracking-tight text-foreground">
                Khách hàng VIP & Năng suất Kỹ thuật viên
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Xếp hạng khách hàng theo doanh thu và kỹ thuật viên theo số lượt phục vụ
              </p>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-5 sm:px-5">
        <Tabs defaultValue="customers" className="space-y-4">
          <TabsList className="grid h-auto w-full grid-cols-2 rounded-lg bg-muted/70 p-1 sm:inline-flex sm:w-fit">
            <TabsTrigger
              value="customers"
              className="min-w-0 gap-1.5 px-2.5 text-xs font-medium sm:flex-none sm:px-3"
            >
              <CrownIcon className="size-3.5 shrink-0 text-amber-500" />
              <span className="truncate">Top khách hàng</span>
            </TabsTrigger>
            <TabsTrigger
              value="staff"
              className="min-w-0 gap-1.5 px-2.5 text-xs font-medium sm:flex-none sm:px-3"
            >
              <UserCheckIcon className="size-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">Kỹ thuật viên</span>
            </TabsTrigger>
          </TabsList>

          {/* Top Customers Tab */}
          <TabsContent value="customers" className="space-y-3 pt-1">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-10 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
            ) : topCustomers.length === 0 ? (
              <div className="flex h-44 items-center justify-center text-sm text-muted-foreground">
                Chưa có đơn hàng thanh toán thành công trong kỳ này
              </div>
            ) : (
              <div className="space-y-3">
                {topCustomers.map((c, index) => {
                  const rank = index + 1;
                  const percent = Math.min((c.totalSpent / maxCustomerSpent) * 100, 100);

                  return (
                    <div
                      key={c.id}
                      className="group flex flex-col gap-1.5 rounded-xl border border-border/50 bg-muted/10 p-3 transition-colors hover:border-border hover:bg-muted/20"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                          <div
                            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                              rank === 1
                                ? 'bg-amber-500/20 text-amber-800 ring-1 ring-amber-500/40 dark:text-amber-300'
                                : rank === 2
                                  ? 'bg-slate-300/40 text-slate-800 ring-1 ring-slate-400/40 dark:text-slate-200'
                                  : rank === 3
                                    ? 'bg-amber-800/15 text-amber-900 ring-1 ring-amber-800/30 dark:text-amber-400'
                                    : 'bg-muted text-muted-foreground'
                            }`}
                          >
                            #{rank}
                          </div>

                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary sm:size-9">
                            {getInitials(c.name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className="truncate text-sm font-semibold text-foreground">
                                {c.name}
                              </span>
                              {rank === 1 && (
                                <span className="py-0.2 inline-flex shrink-0 items-center rounded-full bg-amber-500/15 px-2 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                  VIP 1
                                </span>
                              )}
                            </div>
                            <div className="hidden text-2xs text-muted-foreground sm:block">
                              {c.phone ? `${c.phone} • ` : ''}
                              <span className="font-medium text-foreground">
                                {c.orderCount} đơn
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 sm:block sm:shrink-0 sm:text-right">
                          <div className="min-w-0 truncate text-xs text-muted-foreground sm:hidden">
                            {c.phone ? `${c.phone} • ` : ''}
                            <span className="font-medium text-foreground">{c.orderCount} đơn</span>
                          </div>
                          <div className="shrink-0 whitespace-nowrap font-heading text-sm font-bold text-foreground">
                            {formatCurrency(c.totalSpent)}
                          </div>
                        </div>
                      </div>

                      {/* Spend Ratio Bar */}
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary/80 transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Top Staff Tab */}
          <TabsContent value="staff" className="space-y-3 pt-1">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-10 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                    <Skeleton className="h-4 w-16" />
                  </div>
                ))}
              </div>
            ) : topStaff.length === 0 ? (
              <div className="flex h-44 items-center justify-center text-sm text-muted-foreground">
                Chưa có lịch hẹn hoàn tất nào của nhân viên trong kỳ này
              </div>
            ) : (
              <div className="space-y-3">
                {topStaff.map((s, index) => {
                  const rank = index + 1;
                  const percent = Math.min((s.completedCount / maxStaffAppts) * 100, 100);

                  return (
                    <div
                      key={s.id}
                      className="group flex flex-col gap-1.5 rounded-xl border border-border/50 bg-muted/10 p-3 transition-colors hover:border-border hover:bg-muted/20"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-xs font-medium text-muted-foreground">
                            {rank}
                          </div>

                          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-xs font-bold text-emerald-700 dark:text-emerald-400 sm:size-9">
                            {getInitials(s.name)}
                          </div>

                          <div className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">
                              {s.name}
                            </span>
                            <div className="text-2xs text-muted-foreground">Kỹ thuật viên</div>
                          </div>
                        </div>

                        <div className="flex justify-end sm:shrink-0 sm:text-right">
                          <span className="inline-flex shrink-0 whitespace-nowrap items-center rounded-full bg-emerald-600/15 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                            {formatNumber(s.completedCount)} lượt phục vụ
                          </span>
                        </div>
                      </div>

                      {/* Productivity Bar */}
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
