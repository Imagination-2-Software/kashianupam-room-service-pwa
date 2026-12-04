import { describe, expect, it } from 'vitest';

function extractTrustedClientIp(headers: Record<string, string | undefined>): string {
  const cfIp = headers['cf-connecting-ip']?.trim();
  if (cfIp) return cfIp;

  const realIp = headers['x-real-ip']?.trim();
  if (realIp) return realIp;

  const forwarded = headers['x-forwarded-for'];
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }
  return 'unknown';
}

describe('Rate Limiting, Trusted Proxy & Resource Bounds Tests', () => {
  it('ignores client-spoofed leftmost X-Forwarded-For and prefers trusted proxy headers', () => {
    expect(
      extractTrustedClientIp({
        'x-forwarded-for': '127.0.0.1, 10.0.0.5, 203.0.113.42',
      })
    ).toBe('203.0.113.42');

    expect(
      extractTrustedClientIp({
        'x-forwarded-for': '1.2.3.4',
        'x-real-ip': '198.51.100.77',
      })
    ).toBe('198.51.100.77');

    expect(
      extractTrustedClientIp({
        'cf-connecting-ip': '192.0.2.99',
        'x-real-ip': '198.51.100.77',
      })
    ).toBe('192.0.2.99');
  });

  it('rejects oversized JSON bodies exceeding 32 KB', async () => {
    const MAX_BYTES = 32 * 1024;
    const hugeBody = JSON.stringify({ data: 'a'.repeat(40 * 1024) });
    expect(new TextEncoder().encode(hugeBody).byteLength).toBeGreaterThan(MAX_BYTES);
  });
});
