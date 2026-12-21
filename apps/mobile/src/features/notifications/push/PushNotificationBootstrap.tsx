import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { getMyNotificationsApi, notificationQueryKeys } from '@/lib/api/notifications';
import { useAuthStore } from '@/stores/authStore';
import { getMobileNotificationTargetRoute } from '../types';
import {
  configureForegroundNotificationHandler,
  extractPushNavigationPayload,
  registerDevicePushToken,
} from './pushNotifications';

/**
 * Mounts once in AppProviders: registers the device push token after authentication, refreshes in-app notification
 * queries on foreground delivery, and deep-links (including cold start) when the user taps a push notification.
 */
export function PushNotificationBootstrap() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const status = useAuthStore((s) => s.status);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userRole = useAuthStore((s) => s.user?.role ?? null);
  const handledResponseIds = useRef<Set<string>>(new Set());
  const pendingResponseRef = useRef<Notifications.NotificationResponse | null>(null);

  useEffect(() => {
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    if (isTest || Platform.OS === 'web') return;
    configureForegroundNotificationHandler();
  }, []);

  // Register device push token whenever a user becomes authenticated.
  useEffect(() => {
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    if (isTest || Platform.OS === 'web') return;
    if (status !== 'authenticated' || !userId) return;

    void registerDevicePushToken();
  }, [status, userId]);

  // Listen to foreground deliveries and notification taps.
  useEffect(() => {
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    if (isTest || Platform.OS === 'web') return;

    const handleResponse = (response: Notifications.NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (handledResponseIds.current.has(responseId)) return;

      const authState = useAuthStore.getState();
      if (authState.status !== 'authenticated' || !authState.user) {
        pendingResponseRef.current = response;
        return;
      }

      handledResponseIds.current.add(responseId);
      const data = response.notification.request.content.data as Record<string, unknown> | undefined;
      const payload = extractPushNavigationPayload(data);

      if (payload.notificationId) {
        const { api } = getMyNotificationsApi();
        if (api) {
          void api
            .markRead(payload.notificationId)
            .then(() => queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all }))
            .catch(() => {
              // Best-effort read mark; target screen opens regardless.
            });
        }
      }

      const targetRoute =
        getMobileNotificationTargetRoute(
          {
            referenceType: payload.referenceType ?? null,
            referenceId: payload.referenceId ?? null,
          },
          authState.user.role,
        ) ?? '/notifications';

      router.push(targetRoute as Href);
    };

    const receivedSub = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all });
    });

    const responseSub = Notifications.addNotificationResponseReceivedListener(handleResponse);

    // Handle cold-start launch triggered by tapping a push notification while the app was killed.
    void Notifications.getLastNotificationResponseAsync().then((lastResponse) => {
      if (lastResponse) handleResponse(lastResponse);
    });

    return () => {
      receivedSub.remove();
      responseSub.remove();
    };
  }, [queryClient, router]);

  // Flush any cold-start notification tap that arrived before session restore finished.
  useEffect(() => {
    const isTest = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test';
    if (isTest || Platform.OS === 'web') return;
    if (status !== 'authenticated' || !userRole || !pendingResponseRef.current) return;

    const response = pendingResponseRef.current;
    pendingResponseRef.current = null;

    const responseId = response.notification.request.identifier;
    if (handledResponseIds.current.has(responseId)) return;
    handledResponseIds.current.add(responseId);

    const data = response.notification.request.content.data as Record<string, unknown> | undefined;
    const payload = extractPushNavigationPayload(data);

    if (payload.notificationId) {
      const { api } = getMyNotificationsApi();
      if (api) {
        void api
          .markRead(payload.notificationId)
          .then(() => queryClient.invalidateQueries({ queryKey: notificationQueryKeys.all }))
          .catch(() => {});
      }
    }

    const targetRoute =
      getMobileNotificationTargetRoute(
        {
          referenceType: payload.referenceType ?? null,
          referenceId: payload.referenceId ?? null,
        },
        userRole,
      ) ?? '/notifications';

    router.push(targetRoute as Href);
  }, [status, userRole, queryClient, router]);

  return null;
}
