import { describe, expect, it } from 'vitest';
import { parseTripadvisorQrUrl, validatePublicScannerUrl } from '@scan-core/index';

const VALID_URL =
  'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html';

describe('parseTripadvisorQrUrl', () => {
  it('parses the sample Eden Star Saigon Hotel URL', () => {
    const res = parseTripadvisorQrUrl(VALID_URL);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.geoId).toBe('293925');
      expect(res.data.detailId).toBe('3673303');
      expect(res.data.hotelName).toBe('Eden Star Saigon Hotel');
      expect(res.data.city).toBe('Ho Chi Minh City');
      expect(res.data.host).toBe('www.tripadvisor.com.vn');
      expect(res.data.canonicalUrl).toBe(VALID_URL);
    }
  });

  it('accepts www.tripadvisor.com and strips query/hash', () => {
    const res = parseTripadvisorQrUrl(
      'https://www.tripadvisor.com/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html?utm_source=qr#top'
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.canonicalUrl).toBe(
        'https://www.tripadvisor.com/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html'
      );
    }
  });

  it('rejects empty and overlong strings', () => {
    expect(parseTripadvisorQrUrl('').ok).toBe(false);
    expect(parseTripadvisorQrUrl('   ').ok).toBe(false);
    expect(parseTripadvisorQrUrl(`${VALID_URL}?x=${'a'.repeat(2100)}`).ok).toBe(false);
  });

  it('rejects http scheme and javascript scheme', () => {
    expect(parseTripadvisorQrUrl(VALID_URL.replace('https://', 'http://')).ok).toBe(false);
    expect(parseTripadvisorQrUrl('javascript:alert(1)').ok).toBe(false);
  });

  it('rejects userinfo in URL', () => {
    expect(
      parseTripadvisorQrUrl(
        'https://user:pass@www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html'
      ).ok
    ).toBe(false);
  });

  it('rejects custom port', () => {
    expect(
      parseTripadvisorQrUrl(
        'https://www.tripadvisor.com.vn:8443/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html'
      ).ok
    ).toBe(false);
  });

  it('rejects spoofed hosts and suffix hosts', () => {
    expect(
      parseTripadvisorQrUrl(
        'https://www.tripadvisor.com.vn.evil.com/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html'
      ).ok
    ).toBe(false);
    expect(
      parseTripadvisorQrUrl(
        'https://bit.ly/3xyz'
      ).ok
    ).toBe(false);
  });

  it('rejects encoded slashes and control chars', () => {
    expect(parseTripadvisorQrUrl(`${VALID_URL}%2f..`).ok).toBe(false);
    expect(parseTripadvisorQrUrl(`${VALID_URL}\n`).ok).toBe(false);
  });

  it('rejects non-review paths', () => {
    expect(
      parseTripadvisorQrUrl('https://www.tripadvisor.com.vn/Hotel_Review-g293925-d3673303.html').ok
    ).toBe(false);
  });
});

describe('validatePublicScannerUrl', () => {
  it('accepts public https URL', () => {
    const res = validatePublicScannerUrl('https://scanner.example.com/app');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.url).toBe('https://scanner.example.com/app');
    }
  });

  it('rejects localhost, loopback, private LAN, and http', () => {
    expect(validatePublicScannerUrl(undefined).ok).toBe(false);
    expect(validatePublicScannerUrl('http://scanner.example.com').ok).toBe(false);
    expect(validatePublicScannerUrl('https://localhost:5173').ok).toBe(false);
    expect(validatePublicScannerUrl('https://127.0.0.1:4173').ok).toBe(false);
    expect(validatePublicScannerUrl('https://192.168.1.25').ok).toBe(false);
    expect(validatePublicScannerUrl('https://10.0.0.5').ok).toBe(false);
  });
});
