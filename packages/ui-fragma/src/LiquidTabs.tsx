import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

export interface LiquidTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
}

export interface LiquidTabsProps {
  items: LiquidTabItem[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}

export function LiquidTabs({ items, value, onChange, ariaLabel }: LiquidTabsProps) {
  const navRef = useRef<HTMLDivElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [dragging, setDragging] = useState(false);
  const [dragSlot, setDragSlot] = useState<number | null>(null);
  const activePointerId = useRef<number | null>(null);

  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.id === value)
  );
  const currentSlot = dragSlot ?? selectedIndex;

  const computeSlotFromClientX = (clientX: number): number => {
    const el = navRef.current;
    if (!el || items.length === 0) return selectedIndex;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return selectedIndex;
    const ratio = (clientX - rect.left) / rect.width;
    const raw = Math.floor(ratio * items.length);
    return Math.max(0, Math.min(items.length - 1, raw));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    setDragging(true);
    setDragSlot(computeSlotFromClientX(e.clientX));
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging || activePointerId.current !== e.pointerId) return;
    setDragSlot(computeSlotFromClientX(e.clientX));
  };

  const finishDrag = (e: PointerEvent<HTMLDivElement>, commit: boolean) => {
    if (activePointerId.current !== e.pointerId) return;
    const targetSlot = commit ? computeSlotFromClientX(e.clientX) : selectedIndex;
    activePointerId.current = null;
    setDragging(false);
    setDragSlot(null);
    if (commit) {
      const target = items[targetSlot];
      if (target && target.id !== value) {
        onChange(target.id);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (items.length === 0) return;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % items.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = items.length - 1;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const target = items[nextIndex];
      if (target) {
        onChange(target.id);
        buttonRefs.current[nextIndex]?.focus();
      }
    }
  };

  const style = {
    '--tab-count': String(Math.max(1, items.length)),
    '--slot': String(currentSlot),
  } as CSSProperties;

  return (
    <div
      ref={navRef}
      role="tablist"
      aria-label={ariaLabel}
      className="ha-liquid-tabs"
      data-dragging={dragging ? 'true' : 'false'}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, true)}
      onPointerCancel={(e) => finishDrag(e, false)}
      onLostPointerCapture={() => {
        activePointerId.current = null;
        setDragging(false);
        setDragSlot(null);
      }}
    >
      <span className="ha-liquid-lens" aria-hidden="true" />
      {items.map((item, idx) => {
        const selected = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            className="ha-liquid-tab"
            onKeyDown={(e) => handleKeyDown(e, idx)}
            onClick={(e) => {
              // Keyboard/screen-reader click (detail === 0) or direct click
              if (e.detail === 0 || !dragging) {
                onChange(item.id);
              }
            }}
          >
            {item.icon ? (
              <span className="ha-liquid-tab-icon" aria-hidden="true">
                {item.icon}
              </span>
            ) : null}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
