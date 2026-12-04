import { describe, expect, it } from 'vitest';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeServiceDetails(raw: unknown): Record<string, string | number | boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, string | number | boolean> = {};
  let count = 0;

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 10) break;
    if (FORBIDDEN_KEYS.has(key) || !/^[a-z0-9_]{1,40}$/i.test(key)) continue;

    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 300);
      if (trimmed.length > 0) {
        clean[key] = trimmed;
        count += 1;
      }
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      clean[key] = val;
      count += 1;
    } else if (typeof val === 'boolean') {
      clean[key] = val;
      count += 1;
    }
  }

  return clean;
}

describe('Untrusted Input & Structured Output Sanitization', () => {
  it('strips prototype pollution keys, nested objects, and oversized strings', () => {
    const payload = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":"bad","preferred_time":"14:00","nested":{"a":1},"long_note":"' +
        'x'.repeat(500) +
        '"}'
    );

    const sanitized = sanitizeServiceDetails(payload);
    expect(Object.prototype.hasOwnProperty.call(sanitized, 'constructor')).toBe(false);
    expect(sanitized.nested).toBeUndefined();
    expect(sanitized.preferred_time).toBe('14:00');
    expect((sanitized.long_note as string).length).toBe(300);
  });

  it('rejects non-object or array payloads', () => {
    expect(sanitizeServiceDetails(null)).toEqual({});
    expect(sanitizeServiceDetails(['a', 'b'])).toEqual({});
    expect(sanitizeServiceDetails('raw string')).toEqual({});
  });
});
