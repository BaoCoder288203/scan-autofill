import { describe, expect, it } from 'vitest';
import fixture from '@fixtures/safe/review-form.fixture.json';

describe('safe review-form fixture', () => {
  it('matches expected SHA-256 and sanitization invariants', () => {
    expect(fixture.sourceSha256).toBe(
      '0e8e46e19c048866cf0f139a8ca897974965365103675fea042ed73ac18f7391'
    );
    expect(fixture.sanitized).toBe(true);
    expect(fixture.formAction).toBeNull();
    expect(fixture.externalAssetsRemoved).toBe(true);
    expect(fixture.externalLinksRemoved).toBe(true);
  });

  it('preserves all required form fields and limits', () => {
    expect(fixture.fields.rating.count).toBe(5);
    expect(fixture.fields.tripType.count).toBe(5);
    expect(fixture.fields.reviewText?.minLength).toBe(25);
    expect(fixture.fields.reviewTitle?.maxLength).toBe(120);
    expect(fixture.fields.terms?.value).toBe('termsAccepted');
    expect(fixture.fields.submit?.automation).toBe('submit');
  });
});
