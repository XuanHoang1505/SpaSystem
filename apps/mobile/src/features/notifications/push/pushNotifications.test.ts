import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { getMyNotificationsApi } from '@/lib/api/notifications';
import { getMobileNotificationTargetRoute } from '../types';
import {
  extractPushNavigationPayload,
  registerDevicePushToken,
  unregisterDevicePushToken,
} from './pushNotifications';
import {
  clearStoredPushToken,
  readStoredPushToken,
  saveStoredPushToken,
} from './pushTokenStorage';

jest.mock('expo-device', () => ({
  isDevice: true,
  modelName: 'Pixel 8',
  deviceName: 'Pixel 8',
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: { extra: { eas: { projectId: 'eas-project-123' } } },
    easConfig: { projectId: 'eas-project-123' },
  },
}));

jest.mock('expo-notifications', () => ({
  AndroidImportance: { MAX: 5 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(),
}));

jest.mock('@/lib/api/notifications', () => ({
  getMyNotificationsApi: jest.fn(),
}));

jest.mock('./pushTokenStorage', () => ({
  readStoredPushToken: jest.fn(),
  saveStoredPushToken: jest.fn().mockResolvedValue(undefined),
  clearStoredPushToken: jest.fn().mockResolvedValue(undefined),
}));

describe('mobile push notifications', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    jest.clearAllMocks();
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    (Device as { isDevice: boolean }).isDevice = true;
    (Constants as { expoConfig: unknown }).expoConfig = {
      extra: { eas: { projectId: 'eas-project-123' } },
    };
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
  });

  it('requests permission, creates Android channel, registers Expo token and persists it', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'undetermined' });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'granted' });
    (Notifications.getExpoPushTokenAsync as jest.Mock).mockResolvedValue({
      data: 'ExponentPushToken[mobile-abc]',
    });
    const registerPushToken = jest.fn().mockResolvedValue(undefined);
    (getMyNotificationsApi as jest.Mock).mockReturnValue({ api: { registerPushToken } });

    const token = await registerDevicePushToken();

    expect(token).toBe('ExponentPushToken[mobile-abc]');
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'default',
      expect.objectContaining({ importance: 5 }),
    );
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({
      projectId: 'eas-project-123',
    });
    expect(registerPushToken).toHaveBeenCalledWith({
      token: 'ExponentPushToken[mobile-abc]',
      platform: 'android',
      deviceName: 'Pixel 8',
    });
    expect(saveStoredPushToken).toHaveBeenCalledWith('ExponentPushToken[mobile-abc]');
  });

  it('skips registration quietly when permission is denied', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ status: 'denied' });
    const registerPushToken = jest.fn();
    (getMyNotificationsApi as jest.Mock).mockReturnValue({ api: { registerPushToken } });

    const token = await registerDevicePushToken();

    expect(token).toBeNull();
    expect(registerPushToken).not.toHaveBeenCalled();
    expect(saveStoredPushToken).not.toHaveBeenCalled();
  });

  it('unregisters stored token and clears local storage on sign-out', async () => {
    (readStoredPushToken as jest.Mock).mockResolvedValue('ExponentPushToken[mobile-abc]');
    const unregisterPushToken = jest.fn().mockResolvedValue(undefined);
    (getMyNotificationsApi as jest.Mock).mockReturnValue({ api: { unregisterPushToken } });

    await unregisterDevicePushToken();

    expect(unregisterPushToken).toHaveBeenCalledWith({
      token: 'ExponentPushToken[mobile-abc]',
    });
    expect(clearStoredPushToken).toHaveBeenCalled();
  });

  it('extracts navigation payload and maps routes for customer, staff and owner', () => {
    const payload = extractPushNavigationPayload({
      notificationId: 'notif-1',
      referenceType: 'appointment',
      referenceId: 'appt-42',
    });

    expect(payload).toEqual({
      notificationId: 'notif-1',
      referenceType: 'appointment',
      referenceId: 'appt-42',
    });
    expect(getMobileNotificationTargetRoute(payload, 'customer')).toBe('/booking/appt-42');
    expect(getMobileNotificationTargetRoute(payload, 'staff')).toBe('/(staff)/bookings/appt-42');
    expect(getMobileNotificationTargetRoute(payload, 'owner')).toBe('/(owner)/bookings');
  });
});
