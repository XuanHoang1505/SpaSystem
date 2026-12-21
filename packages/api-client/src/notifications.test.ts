import { describe, expect, it, vi } from 'vitest';
import { ApiClient, MyNotificationsApi } from './index';

describe('MyNotificationsApi push token endpoints', () => {
  it('registers and unregisters a mobile push token', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    const client = new ApiClient('http://localhost:5000', { fetch: fetcher });
    const api = new MyNotificationsApi(client);

    await api.registerPushToken({
      token: 'ExponentPushToken[abc123]',
      platform: 'android',
      deviceName: 'Pixel 8',
    });

    expect(String(fetcher.mock.calls[0]?.[0])).toBe('http://localhost:5000/api/v1/me/push-tokens');
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('PUT');
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({
      token: 'ExponentPushToken[abc123]',
      platform: 'android',
      deviceName: 'Pixel 8',
    });

    await api.unregisterPushToken({ token: 'ExponentPushToken[abc123]' });

    expect(String(fetcher.mock.calls[1]?.[0])).toBe(
      'http://localhost:5000/api/v1/me/push-tokens/unregister',
    );
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
      token: 'ExponentPushToken[abc123]',
    });
  });
});
