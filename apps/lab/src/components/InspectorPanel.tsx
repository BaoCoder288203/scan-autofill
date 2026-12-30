import { History, Layers, Sparkles, Square } from 'lucide-react';
import { BareArc, LiquidTabs } from '@ui-fragma/index';
import {
  type GeneratedPayload,
  type InvalidPresetKey,
  type RatingMode,
} from '../core/generator';
import { type MockSessionState, type InspectorTab } from '../core/session';
import {
  MAX_RECEIPTS_IN_RAM,
  type BatchStats,
  type SimulatedReceipt,
} from '../core/stateMachine';

export interface InspectorPanelProps {
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  index: number;
  onIndexChange: (index: number) => void;
  referenceDate: string;
  onReferenceDateChange: (date: string) => void;
  delayMs: number;
  onDelayMsChange: (ms: number) => void;
  ratingMode: RatingMode;
  onRatingModeChange: (mode: RatingMode) => void;
  preview: GeneratedPayload;
  onGenerateNext: () => void;
  onReuseSeed: () => void;
  onFillForm: () => void;
  onApplyInvalidPreset: (preset: InvalidPresetKey) => void;
  onSubmitDraft: () => void;
  onReset: () => void;
  submitting: boolean;
  batch: BatchStats;
  onRunBatch: (count: 10 | 100 | 300) => void;
  onCancelBatch: () => void;
  receipts: SimulatedReceipt[];
  session: MockSessionState;
  onToggleRemember: (remember: boolean) => void;
  onSimulateExpire: () => void;
  onLogoutSession: () => void;
  onClearSession: () => void;
}

const INVALID_PRESETS: Array<{ value: InvalidPresetKey; label: string }> = [
  { value: 'missing-rating', label: 'Thiếu rating' },
  { value: 'missing-date', label: 'Thiếu tháng đi' },
  { value: 'future-date', label: 'Tháng tương lai' },
  { value: 'missing-trip-type', label: 'Thiếu loại chuyến đi' },
  { value: 'empty-title', label: 'Tiêu đề rỗng' },
  { value: 'long-title', label: 'Tiêu đề 121 ký tự' },
  { value: 'short-body', label: 'Nội dung < 25 ký tự' },
  { value: 'whitespace-body', label: 'Nội dung toàn khoảng trắng' },
  { value: 'missing-terms', label: 'Chưa xác nhận' },
];

export function InspectorPanel(props: InspectorPanelProps) {
  const {
    activeTab,
    onTabChange,
    seed,
    onSeedChange,
    index,
    onIndexChange,
    referenceDate,
    onReferenceDateChange,
    delayMs,
    onDelayMsChange,
    ratingMode,
    onRatingModeChange,
    preview,
    onGenerateNext,
    onReuseSeed,
    onFillForm,
    onApplyInvalidPreset,
    onSubmitDraft,
    onReset,
    submitting,
    batch,
    onRunBatch,
    onCancelBatch,
    receipts,
    session,
    onToggleRemember,
    onSimulateExpire,
    onLogoutSession,
    onClearSession,
  } = props;

  return (
    <div className="lab-inspector">
      <LiquidTabs
        ariaLabel="Công cụ kiểm thử"
        value={activeTab}
        onChange={(id) => onTabChange(id as InspectorTab)}
        items={[
          { id: 'generate', label: 'Tạo mẫu', icon: <Sparkles size={15} /> },
          { id: 'batch', label: 'Batch', icon: <Layers size={15} /> },
          { id: 'history', label: 'Lịch sử', icon: <History size={15} /> },
        ]}
      />

      {activeTab === 'generate' ? (
        <div className="lab-inspector-section" role="tabpanel">
          <div className="lab-control-grid">
            <label className="lab-control-label">
              <span>Seed</span>
              <input
                type="text"
                className="lab-control-input"
                value={seed}
                onChange={(e) => onSeedChange(e.target.value)}
              />
            </label>

            <label className="lab-control-label">
              <span>Index</span>
              <input
                type="number"
                min={0}
                className="lab-control-input"
                value={index}
                onChange={(e) => onIndexChange(Math.max(0, Number(e.target.value) || 0))}
              />
            </label>

            <label className="lab-control-label">
              <span>Tháng tham chiếu</span>
              <input
                type="text"
                className="lab-control-input"
                value={referenceDate}
                placeholder="YYYY-MM"
                onChange={(e) => onReferenceDateChange(e.target.value)}
              />
            </label>

            <label className="lab-control-label">
              <span>Delay giả lập (ms)</span>
              <input
                type="number"
                min={0}
                step={50}
                className="lab-control-input"
                value={delayMs}
                onChange={(e) =>
                  onDelayMsChange(Math.max(0, Number(e.target.value) || 0))
                }
              />
            </label>

            <label className="lab-control-label">
              <span>Chế độ xếp hạng</span>
              <select
                className="lab-control-input"
                value={ratingMode}
                onChange={(e) => onRatingModeChange(e.target.value as RatingMode)}
              >
                <option value="4-5">4–5 sao (mặc định)</option>
                <option value="1-5">1–5 sao (đủ dải)</option>
              </select>
            </label>

            <label className="lab-control-label">
              <span>Preset dữ liệu lỗi</span>
              <select
                className="lab-control-input"
                defaultValue=""
                onChange={(e) => {
                  const val = e.target.value as InvalidPresetKey | '';
                  if (val) {
                    onApplyInvalidPreset(val);
                    e.target.value = '';
                  }
                }}
              >
                <option value="">-- Chọn lỗi đơn biến --</option>
                {INVALID_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="lab-preview-box">
            <div>
              <strong>Xem trước:</strong> {preview.rating}★ · {preview.travelDate} ·{' '}
              {preview.tripType}
            </div>
            <div style={{ marginTop: 4 }}>{preview.title}</div>
          </div>

          <div className="lab-btn-grid">
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              onClick={onGenerateNext}
            >
              Tạo mẫu khác
            </button>
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              onClick={onReuseSeed}
            >
              Dùng lại seed
            </button>
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              onClick={onFillForm}
            >
              Autofill
            </button>
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              disabled={submitting}
              onClick={onSubmitDraft}
            >
              Gửi thử
            </button>
          </div>

          <button
            type="button"
            className="ha-btn ha-btn-danger lab-btn-sm"
            onClick={onReset}
          >
            Reset
          </button>
        </div>
      ) : null}

      {activeTab === 'batch' ? (
        <div className="lab-inspector-section" role="tabpanel">
          <div className="lab-btn-grid">
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              disabled={batch.running}
              onClick={() => onRunBatch(10)}
            >
              Chạy batch 10
            </button>
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              disabled={batch.running}
              onClick={() => onRunBatch(100)}
            >
              Chạy batch 100
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="ha-btn ha-btn-primary lab-btn-sm"
              style={{ flex: 1 }}
              disabled={batch.running}
              onClick={() => onRunBatch(300)}
            >
              Chạy batch 300
            </button>
            {batch.running ? (
              <button
                type="button"
                className="ha-btn ha-btn-danger lab-btn-sm"
                onClick={onCancelBatch}
              >
                <Square size={14} aria-hidden="true" />
                <span>Dừng</span>
              </button>
            ) : null}
          </div>

          {batch.total > 0 ? (
            <div className="lab-preview-box" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <BareArc
                label={
                  batch.cancelled
                    ? `Đã dừng batch (${batch.processed}/${batch.total})`
                    : `${batch.processed}/${batch.total} đã xử lý`
                }
                value={batch.processed}
                max={batch.total}
                size="sm"
              />
              <div className="lab-stat-row">
                <div className="lab-stat-box">
                  <span className="lab-stat-num">{batch.processed}/{batch.total}</span>
                  <span className="lab-stat-lbl">Tổng</span>
                </div>
                <div className="lab-stat-box">
                  <span className="lab-stat-num">{batch.pass}</span>
                  <span className="lab-stat-lbl">Pass</span>
                </div>
                <div className="lab-stat-box">
                  <span className="lab-stat-num">{batch.fail}</span>
                  <span className="lab-stat-lbl">Fail</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="lab-sublabel" style={{ margin: 0 }}>
              Đặt <strong>Delay giả lập (ms) = 0</strong> ở tab Tạo mẫu để chạy nhanh
              300 lượt tuần tự qua form.
            </p>
          )}
        </div>
      ) : null}

      {activeTab === 'history' ? (
        <div className="lab-inspector-section" role="tabpanel">
          <div className="lab-preview-box">
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={session.remember}
                onChange={(e) => onToggleRemember(e.target.checked)}
              />
              <span>Ghi nhớ phiên mô phỏng trên máy này</span>
            </label>
            <div className="lab-sublabel" style={{ marginTop: 6 }}>
              Persona: <code>{session.personaId}</code> · Lưu: {session.storageMode}
              {session.expired ? ' · Đã hết hạn' : ''}
              {session.loggedOut ? ' · Đã đăng xuất' : ''}
            </div>
            <div className="lab-btn-grid" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="ha-btn ha-btn-secondary lab-btn-sm"
                onClick={onSimulateExpire}
              >
                Giả lập hết hạn
              </button>
              <button
                type="button"
                className="ha-btn ha-btn-secondary lab-btn-sm"
                onClick={onLogoutSession}
              >
                Đăng xuất
              </button>
            </div>
            <button
              type="button"
              className="ha-btn ha-btn-danger lab-btn-sm"
              style={{ width: '100%', marginTop: 8 }}
              onClick={onClearSession}
            >
              Xóa phiên
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span>Biên nhận RAM</span>
            <span>
              {receipts.length}/{MAX_RECEIPTS_IN_RAM}
            </span>
          </div>

          {batch.total > 0 ? (
            <div className="lab-sublabel" style={{ fontVariantNumeric: 'tabular-nums' }}>
              Thống kê batch gần nhất: {batch.processed}/{batch.total} (Pass:{' '}
              {batch.pass}, Fail: {batch.fail})
            </div>
          ) : null}

          <div className="lab-receipt-list">
            {receipts.length === 0 ? (
              <span className="lab-sublabel">Chưa có biên nhận mô phỏng nào.</span>
            ) : (
              receipts.map((r) => (
                <div key={r.mockId} className="lab-receipt-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <span className="lab-badge-sim">{r.status}</span>
                    <span className="lab-sublabel">
                      #{r.index} · {r.payload.rating}★
                    </span>
                  </div>
                  <div style={{ marginTop: 4, fontWeight: 600 }}>{r.payload.title}</div>
                  <div className="lab-sublabel">Seed: {r.seed}</div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
