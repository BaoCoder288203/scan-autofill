import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';

export interface StudioShellProps {
  inspectorTitle: string;
  inspectorOpen: boolean;
  onInspectorOpenChange: (open: boolean) => void;
  inspector: ReactNode;
  children: ReactNode;
  mobileTriggerLabel?: string;
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true;
    }
    return window.matchMedia('(min-width: 1024px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isDesktop;
}

export function StudioShell({
  inspectorTitle,
  inspectorOpen,
  onInspectorOpenChange,
  inspector,
  children,
  mobileTriggerLabel = 'Công cụ',
}: StudioShellProps) {
  const isDesktop = useIsDesktop();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (isDesktop || !inspectorOpen) return;

    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onInspectorOpenChange(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, inspectorOpen, onInspectorOpenChange]);

  return (
    <div className="ha-studio-shell">
      <div className="ha-studio-toolbar-row">
        <button
          ref={triggerRef}
          type="button"
          className="ha-btn ha-btn-secondary"
          aria-pressed={inspectorOpen}
          onClick={() => onInspectorOpenChange(!inspectorOpen)}
        >
          <SlidersHorizontal size={18} aria-hidden="true" />
          <span>{isDesktop ? (inspectorOpen ? 'Ẩn công cụ' : mobileTriggerLabel) : mobileTriggerLabel}</span>
        </button>
      </div>

      <div
        className="ha-studio-grid"
        data-inspector-open={isDesktop && inspectorOpen ? 'true' : 'false'}
      >
        <main className="ha-studio-main">{children}</main>

        {isDesktop && inspectorOpen ? (
          <aside className="ha-studio-inspector-desktop" aria-label={inspectorTitle}>
            {inspector}
          </aside>
        ) : null}
      </div>

      {!isDesktop && inspectorOpen ? (
        <div
          className="ha-studio-sheet-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onInspectorOpenChange(false);
              triggerRef.current?.focus();
            }
          }}
        >
          <section
            className="ha-studio-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={inspectorTitle}
          >
            <div className="ha-studio-sheet-header">
              <strong style={{ fontSize: 16 }}>{inspectorTitle}</strong>
              <button
                ref={closeBtnRef}
                type="button"
                className="ha-icon-btn"
                aria-label="Đóng công cụ"
                onClick={() => {
                  onInspectorOpenChange(false);
                  triggerRef.current?.focus();
                }}
              >
                <X size={20} />
              </button>
            </div>
            {inspector}
          </section>
        </div>
      ) : null}
    </div>
  );
}
