import { Flashlight, FlashlightOff, RefreshCw, X } from 'lucide-react';

export interface CameraDockProps {
  hasTorch: boolean;
  torchOn: boolean;
  onToggleTorch?: () => void;
  canSwitchCamera: boolean;
  onSwitchCamera?: () => void;
  onClose: () => void;
  disabled?: boolean;
}

export function CameraDock({
  hasTorch,
  torchOn,
  onToggleTorch,
  canSwitchCamera,
  onSwitchCamera,
  onClose,
  disabled = false,
}: CameraDockProps) {
  return (
    <div className="ha-camera-dock" role="toolbar" aria-label="Điều khiển camera">
      {hasTorch && onToggleTorch ? (
        <button
          type="button"
          className="ha-cam-btn"
          aria-pressed={torchOn}
          aria-label={torchOn ? 'Tắt đèn flash' : 'Bật đèn flash'}
          disabled={disabled}
          onClick={onToggleTorch}
        >
          {torchOn ? <FlashlightOff size={20} /> : <Flashlight size={20} />}
          <span>Đèn</span>
        </button>
      ) : null}

      {canSwitchCamera && onSwitchCamera ? (
        <button
          type="button"
          className="ha-cam-btn"
          aria-label="Đổi camera"
          disabled={disabled}
          onClick={onSwitchCamera}
        >
          <RefreshCw size={20} />
          <span>Đổi cam</span>
        </button>
      ) : null}

      <button
        type="button"
        className="ha-cam-btn"
        aria-label="Đóng camera"
        onClick={onClose}
      >
        <X size={20} />
        <span>Đóng</span>
      </button>
    </div>
  );
}
