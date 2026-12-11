import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface DataTableCellBoundaryProps {
  /** Khóa đặt lại trạng thái lỗi khi đổi dòng hoặc cột. */
  resetKey: string;
  children?: ReactNode;
  /** Hàm render chạy bên trong ErrorBoundary để bắt cả lỗi throw đồng bộ trong `column.cell(row)`. */
  render?: () => ReactNode;
  fallback?: ReactNode;
}

interface DataTableCellBoundaryState {
  hasError: boolean;
  lastResetKey: string;
}

function RenderSlot({ render }: { render: () => ReactNode }) {
  return <>{render()}</>;
}

/**
 * Cô lập lỗi render của từng ô dữ liệu để một dòng dị dạng không làm trắng cả bảng.
 */
export class DataTableCellBoundary extends Component<
  DataTableCellBoundaryProps,
  DataTableCellBoundaryState
> {
  state: DataTableCellBoundaryState = {
    hasError: false,
    lastResetKey: this.props.resetKey,
  };

  static getDerivedStateFromError(): Partial<DataTableCellBoundaryState> {
    return { hasError: true };
  }

  static getDerivedStateFromProps(
    props: DataTableCellBoundaryProps,
    state: DataTableCellBoundaryState,
  ): Partial<DataTableCellBoundaryState> | null {
    if (props.resetKey !== state.lastResetKey) {
      return { hasError: false, lastResetKey: props.resetKey };
    }
    return null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('[DataTable] Lỗi hiển thị ô dữ liệu:', error, info.componentStack);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <span
            className="text-muted-foreground"
            title="Lỗi hiển thị dữ liệu"
            data-testid="data-table-cell-error"
          >
            —
          </span>
        )
      );
    }
    if (this.props.render) {
      return <RenderSlot render={this.props.render} />;
    }
    return this.props.children;
  }
}
