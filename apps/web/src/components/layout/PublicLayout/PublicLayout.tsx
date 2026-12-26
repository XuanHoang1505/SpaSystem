import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useSettleLogout } from '@/features/auth/hooks/useSettleLogout';
import { useThemeScope } from '@/stores/themeScopeStore';
import { AiChatWidget } from '@/features/ai-assistant';
import { Header } from '../Header/Header';
import { Footer } from '../Footer/Footer';
import { SkipLink } from '../SkipLink/SkipLink';

const fullWidthPaths = new Set(['/', '/about', '/contact']);

export function PublicLayout() {
  useThemeScope('light-only');
  useSettleLogout();
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  const previousPath = useRef<string | null>(null);

  // Reset before the browser can anchor the new page to the shared footer.
  useLayoutEffect(() => {
    const changedPage = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (changedPage && navigationType !== 'POP' && !hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, navigationType]);

  // The brand pages (home, about, contact) run edge to edge (full-width bands and photos) and set their own content
  // width per section.
  const fullWidth = fullWidthPaths.has(pathname);
  return (
    <div className="flex min-h-svh flex-col">
      <SkipLink />
      <Header />
      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          'w-full flex-1 outline-none',
          !fullWidth && 'mx-auto max-w-7xl px-4 pt-8 pb-20 sm:px-6 sm:pb-8 lg:px-8',
        )}
      >
        <Outlet />
      </main>
      <Footer />
      <AiChatWidget />
    </div>
  );
}
