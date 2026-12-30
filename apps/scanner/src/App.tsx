import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImageUp,
  RotateCcw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  QrScanLock,
  checkCameraEnvironment,
  classifyCameraError,
  decodeQrImageFile,
  listVideoInputs,
  parseTripadvisorQrUrl,
  requestCameraStream,
  stopMediaStream,
  validatePublicScannerUrl,
  type ClassifiedCameraError,
  type ParsedHotelQr,
} from '@scan-core/index';
import { BareArc, CameraDock, LucentHeader } from '@ui-fragma/index';

type ScannerViewState =
  | 'landing'
  | 'requesting'
  | 'scanning'
  | 'handoff'
  | 'confirmed';

export function App() {
  const [view, setView] = useState<ScannerViewState>('landing');
  const [compactHeader, setCompactHeader] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [confirmedHotel, setConfirmedHotel] = useState<ParsedHotelQr | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Camera state
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [activeDeviceIdx, setActiveDeviceIdx] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const scanLockRef = useRef(new QrScanLock());

  const publicUrlCheck = validatePublicScannerUrl(
    import.meta.env.VITE_SCANNER_PUBLIC_URL as string | undefined
  );

  const cleanupCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    abortRef.current?.abort();
    abortRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setHasTorch(false);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setCompactHeader(window.scrollY > 32);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleVisibilityOrHide = () => {
      if (document.visibilityState === 'hidden') {
        cleanupCamera();
        setView((prev) => (prev === 'scanning' || prev === 'requesting' ? 'landing' : prev));
      }
    };
    const handlePageHide = () => {
      cleanupCamera();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handlePageHide);
      cleanupCamera();
    };
  }, [cleanupCamera]);

  const handleDecodedPayload = useCallback(
    (rawPayload: string) => {
      if (!scanLockRef.current.tryAcquire()) return;
      const parsed = parseTripadvisorQrUrl(rawPayload);
      if (!parsed.ok) {
        scanLockRef.current.reset();
        setErrorBanner({
          title: 'Mã QR không hợp lệ',
          description: parsed.message,
        });
        return;
      }

      cleanupCamera();
      setErrorBanner(null);
      setConfirmedHotel(parsed.data);
      setView('confirmed');
    },
    [cleanupCamera]
  );

  const startFrameLoop = useCallback(
    (videoEl: HTMLVideoElement) => {
      if (scanTimerRef.current !== null) {
        window.clearInterval(scanTimerRef.current);
      }

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      type BarcodeDetectorCtor = new (opts: { formats: string[] }) => {
        detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
      };
      const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor })
        .BarcodeDetector;
      const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null;

      scanTimerRef.current = window.setInterval(async () => {
        if (scanLockRef.current.isLocked()) return;
        if (videoEl.readyState < 2 || videoEl.videoWidth === 0) return;

        try {
          if (detector) {
            const codes = await detector.detect(videoEl);
            const value = codes[0]?.rawValue;
            if (value) {
              handleDecodedPayload(value);
              return;
            }
          } else if (ctx) {
            canvas.width = videoEl.videoWidth;
            canvas.height = videoEl.videoHeight;
            ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
            const blob = await new Promise<Blob | null>((resolve) =>
              canvas.toBlob(resolve, 'image/png')
            );
            if (blob) {
              const file = new File([blob], 'frame.png', { type: 'image/png' });
              const decoded = await decodeQrImageFile(file);
              if (decoded) {
                handleDecodedPayload(decoded);
              }
            }
          }
        } catch {
          // frame without QR; continue scanning
        }
      }, 320);
    },
    [handleDecodedPayload]
  );

  const startCamera = useCallback(
    async (deviceId?: string) => {
      cleanupCamera();
      scanLockRef.current.reset();
      setErrorBanner(null);

      const env = checkCameraEnvironment();
      if (!env.supported && env.reason) {
        setErrorBanner({
          title: env.reason.title,
          description: env.reason.description,
        });
        setView('handoff');
        return;
      }

      setView('requesting');
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const stream = await requestCameraStream({
          deviceId,
          signal: controller.signal,
        });
        streamRef.current = stream;

        const devices = await listVideoInputs();
        setVideoDevices(devices);

        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as
          | (MediaTrackCapabilities & { torch?: boolean })
          | undefined;
        setHasTorch(Boolean(caps?.torch));

        if (track) {
          track.addEventListener('ended', () => {
            cleanupCamera();
            setErrorBanner({
              title: 'Kết nối camera đã ngắt',
              description: 'Thiết bị camera vừa bị ngắt. Vui lòng kiểm tra và thử lại.',
            });
            setView('landing');
          });
        }

        setView('scanning');
        requestAnimationFrame(() => {
          const videoEl = videoRef.current;
          if (videoEl && streamRef.current) {
            videoEl.srcObject = streamRef.current;
            void videoEl.play().catch(() => {});
            startFrameLoop(videoEl);
          }
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        const classified: ClassifiedCameraError = classifyCameraError(err);
        setErrorBanner({
          title: classified.title,
          description: classified.description,
        });
        setView(classified.kind === 'NOT_FOUND' ? 'handoff' : 'landing');
      }
    },
    [cleanupCamera, startFrameLoop]
  );

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setHasTorch(false);
    }
  };

  const handleSwitchCamera = () => {
    if (videoDevices.length <= 1) return;
    const nextIdx = (activeDeviceIdx + 1) % videoDevices.length;
    setActiveDeviceIdx(nextIdx);
    const nextDevice = videoDevices[nextIdx];
    if (nextDevice) {
      void startCamera(nextDevice.deviceId);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorBanner(null);
    scanLockRef.current.reset();
    try {
      const text = await decodeQrImageFile(file);
      handleDecodedPayload(text);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không đọc được mã QR từ ảnh đã chọn.';
      setErrorBanner({
        title: 'Không giải mã được ảnh QR',
        description: msg,
      });
    }
  };

  const handleReset = () => {
    cleanupCamera();
    scanLockRef.current.reset();
    setConfirmedHotel(null);
    setErrorBanner(null);
    setView('landing');
  };

  const handleCopyHandoff = async () => {
    if (!publicUrlCheck.ok) return;
    try {
      await navigator.clipboard.writeText(publicUrlCheck.url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="ha-page-bg">
      <LucentHeader
        title="Hotel Assistant"
        compact={compactHeader}
        helpOpen={helpOpen}
        onHelpToggle={() => setHelpOpen((prev) => !prev)}
        onHelpClose={() => setHelpOpen(false)}
        helpContent={
          <div>
            <strong>Quyền camera &amp; bảo mật</strong>
            <p style={{ margin: '8px 0 0' }}>
              Ứng dụng chỉ bật camera sau khi bạn bấm <em>Bắt đầu quét</em>, không lưu
              hình ảnh và chỉ xác nhận các liên kết đánh giá Tripadvisor hợp lệ.
            </p>
          </div>
        }
      />

      <main className="scanner-container">
        <div className="scanner-grid">
          <section className="scanner-copy">
            <span className="scanner-eyebrow">
              <ShieldCheck size={15} aria-hidden="true" />
              Xác minh cục bộ · Không đăng nhập
            </span>

            <h1 className="scanner-h1">Quét mã QR khách sạn</h1>
            <p className="scanner-lead">
              Hướng camera vào mã QR tại quầy lễ tân hoặc nạp ảnh QR có sẵn để xác
              minh đúng khách sạn trước khi mở trang đánh giá.
            </p>

            {errorBanner ? (
              <div className="scanner-alert" role="alert">
                <strong>{errorBanner.title}</strong>
                <span>{errorBanner.description}</span>
              </div>
            ) : null}

            <div className="scanner-actions">
              {view === 'requesting' ? (
                <button
                  type="button"
                  className="ha-btn ha-btn-secondary"
                  onClick={handleReset}
                >
                  Hủy chờ camera
                </button>
              ) : view !== 'confirmed' ? (
                <button
                  type="button"
                  className="ha-btn ha-btn-primary"
                  onClick={() => void startCamera()}
                >
                  <Camera size={18} aria-hidden="true" />
                  <span>{view === 'handoff' ? 'Kiểm tra lại camera' : 'Bắt đầu quét'}</span>
                </button>
              ) : null}

              <button
                type="button"
                className="ha-btn ha-btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImageUp size={18} aria-hidden="true" />
                <span>Nạp ảnh QR</span>
              </button>

              {view !== 'handoff' ? (
                <button
                  type="button"
                  className="ha-btn ha-btn-secondary"
                  onClick={() => {
                    cleanupCamera();
                    setView('handoff');
                  }}
                >
                  <Smartphone size={18} aria-hidden="true" />
                  <span>Dùng điện thoại</span>
                </button>
              ) : null}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".png,.jpg,.jpeg,.gif,.webp"
              style={{ display: 'none' }}
              aria-label="Nạp ảnh QR"
              onChange={(e) => void handleFileChange(e)}
            />
          </section>

          <section className="scanner-stage" aria-live="polite">
            {view === 'landing' ? (
              <div className="scanner-reticle-box">
                <div className="scanner-reticle-frame" aria-hidden="true">
                  <span className="scanner-corner scanner-corner-tl" />
                  <span className="scanner-corner scanner-corner-tr" />
                  <span className="scanner-corner scanner-corner-bl" />
                  <span className="scanner-corner scanner-corner-br" />
                  <Camera size={40} color="#08634F" strokeWidth={1.75} />
                </div>
                <p style={{ margin: 0, fontSize: 15, color: 'var(--ha-ink-muted)' }}>
                  Nhấn <strong>Bắt đầu quét</strong> để cấp quyền camera, hoặc chọn{' '}
                  <strong>Nạp ảnh QR</strong>.
                </p>
              </div>
            ) : null}

            {view === 'requesting' ? (
              <div className="scanner-reticle-box">
                <BareArc label="Đang xin quyền và khởi động camera..." size="lg" />
              </div>
            ) : null}

            {view === 'scanning' ? (
              <div>
                <div className="scanner-video-box">
                  <video
                    ref={videoRef}
                    className="scanner-video"
                    playsInline
                    muted
                    autoPlay
                  />
                  <div className="scanner-video-overlay">
                    <div className="scanner-reticle-frame" aria-hidden="true">
                      <span className="scanner-corner scanner-corner-tl" />
                      <span className="scanner-corner scanner-corner-tr" />
                      <span className="scanner-corner scanner-corner-bl" />
                      <span className="scanner-corner scanner-corner-br" />
                    </div>
                  </div>
                </div>
                <div className="scanner-dock-anchor">
                  <CameraDock
                    hasTorch={hasTorch}
                    torchOn={torchOn}
                    onToggleTorch={() => void handleToggleTorch()}
                    canSwitchCamera={videoDevices.length > 1}
                    onSwitchCamera={handleSwitchCamera}
                    onClose={handleReset}
                  />
                </div>
              </div>
            ) : null}

            {view === 'handoff' ? (
              <div className="scanner-handoff-card">
                <h2 style={{ margin: 0, fontSize: 22 }}>Tiếp tục trên điện thoại</h2>
                {publicUrlCheck.ok ? (
                  <>
                    <div className="scanner-qr-plate">
                      <QRCodeSVG
                        value={publicUrlCheck.url}
                        size={240}
                        bgColor="#FFFFFF"
                        fgColor="#102C2A"
                        marginSize={4}
                      />
                    </div>
                    <p style={{ margin: 0, fontSize: 14, color: 'var(--ha-ink-muted)' }}>
                      Quét mã QR bằng camera điện thoại để mở trình quét qua HTTPS.
                    </p>
                    <div className="scanner-url-preview">{publicUrlCheck.url}</div>
                    <div className="scanner-actions">
                      <button
                        type="button"
                        className="ha-btn ha-btn-primary"
                        onClick={() => void handleCopyHandoff()}
                      >
                        <Copy size={18} aria-hidden="true" />
                        <span>{copiedLink ? 'Đã sao chép' : 'Sao chép liên kết'}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="scanner-alert" role="status" style={{ textAlign: 'left' }}>
                    <strong>Chưa cấu hình URL HTTPS công khai</strong>
                    <span>
                      {publicUrlCheck.reason} Không tạo mã QR trỏ về localhost hoặc IP
                      nội bộ.
                    </span>
                  </div>
                )}
              </div>
            ) : null}

            {view === 'confirmed' && confirmedHotel ? (
              <div className="scanner-confirmed-card">
                <span className="scanner-meta-pill">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  Đã xác minh · g{confirmedHotel.geoId} · d{confirmedHotel.detailId}
                </span>
                <h2 className="scanner-hotel-name">{confirmedHotel.hotelName}</h2>
                <p className="scanner-hotel-sub">
                  {confirmedHotel.city} · {confirmedHotel.host}
                </p>
                <div className="scanner-url-preview">{confirmedHotel.canonicalUrl}</div>
                <div className="scanner-actions">
                  <a
                    href={confirmedHotel.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ha-btn ha-btn-primary"
                  >
                    <ExternalLink size={18} aria-hidden="true" />
                    <span>Mở Tripadvisor</span>
                  </a>
                  <button
                    type="button"
                    className="ha-btn ha-btn-secondary"
                    onClick={handleReset}
                  >
                    <RotateCcw size={18} aria-hidden="true" />
                    <span>Quét lại</span>
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}
