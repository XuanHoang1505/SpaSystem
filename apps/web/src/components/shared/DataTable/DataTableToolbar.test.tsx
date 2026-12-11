import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { DataTableDateRangeFilter } from './DataTableDateRangeFilter';
import { DataTableToolbar } from './DataTableToolbar';

describe('DataTableToolbar', () => {
  test('debounces search input and syncs when external search value resets', async () => {
    const onSearchChange = vi.fn();
    const { rerender } = render(
      <DataTableToolbar
        search={{
          value: '',
          onChange: onSearchChange,
          placeholder: 'Tìm dịch vụ...',
          delayMs: 50,
        }}
      />,
    );

    const input = screen.getByPlaceholderText('Tìm dịch vụ...');
    await userEvent.type(input, 'massage');

    await waitFor(() => {
      expect(onSearchChange).toHaveBeenCalledWith('massage');
    });

    rerender(
      <DataTableToolbar
        search={{
          value: 'massage',
          onChange: onSearchChange,
          placeholder: 'Tìm dịch vụ...',
          delayMs: 50,
        }}
      />,
    );
    rerender(
      <DataTableToolbar
        search={{
          value: '',
          onChange: onSearchChange,
          placeholder: 'Tìm dịch vụ...',
          delayMs: 50,
        }}
      />,
    );

    expect(input).toHaveValue('');
  });

  test('renders filters, activeFilterCount reset button, refresh button and actions', async () => {
    const onReset = vi.fn();
    const onRefresh = vi.fn();
    render(
      <DataTableToolbar
        filters={<span data-testid="custom-filter">Trạng thái</span>}
        activeFilterCount={2}
        onReset={onReset}
        onRefresh={onRefresh}
        actions={<button type="button">Tạo mới</button>}
        validationMessage={<p role="alert">Khoảng ngày không hợp lệ</p>}
      />,
    );

    expect(screen.getByTestId('custom-filter')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo mới' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Khoảng ngày không hợp lệ');

    const resetButton = screen.getByRole('button', { name: /Đặt lại/ });
    expect(resetButton).toHaveTextContent('2');
    await userEvent.click(resetButton);
    expect(onReset).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Làm mới dữ liệu' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('DataTableDateRangeFilter', () => {
  test('opens popover, applies preset, and clears date range when clearable', async () => {
    const onChange = vi.fn();
    const presets = [
      { id: 'today', label: 'Hôm nay', fromDate: '2026-12-02', toDate: '2026-12-02' },
      { id: 'next7', label: '7 ngày tới', fromDate: '2026-12-02', toDate: '2026-12-08' },
    ];

    const { rerender } = render(
      <DataTableDateRangeFilter
        fromDate=""
        toDate=""
        onChange={onChange}
        presets={presets}
        placeholder="Ngày tạo"
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Chọn khoảng ngày lọc' });
    expect(trigger).toHaveTextContent('Ngày tạo');

    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole('button', { name: '7 ngày tới' }));
    expect(onChange).toHaveBeenLastCalledWith({ fromDate: '2026-12-02', toDate: '2026-12-08' });

    rerender(
      <DataTableDateRangeFilter
        fromDate="2026-12-02"
        toDate="2026-12-08"
        onChange={onChange}
        presets={presets}
        placeholder="Ngày tạo"
      />,
    );
    expect(trigger).toHaveTextContent('7 ngày tới · 02/12–08/12');

    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa ngày' }));
    expect(onChange).toHaveBeenLastCalledWith({ fromDate: '', toDate: '' });
  });
});
