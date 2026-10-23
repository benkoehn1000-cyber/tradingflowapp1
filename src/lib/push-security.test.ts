import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint } from './push-security';

describe('push destination protection', () => {
  it('allows real browser push services', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/token')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/token')).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/token')).toBe(true);
  });
  it('blocks internal and attacker-controlled destinations', () => {
    for (const url of ['http://127.0.0.1', 'https://localhost', 'https://169.254.169.254', 'https://evil.test', 'https://fcm.googleapis.com.evil.test', 'https://evil.test@fcm.googleapis.com/token', 'https://fcm.googleapis.com:8443/token']) {
      expect(isAllowedPushEndpoint(url)).toBe(false);
    }
  });
});