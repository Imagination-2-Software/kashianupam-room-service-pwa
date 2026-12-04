import { supabase } from '@/shared/lib/supabaseClient';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
type AllowedMime = (typeof ALLOWED_IMAGE_TYPES)[number];

const MIME_TO_EXT: Record<AllowedMime, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Inspects file header magic bytes to verify authentic PNG, JPEG, or WebP content.
 */
export function detectImageMimeFromMagicBytes(bytes: Uint8Array): AllowedMime | null {
  if (bytes.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: "RIFF" (52 49 46 46) .... "WEBP" (57 45 42 50)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export async function uploadValidatedImage(
  file: File,
  bucket: 'hotel-assets' | 'food-images',
  hotelId: string,
  folder: string
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as AllowedMime)) {
    throw new Error('Only PNG, JPEG, or WebP images are allowed.');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image file size must be 5 MB or smaller.');
  }

  const headerSlice = await file.slice(0, 12).arrayBuffer();
  const detectedMime = detectImageMimeFromMagicBytes(new Uint8Array(headerSlice));
  if (!detectedMime || detectedMime !== file.type) {
    throw new Error('Invalid image file signature. File content does not match declared image type.');
  }

  const safeExt = MIME_TO_EXT[detectedMime];
  const safeName = `${hotelId}/${folder}/${crypto.randomUUID()}.${safeExt}`;

  const { error } = await supabase.storage.from(bucket).upload(safeName, file, {
    contentType: detectedMime,
    upsert: false,
  });

  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(safeName);
  return data.publicUrl;
}
