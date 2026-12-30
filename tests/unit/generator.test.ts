import { describe, expect, it } from 'vitest';
import {
  generateInvalidPreset,
  generateSamplePayload,
} from '../../apps/lab/src/core/generator';
import { validateReviewForm } from '../../apps/lab/src/core/schema';

describe('deterministic generator', () => {
  it('generates 300 distinct [TEST] payloads with both 4 and 5 ratings', () => {
    const titles = new Set<string>();
    const bodies = new Set<string>();
    const ratings = new Set<number>();

    for (let i = 0; i < 300; i += 1) {
      const p = generateSamplePayload({
        seed: 'hotel-lab-v2',
        index: i,
        referenceDate: '2026-12',
        ratingMode: '4-5',
      });
      expect(p.title.startsWith('[TEST]')).toBe(true);
      expect(p.body.startsWith('[TEST]')).toBe(true);
      expect(p.rating === 4 || p.rating === 5).toBe(true);
      // Strip index suffix to verify substantive uniqueness
      titles.add(p.title.replace(/\(\d+\)$/, '').trim());
      bodies.add(p.body.replace(/kiểm thử \d+:/, 'kiểm thử:'));
      ratings.add(p.rating);
    }

    expect(titles.size).toBe(300);
    expect(bodies.size).toBe(300);
    expect(ratings.has(4)).toBe(true);
    expect(ratings.has(5)).toBe(true);
  });

  it('reproduces identical payload for same seed, index, and referenceDate', () => {
    const a = generateSamplePayload({
      seed: 'regression-seed',
      index: 42,
      referenceDate: '2026-12',
    });
    const b = generateSamplePayload({
      seed: 'regression-seed',
      index: 42,
      referenceDate: '2026-12',
    });
    expect(a).toEqual(b);
  });

  it('produces single-variable invalid presets that fail the expected field', () => {
    expect(
      validateReviewForm(generateInvalidPreset('missing-rating', '2026-12'), '2026-12').rating
    ).toBeTruthy();
    expect(
      validateReviewForm(generateInvalidPreset('future-date', '2026-12'), '2026-12').travelDate
    ).toBeTruthy();
    expect(
      validateReviewForm(generateInvalidPreset('long-title', '2026-12'), '2026-12').title
    ).toBeTruthy();
    expect(
      validateReviewForm(generateInvalidPreset('short-body', '2026-12'), '2026-12').body
    ).toBeTruthy();
    expect(
      validateReviewForm(generateInvalidPreset('missing-terms', '2026-12'), '2026-12').termsAccepted
    ).toBeTruthy();
  });
});
