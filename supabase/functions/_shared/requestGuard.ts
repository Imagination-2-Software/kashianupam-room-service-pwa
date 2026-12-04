export const MAX_JSON_BODY_BYTES = 32 * 1024; // 32 KB
export const DEFAULT_DB_TIMEOUT_MS = 8000;

export class PayloadTooLargeError extends Error {
  constructor(message = 'Request payload exceeds maximum allowed size') {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

export class RequestTimeoutError extends Error {
  constructor(message = 'Request processing timed out') {
    super(message);
    this.name = 'RequestTimeoutError';
  }
}

/**
 * Reads and parses a JSON request body while enforcing a strict byte limit.
 */
export async function parseBoundedJson(
  req: Request,
  maxBytes = MAX_JSON_BODY_BYTES
): Promise<Record<string, unknown> | null> {
  const contentLength = req.headers.get('content-length');
  if (contentLength && Number(contentLength) > maxBytes) {
    throw new PayloadTooLargeError();
  }

  if (!req.body) return null;

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  }

  if (totalBytes === 0) return null;

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder().decode(merged);
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs = DEFAULT_DB_TIMEOUT_MS
): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new RequestTimeoutError()), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
