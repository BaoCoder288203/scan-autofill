export interface PublicScannerUrlResult {
  ok: true;
  url: string;
}

export interface PublicScannerUrlError {
  ok: false;
  reason: string;
}

function isPrivateOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local')
  ) {
    return true;
  }

  // IPv4 private ranges: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

export function validatePublicScannerUrl(
  rawUrl: string | undefined | null
): PublicScannerUrlResult | PublicScannerUrlError {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) {
    return {
      ok: false,
      reason:
        'Chưa cấu hình biến môi trường VITE_SCANNER_PUBLIC_URL (chỉ chấp nhận URL HTTPS công khai).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      ok: false,
      reason: 'VITE_SCANNER_PUBLIC_URL không phải là URL hợp lệ.',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      ok: false,
      reason: 'VITE_SCANNER_PUBLIC_URL bắt buộc dùng giao thức HTTPS.',
    };
  }

  if (parsed.username !== '' || parsed.password !== '') {
    return {
      ok: false,
      reason: 'VITE_SCANNER_PUBLIC_URL không được chứa thông tin đăng nhập.',
    };
  }

  if (isPrivateOrLocalHost(parsed.hostname)) {
    return {
      ok: false,
      reason:
        'Không tạo mã QR chuyển thiết bị cho localhost, loopback hoặc địa chỉ IP nội bộ.',
    };
  }

  return {
    ok: true,
    url: `${parsed.origin}${parsed.pathname}`,
  };
}
