export const ALLOWED_TRIPADVISOR_HOSTS = new Set([
  'www.tripadvisor.com.vn',
  'www.tripadvisor.com',
]);

export const MAX_QR_URL_LENGTH = 2048;

export interface ParsedHotelQr {
  rawUrl: string;
  canonicalUrl: string;
  host: string;
  geoId: string;
  detailId: string;
  slug: string;
  hotelName: string;
  city: string;
}

export type ParseQrErrorCode =
  | 'EMPTY'
  | 'TOO_LONG'
  | 'CONTROL_CHARS'
  | 'INVALID_URL'
  | 'UNSUPPORTED_SCHEME'
  | 'HAS_USERINFO'
  | 'CUSTOM_PORT'
  | 'DISALLOWED_HOST'
  | 'ENCODED_SLASH'
  | 'INVALID_PATH';

export type ParseQrResult =
  | { ok: true; data: ParsedHotelQr }
  | { ok: false; code: ParseQrErrorCode; message: string };

const KNOWN_HOTELS: Record<string, { hotelName: string; city: string }> = {
  'g293925:d3673303': {
    hotelName: 'Eden Star Saigon Hotel',
    city: 'Ho Chi Minh City',
  },
};

const REVIEW_PATH_RE =
  /^\/UserReviewEdit-g(\d+)-d(\d+)-([A-Za-z0-9_-]+)\.html$/;

function formatSlug(slug: string, geoId: string, detailId: string): {
  hotelName: string;
  city: string;
} {
  const known = KNOWN_HOTELS[`g${geoId}:d${detailId}`];
  if (known) return known;

  const parts = slug.split('-').filter(Boolean);
  if (parts.length >= 2) {
    const hotelRaw = parts[0] ?? '';
    const cityRaw = parts.slice(1).join(' ');
    return {
      hotelName: hotelRaw.replace(/_/g, ' ').trim() || `Hotel d${detailId}`,
      city: cityRaw.replace(/_/g, ' ').trim() || `g${geoId}`,
    };
  }

  return {
    hotelName: slug.replace(/_/g, ' ').trim() || `Hotel d${detailId}`,
    city: `g${geoId}`,
  };
}

export function parseTripadvisorQrUrl(raw: string): ParseQrResult {
  if (typeof raw !== 'string') {
    return { ok: false, code: 'EMPTY', message: 'Mã QR không chứa dữ liệu văn bản.' };
  }

  // Reject ASCII control chars anywhere in raw input before trimming
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return {
        ok: false,
        code: 'CONTROL_CHARS',
        message: 'Liên kết chứa ký tự điều khiển không hợp lệ.',
      };
    }
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, code: 'EMPTY', message: 'Mã QR trống.' };
  }

  if (trimmed.length > MAX_QR_URL_LENGTH) {
    return {
      ok: false,
      code: 'TOO_LONG',
      message: `Liên kết vượt quá giới hạn ${MAX_QR_URL_LENGTH} ký tự.`,
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      code: 'CONTROL_CHARS',
      message: 'Liên kết chứa khoảng trắng không hợp lệ.',
    };
  }

  if (/%2f|%5c/i.test(trimmed)) {
    return {
      ok: false,
      code: 'ENCODED_SLASH',
      message: 'Liên kết chứa ký tự đường dẫn mã hóa không hợp lệ.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      code: 'INVALID_URL',
      message: 'Nội dung QR không phải là URL hợp lệ.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      code: 'UNSUPPORTED_SCHEME',
      message: 'Chỉ chấp nhận liên kết HTTPS an toàn.',
    };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return {
      ok: false,
      code: 'HAS_USERINFO',
      message: 'Liên kết không được chứa thông tin đăng nhập.',
    };
  }

  if (parsed.port !== '') {
    return {
      ok: false,
      code: 'CUSTOM_PORT',
      message: 'Liên kết không được chỉ định cổng tùy chỉnh.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_TRIPADVISOR_HOSTS.has(host)) {
    return {
      ok: false,
      code: 'DISALLOWED_HOST',
      message: `Tên miền "${host}" không thuộc danh sách Tripadvisor được phép.`,
    };
  }

  const match = REVIEW_PATH_RE.exec(parsed.pathname);
  if (!match) {
    return {
      ok: false,
      code: 'INVALID_PATH',
      message: 'Đường dẫn không đúng định dạng đánh giá khách sạn Tripadvisor.',
    };
  }

  const geoId = match[1]!;
  const detailId = match[2]!;
  const slug = match[3]!;
  const { hotelName, city } = formatSlug(slug, geoId, detailId);
  const canonicalUrl = `https://${host}/UserReviewEdit-g${geoId}-d${detailId}-${slug}.html`;

  return {
    ok: true,
    data: {
      rawUrl: trimmed,
      canonicalUrl,
      host,
      geoId,
      detailId,
      slug,
      hotelName,
      city,
    },
  };
}
