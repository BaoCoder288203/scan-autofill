export interface BareArcProps {
  label: string;
  value?: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'danger';
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', number> = {
  sm: 20,
  md: 28,
  lg: 40,
};

export function BareArc({
  label,
  value,
  max,
  size = 'md',
  tone = 'default',
}: BareArcProps) {
  const px = SIZE_PX[size];
  const isDeterminate =
    typeof value === 'number' && typeof max === 'number' && max > 0;

  if (isDeterminate) {
    const ratio = Math.max(0, Math.min(1, value / max));
    const stroke = size === 'sm' ? 3 : 4;
    const radius = (px - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - ratio);

    return (
      <div
        className="ha-bare-arc"
        role="status"
        aria-live="polite"
        data-tone={tone}
      >
        <svg
          className="ha-bare-arc-svg"
          width={px}
          height={px}
          viewBox={`0 0 ${px} ${px}`}
          aria-hidden="true"
        >
          <circle
            className="ha-bare-arc-track"
            cx={px / 2}
            cy={px / 2}
            r={radius}
            strokeWidth={stroke}
          />
          <circle
            className="ha-bare-arc-fill"
            cx={px / 2}
            cy={px / 2}
            r={radius}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="ha-bare-arc-label">{label}</span>
      </div>
    );
  }

  const borderWidth = size === 'sm' ? 3 : size === 'md' ? 3.5 : 4.5;

  return (
    <div
      className="ha-bare-arc"
      role="status"
      aria-live="polite"
      data-tone={tone}
    >
      <span
        className="ha-bare-arc-spinner"
        aria-hidden="true"
        style={{
          width: px,
          height: px,
          borderWidth,
        }}
      />
      <span className="ha-bare-arc-label">{label}</span>
    </div>
  );
}
