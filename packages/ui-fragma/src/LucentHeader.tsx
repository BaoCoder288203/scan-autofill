import { useEffect, useRef, type ReactNode } from 'react';
import { HelpCircle, QrCode, X } from 'lucide-react';

export interface LucentHeaderProps {
  title: string;
  compact?: boolean;
  helpOpen?: boolean;
  onHelpToggle?: () => void;
  onHelpClose?: () => void;
  helpContent?: ReactNode;
  brandIcon?: ReactNode;
  rightSlot?: ReactNode;
  helpLabel?: string;
}

export function LucentHeader({
  title,
  compact = false,
  helpOpen = false,
  onHelpToggle,
  onHelpClose,
  helpContent,
  brandIcon,
  rightSlot,
  helpLabel = 'Hướng dẫn quyền camera',
}: LucentHeaderProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(helpOpen);

  useEffect(() => {
    if (!helpOpen) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
      }
      wasOpenRef.current = false;
      return;
    }

    wasOpenRef.current = true;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (onHelpClose) {
          onHelpClose();
        } else {
          onHelpToggle?.();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [helpOpen, onHelpClose, onHelpToggle]);

  return (
    <div className="ha-header-wrap">
      <header className="ha-lucent-header" data-compact={compact ? 'true' : 'false'}>
        <div className="ha-lucent-brand">
          <span className="ha-lucent-icon" aria-hidden="true">
            {brandIcon ?? <QrCode size={18} strokeWidth={2.2} />}
          </span>
          <span className="ha-lucent-title">{title}</span>
        </div>

        <div className="ha-lucent-actions">
          {rightSlot}
          {helpContent && onHelpToggle ? (
            <button
              ref={triggerRef}
              type="button"
              className="ha-icon-btn"
              aria-expanded={helpOpen}
              aria-label={helpLabel}
              onClick={onHelpToggle}
            >
              {helpOpen ? <X size={18} /> : <HelpCircle size={18} />}
            </button>
          ) : null}
        </div>
      </header>

      {helpOpen && helpContent ? (
        <div
          className="ha-help-popover"
          role="dialog"
          aria-label={helpLabel}
        >
          {helpContent}
        </div>
      ) : null}
    </div>
  );
}
