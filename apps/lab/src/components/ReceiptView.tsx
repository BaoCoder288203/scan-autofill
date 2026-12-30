import { CheckCircle2, RotateCcw } from 'lucide-react';
import { type SimulatedReceipt } from '../core/stateMachine';

export interface ReceiptViewProps {
  receipt: SimulatedReceipt;
  onBackToForm: () => void;
}

export function ReceiptView({ receipt, onBackToForm }: ReceiptViewProps) {
  return (
    <div className="lab-card" data-testid="simulated-receipt">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="lab-badge-sim">{receipt.status}</span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: 'var(--ha-cta)',
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            <CheckCircle2 size={16} aria-hidden="true" />
            Đã gửi thử trên máy này · Không có đánh giá nào được đăng
          </span>
        </div>

        <h2 style={{ margin: 0, fontSize: 22 }}>{receipt.hotel.hotelName}</h2>
        <div className="lab-sublabel" style={{ fontVariantNumeric: 'tabular-nums' }}>
          Mã mô phỏng: <code>{receipt.mockId}</code> · Seed: <code>{receipt.seed}</code>{' '}
          · Index: {receipt.index}
        </div>

        <div className="lab-preview-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div>
            <strong>Xếp hạng:</strong> {receipt.payload.rating} / 5 bong bóng ·{' '}
            <strong>Tháng đi:</strong> {receipt.payload.travelDate} ·{' '}
            <strong>Loại:</strong> {receipt.payload.tripType}
          </div>
          <div>
            <strong>Tiêu đề:</strong> {receipt.payload.title}
          </div>
          <div>
            <strong>Nội dung:</strong> {receipt.payload.body}
          </div>
        </div>

        <div>
          <button
            type="button"
            className="ha-btn ha-btn-secondary"
            onClick={onBackToForm}
          >
            <RotateCcw size={17} aria-hidden="true" />
            <span>Quay lại form mô phỏng</span>
          </button>
        </div>
      </div>
    </div>
  );
}
