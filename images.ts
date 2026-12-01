// Secure image intake. Nothing the browser says (file name, Content-Type, extension) is trusted: the type is decided by the
// file's own first bytes, then the picture is fully decoded and RE-ENCODED as a square WebP. Re-encoding drops all metadata
// (GPS, camera, EXIF) and anything hidden after the picture data. Needs the `sharp` package (npm install).
import { randomBytes } from 'node:crypto';

export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;     // raw upload limit (phone photos are usually 2-5 MB)
export const MIN_SIDE = 500;                         // shorter side in pixels: smaller pictures look blurry in a square
export const MAX_PIXELS = 40_000_000;                // decompression-bomb guard (sharp refuses larger images)
export const OUT_SIZE = 1000;                        // output is OUT_SIZE x OUT_SIZE
export const MAX_ASPECT = 2;                         // longest side / shortest side; more extreme shapes would be cropped too much

export type ImageKind = 'jpeg' | 'png' | 'webp';
export class ImageError extends Error {
  code: 'empty' | 'too_large' | 'unsupported_type' | 'corrupt' | 'too_small' | 'bad_shape' | 'animated' | 'processing_unavailable';
  constructor(code: ImageError['code']) { super(code); this.code = code; }
}
export type ProcessedImage = { key: string; data: Buffer; width: number; height: number; byteSize: number };

/** Decides the type from the leading bytes only. */
export function sniffImage(b: Buffer): ImageKind | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;   // GIF, SVG, HTML, PDF, HEIC, BMP, ZIP, executables ... are all refused
}

type Sharp = typeof import('sharp');
let sharpMod: Promise<Sharp> | null = null;
const loadSharp = () => (sharpMod ??= import('sharp').then(m => (m as unknown as { default?: Sharp }).default ?? (m as unknown as Sharp)));

export const newImageKey = () => randomBytes(16).toString('hex') + '.webp';

export async function processImage(input: Buffer): Promise<ProcessedImage> {
  if (input.length === 0) throw new ImageError('empty');
  if (input.length > MAX_UPLOAD_BYTES) throw new ImageError('too_large');
  if (!sniffImage(input)) throw new ImageError('unsupported_type');
  let sharp: Sharp;
  try { sharp = await loadSharp(); } catch { throw new ImageError('processing_unavailable'); }
  try {
    const src = () => sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error', animated: false });
    const meta = await sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error', animated: true }).metadata();   // animated:true so multi-frame files report their frame count
    if ((meta.pages ?? 1) > 1) throw new ImageError('animated');
    // EXIF orientation 5-8 means the stored width/height are swapped relative to what people see
    const swap = (meta.orientation ?? 1) >= 5;
    const w = swap ? meta.height ?? 0 : meta.width ?? 0, h = swap ? meta.width ?? 0 : meta.height ?? 0;
    if (!w || !h) throw new ImageError('corrupt');
    if (Math.min(w, h) < MIN_SIDE) throw new ImageError('too_small');
    if (Math.max(w, h) / Math.min(w, h) > MAX_ASPECT) throw new ImageError('bad_shape');
    const data = await src().rotate().resize(OUT_SIZE, OUT_SIZE, { fit: 'cover', position: 'centre' }).toColourspace('srgb')
      .webp({ quality: 82, effort: 4 }).toBuffer();   // no .withMetadata(): every tag is dropped
    const out = await sharp(data).metadata();           // verify what we are about to store
    if (out.format !== 'webp' || out.width !== OUT_SIZE || out.height !== OUT_SIZE || out.exif) throw new ImageError('corrupt');
    return { key: newImageKey(), data, width: OUT_SIZE, height: OUT_SIZE, byteSize: data.length };
  } catch (e) {
    if (e instanceof ImageError) throw e;
    throw new ImageError('corrupt');   // truncated / garbage data / failed decode
  }
}
