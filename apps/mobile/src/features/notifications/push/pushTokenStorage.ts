import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const PUSH_TOKEN_KEY = 'spa.expo_push_token';

export const readStoredPushToken = async (): Promise<string | null> => {
  if (Platform.OS === 'web') return null;
  try {
    return await SecureStore.getItemAsync(PUSH_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const saveStoredPushToken = async (token: string): Promise<void> => {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
  } catch {
    // Best-effort local persistence; server still holds the active token.
  }
};

export const clearStoredPushToken = async (): Promise<void> => {
  if (Platform.OS === 'web') return;
  try {
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  } catch {
    // Ignore storage cleanup failures.
  }
};
