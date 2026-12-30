import { CheckCircle2, FileEdit, RotateCcw } from 'lucide-react';
import { type ParsedHotelQr } from '@scan-core/index';

export interface ConfirmedHotelViewProps {
  hotel: ParsedHotelQr;
  onOpenForm: () => void;
  onRescan: () => void;
}

export function ConfirmedHotelView({
  hotel,
  onOpenForm,
  onRescan,
}: ConfirmedHotelViewProps) {
  return (
    <main className="lab-container">
      <div className="lab-card" style={{ maxWidth: 640, margin: '24px auto' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              alignSelf: 'flex-start',
              padding: '6px 12px',
              borderRadius: 999,
              background: 'rgba(8, 99, 79, 0.1)',
              color: 'var(--ha-cta)',
              fontSize: 13,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            Đã xác nhận khách sạn · g{hotel.geoId} · d{hotel.detailId}
          </span>

          <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.25 }}>
            {hotel.hotelName}
          </h1>

          <p style={{ margin: 0, fontSize: 15, color: 'var(--ha-ink-muted)' }}>
            {hotel.city} · {hotel.host}
          </p>

          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'var(--ha-bg)',
              fontSize: 13,
              color: 'var(--ha-ink-muted)',
              wordBreak: 'break-all',
            }}
          >
            {hotel.canonicalUrl}
          </div>

          <div className="lab-actions">
            <button
              type="button"
              className="ha-btn ha-btn-primary"
              onClick={onOpenForm}
            >
              <FileEdit size={18} aria-hidden="true" />
              <span>Mở form mô phỏng</span>
            </button>
            <button
              type="button"
              className="ha-btn ha-btn-secondary"
              onClick={onRescan}
            >
              <RotateCcw size={18} aria-hidden="true" />
              <span>Quét lại</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
