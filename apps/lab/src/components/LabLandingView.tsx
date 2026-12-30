import { useRef, useState, type ChangeEvent } from 'react';
import { ImageUp, QrCode, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import {
  decodeQrImageFile,
  parseTripadvisorQrUrl,
  type ParsedHotelQr,
} from '@scan-core/index';
import { BareArc } from '@ui-fragma/index';

const SAMPLE_HOTEL_URL =
  'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html';

export interface LabLandingViewProps {
  onDecodedHotel: (hotel: ParsedHotelQr) => void;
}

export function LabLandingView({ onDecodedHotel }: LabLandingViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [showHandoffPreview, setShowHandoffPreview] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processQrFile = async (file: File) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const text = await decodeQrImageFile(file);
      const parsed = parseTripadvisorQrUrl(text);
      if (!parsed.ok) {
        setErrorMsg(parsed.message);
        return;
      }
      onDecodedHotel(parsed.data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể giải mã ảnh QR trong môi trường lab.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUseSampleQr = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const dataUrl = await QRCode.toDataURL(SAMPLE_HOTEL_URL, {
        width: 320,
        margin: 4,
        errorCorrectionLevel: 'M',
      });
      const base64 = dataUrl.split(',')[1] ?? '';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'image/png' });
      const file = new File([blob], 'sample-hotel-qr.png', {
        type: 'image/png',
      });
      await processQrFile(file);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể tạo QR mẫu.'
      );
      setBusy(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processQrFile(file);
  };

  return (
    <main className="lab-container">
      <div className="lab-hero-grid">
        <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span className="lab-badge-sim" style={{ alignSelf: 'flex-start' }}>
            LOCALHOST OFFLINE · KHÔNG MẠNG
          </span>
          <h1 className="lab-h1">Kiểm thử quét QR &amp; form khách sạn</h1>
          <p className="lab-lead">
            Môi trường mô phỏng hoàn toàn trên máy cục bộ. Dùng QR mẫu để giải mã
            qua bộ đọc thực tế, sinh dữ liệu có seed và kiểm tra biên nhận{' '}
            <strong>SIMULATED</strong>.
          </p>

          {errorMsg ? (
            <div className="lab-alert" role="alert">
              {errorMsg}
            </div>
          ) : null}

          <div className="lab-actions">
            <button
              type="button"
              className="ha-btn ha-btn-primary"
              disabled={busy}
              onClick={() => void handleUseSampleQr()}
            >
              <QrCode size={18} aria-hidden="true" />
              <span>Dùng QR mẫu</span>
            </button>

            <button
              type="button"
              className="ha-btn ha-btn-secondary"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageUp size={18} aria-hidden="true" />
              <span>Nạp ảnh QR</span>
            </button>

            <button
              type="button"
              className="ha-btn ha-btn-secondary"
              onClick={() => setShowHandoffPreview((v) => !v)}
            >
              <Smartphone size={18} aria-hidden="true" />
              <span>Xem trước chuyển điện thoại</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.gif,.webp"
            style={{ display: 'none' }}
            aria-label="Nạp ảnh QR test"
            onChange={(e) => void handleFileChange(e)}
          />
        </section>

        <section className="lab-card" aria-live="polite">
          {busy ? (
            <div style={{ padding: '48px 16px', display: 'flex', justifyContent: 'center' }}>
              <BareArc label="Đang giải mã QR qua bộ đọc cục bộ..." size="lg" />
            </div>
          ) : showHandoffPreview ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>
                Xem trước chuyển thiết bị (chỉ minh họa)
              </h2>
              <p style={{ margin: 0, fontSize: 14, color: 'var(--ha-ink-muted)' }}>
                Local Lab không mở cổng ra LAN. Để test camera điện thoại thật, hãy
                dùng bản build Scanner qua HTTPS công khai.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>Bắt đầu nhanh không cần webcam</h2>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--ha-ink-muted)' }}>
                Nhấn <strong>Dùng QR mẫu</strong> để tự sinh ảnh PNG cho{' '}
                <em>Eden Star Saigon Hotel</em> (`g293925`, `d3673303`), giải mã bằng{' '}
                <code>html5-qrcode</code> và xác thực bằng URL parser.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
