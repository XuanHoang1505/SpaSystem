import type { PropsWithChildren } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppToastHost } from '@components/common/AppToast';
import { QueryProvider } from './QueryProvider';
import { SessionBootstrap } from './SessionBootstrap';
import { PushNotificationBootstrap } from '@/features/notifications/push/PushNotificationBootstrap';
export function AppProviders({ children }: PropsWithChildren) {
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <SessionBootstrap />
        <PushNotificationBootstrap />
        {children}
        <AppToastHost />
      </QueryProvider>
    </SafeAreaProvider>
  );
}
