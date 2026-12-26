import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { PublicLayout } from './PublicLayout';

vi.mock('../Header/Header', () => ({ Header: () => null }));
vi.mock('../Footer/Footer', () => ({ Footer: () => <footer /> }));
vi.mock('@/features/ai-assistant', () => ({ AiChatWidget: () => null }));

afterEach(() => vi.restoreAllMocks());

test.each(['/services', '/packages'])('resets scroll only on new pages in %s', async (path) => {
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const router = createMemoryRouter([{ path: '*', element: <PublicLayout /> }]);
  render(<RouterProvider router={router} />);
  expect(scroll).not.toHaveBeenCalled();

  await act(() => router.navigate(path));
  expect(scroll).toHaveBeenCalledWith(0, 0);
  scroll.mockClear();
  await act(() => router.navigate('?search=spa', { replace: true }));
  expect(scroll).not.toHaveBeenCalled();

  await act(() => router.navigate(`${path}/123`));
  expect(scroll).toHaveBeenCalledWith(0, 0);
  scroll.mockClear();
  await act(() => router.navigate(-1));
  await act(() => router.navigate(`${path}/123#danh-gia`));
  expect(scroll).not.toHaveBeenCalled();
});
