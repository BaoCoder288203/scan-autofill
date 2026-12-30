export interface StatusBannerProps {
  text?: string;
}

export function StatusBanner({
  text = 'MÔ PHỎNG LOCAL · KHÔNG ĐĂNG THẬT',
}: StatusBannerProps) {
  return (
    <div className="ha-status-banner" role="note">
      {text}
    </div>
  );
}
