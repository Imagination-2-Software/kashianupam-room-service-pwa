import { describe, expect, it } from 'vitest';
import { detectImageMimeFromMagicBytes } from '@/shared/lib/storageUpload';

function resolveCorsOriginTest(requestOrigin: string | null, allowedEnv: string): string {
  const allowlist = allowedEnv
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (allowlist.length === 0) return '*';
  if (requestOrigin && allowlist.includes(requestOrigin)) return requestOrigin;
  return allowlist[0];
}

describe('File Upload Magic-Byte & CORS Origin Security Tests', () => {
  it('accepts authentic PNG, JPEG, and WebP file signatures', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);

    expect(detectImageMimeFromMagicBytes(png)).toBe('image/png');
    expect(detectImageMimeFromMagicBytes(jpeg)).toBe('image/jpeg');
    expect(detectImageMimeFromMagicBytes(webp)).toBe('image/webp');
  });

  it('rejects disguised HTML/script payloads masquerading as images', () => {
    const htmlBytes = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    const svgBytes = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
    expect(detectImageMimeFromMagicBytes(htmlBytes)).toBeNull();
    expect(detectImageMimeFromMagicBytes(svgBytes)).toBeNull();
  });

  it('enforces ALLOWED_ORIGINS allowlist when configured', () => {
    const allowed = 'https://kashianupam.vercel.app,http://localhost:5174';
    expect(resolveCorsOriginTest('https://kashianupam.vercel.app', allowed)).toBe(
      'https://kashianupam.vercel.app'
    );
    expect(resolveCorsOriginTest('https://evil-phish.com', allowed)).toBe(
      'https://kashianupam.vercel.app'
    );
  });
});
