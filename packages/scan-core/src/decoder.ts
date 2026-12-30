import { Html5Qrcode } from 'html5-qrcode';

const ALLOWED_IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|bmp)$/i;
const ALLOWED_IMAGE_MIME = /^image\/(png|jpe?g|gif|webp|bmp)$/i;

export function isValidQrImageFile(file: File): boolean {
  if (file.type && ALLOWED_IMAGE_MIME.test(file.type)) {
    return true;
  }
  return ALLOWED_IMAGE_EXTENSIONS.test(file.name);
}

let hiddenRegionCounter = 0;

export async function decodeQrImageFile(file: File): Promise<string> {
  if (!isValidQrImageFile(file)) {
    throw new Error('Định dạng ảnh không hợp lệ. Vui lòng chọn PNG, JPG, GIF hoặc WebP.');
  }

  const id = `ha-qr-file-reader-${++hiddenRegionCounter}`;
  const container = document.createElement('div');
  container.id = id;
  container.style.display = 'none';
  document.body.appendChild(container);

  const qr = new Html5Qrcode(id, { verbose: false });
  try {
    const decoded = await qr.scanFile(file, false);
    return decoded;
  } finally {
    try {
      qr.clear();
    } catch {
      // ignore cleanup errors
    }
    container.remove();
  }
}

export class QrScanLock {
  private locked = false;

  isLocked(): boolean {
    return this.locked;
  }

  tryAcquire(): boolean {
    if (this.locked) return false;
    this.locked = true;
    return true;
  }

  reset(): void {
    this.locked = false;
  }
}
