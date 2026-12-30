import { describe, expect, it } from 'vitest';
import {
  getAvailableTravelMonths,
  validatePhotoFile,
  validateReviewForm,
  type ReviewFormDraft,
} from '../../apps/lab/src/core/schema';

function makeValidDraft(): ReviewFormDraft {
  return {
    rating: 5,
    travelDate: '2026-12',
    tripType: 'BUSINESS',
    title: '[TEST] Tiêu đề hợp lệ có tiếng Việt 😊',
    body: '[TEST] Nội dung đủ 25 ký tự trở lên có emoji 🎉',
    photos: [],
    termsAccepted: true,
  };
}

describe('review form schema', () => {
  it('returns 12 recent months with no future months', () => {
    const months = getAvailableTravelMonths('2026-12');
    expect(months).toHaveLength(12);
    expect(months[0]?.value).toBe('2026-12');
    expect(months[11]?.value).toBe('2026-01');
  });

  it('validates body 24 vs 25 chars after trim', () => {
    const d24 = makeValidDraft();
    d24.body = '   123456789012345678901234   ';
    expect(validateReviewForm(d24, '2026-12').body).toBeTruthy();

    const d25 = makeValidDraft();
    d25.body = '   1234567890123456789012345   ';
    expect(validateReviewForm(d25, '2026-12').body).toBeUndefined();
  });

  it('validates title 120 vs 121 UTF-16 chars', () => {
    const d120 = makeValidDraft();
    d120.title = 'a'.repeat(120);
    expect(validateReviewForm(d120, '2026-12').title).toBeUndefined();

    const d121 = makeValidDraft();
    d121.title = 'a'.repeat(121);
    expect(validateReviewForm(d121, '2026-12').title).toBeTruthy();
  });

  it('validates photo extension and 5 MiB limit', () => {
    expect(validatePhotoFile({ name: 'a.jpg', size: 1024, type: 'image/jpeg' })).toBeNull();
    expect(validatePhotoFile({ name: 'bad.txt', size: 100, type: 'text/plain' })).toBeTruthy();
    expect(
      validatePhotoFile({ name: 'big.png', size: 6 * 1024 * 1024, type: 'image/png' })
    ).toBeTruthy();
  });
});
