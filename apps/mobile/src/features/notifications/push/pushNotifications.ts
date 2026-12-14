import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import type { NotificationReferenceType, PushPlatform } from '@spa/shared-types';
import { getMyNotificationsApi } from '@/lib/api/notifications';
import {
  clearStoredPushToken,
  readStoredPushToken,
  saveStoredPushToken,
} from './pushTokenStorage';

export const DEFAULT_ANDROID_CHANNEL_ID = 'default';

const VALID_REFERENCE_TYPES = new Set<NotificationReferenceType>([
  'appointment',
  'order',
  'treatment_plan',
  'review',
  'work_schedule',
]);

export interface PushNavigationPayload {
  notificationId?: string;
  referenceType?: NotificationReferenceType | null;
  referenceId?: string | null;
}

let foregroundHandlerConfigured = false;

/** Show OS banner + sound even while the app is open in the foreground. */
export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === 'web' || foregroundHandlerConfigured) return;
  foregroundHandlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(DEFAULT_ANDROID_CHANNEL_ID, {
    name: 'Thông báo Spa Như Nguyệt',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#3D5A3E',
    sound: 'default',
  });
}

function resolveEasProjectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return (
    extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    undefined
  );
}

/**
 * Requests OS notification permission and obtains an Expo Push Token on physical Android/iOS devices.
 * Returns null quietly on web, simulators, denied permissions, or unconfigured EAS projectId.
 */
export async function obtainExpoPushToken(): Promise<{
  token: string;
  platform: PushPlatform;
  deviceName: string | null;
} | null> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
  if (!Device.isDevice) return null;

  await ensureAndroidNotificationChannel();

  const existing = await Notifications.getPermissionsAsync();
  let finalStatus = existing.status;
  if (finalStatus !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    finalStatus = requested.status;
  }
  if (finalStatus !== 'granted') return null;

  const projectId = resolveEasProjectId();
  if (!projectId) {
    console.warn(
      '[Push] Missing EAS projectId (set extra.eas.projectId in app.json or EXPO_PUBLIC_EAS_PROJECT_ID). Skipping push registration.',
    );
    return null;
  }

  const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
  const token = tokenResult.data?.trim();
  if (!token) return null;

  return {
    token,
    platform: Platform.OS,
    deviceName: Device.modelName ?? Device.deviceName ?? null,
  };
}

/** Registers the current device's push token with the API for the signed-in user. */
export async function registerDevicePushToken(): Promise<string | null> {
  try {
    const deviceToken = await obtainExpoPushToken();
    if (!deviceToken) return null;

    const { api } = getMyNotificationsApi();
    if (!api) return null;

    await api.registerPushToken({
      token: deviceToken.token,
      platform: deviceToken.platform,
      deviceName: deviceToken.deviceName,
    });
    await saveStoredPushToken(deviceToken.token);
    return deviceToken.token;
  } catch (error) {
    console.warn('[Push] Failed to register device push token:', error);
    return null;
  }
}

/** Best-effort unregistration called before logout so the signed-out account stops receiving pushes. */
export async function unregisterDevicePushToken(): Promise<void> {
  const token = await readStoredPushToken();
  if (!token) return;
  try {
    const { api } = getMyNotificationsApi();
    if (api) {
      await api.unregisterPushToken({ token });
    }
  } catch (error) {
    console.warn('[Push] Failed to unregister device push token:', error);
  } finally {
    await clearStoredPushToken();
  }
}

export function extractPushNavigationPayload(
  data: Record<string, unknown> | null | undefined,
): PushNavigationPayload {
  if (!data || typeof data !== 'object') return {};
  const notificationId = typeof data.notificationId === 'string' ? data.notificationId : undefined;
  const rawRefType = typeof data.referenceType === 'string' ? data.referenceType : undefined;
  const referenceType =
    rawRefType && VALID_REFERENCE_TYPES.has(rawRefType as NotificationReferenceType)
      ? (rawRefType as NotificationReferenceType)
      : null;
  const referenceId = typeof data.referenceId === 'string' ? data.referenceId : null;
  return { notificationId, referenceType, referenceId };
}
