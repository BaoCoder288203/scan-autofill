import { describe, expect, it } from 'vitest';
import { QrScanLock, isValidQrImageFile } from '@scan-core/index';

describe('decoder helpers', () => {
  it('validates allowed image file types and extensions', () => {
    expect(
      isValidQrImageFile(new File(['x'], 'qr.png', { type: 'image/png' }))
    ).toBe(true);
    expect(
      isValidQrImageFile(new File(['x'], 'qr.jpg', { type: 'image/jpeg' }))
    ).toBe(true);
    expect(
      isValidQrImageFile(new File(['x'], 'note.txt', { type: 'text/plain' }))
    ).toBe(false);
  });

  it('enforces single-shot lock until reset', () => {
    const lock = new QrScanLock();
    expect(lock.isLocked()).toBe(false);
    expect(lock.tryAcquire()).toBe(true);
    expect(lock.isLocked()).toBe(true);
    expect(lock.tryAcquire()).toBe(false);
    lock.reset();
    expect(lock.isLocked()).toBe(false);
    expect(lock.tryAcquire()).toBe(true);
  });
});
