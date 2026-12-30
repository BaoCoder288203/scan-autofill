export type CameraErrorKind =
  | 'INSECURE_CONTEXT'
  | 'UNSUPPORTED_BROWSER'
  | 'NOT_FOUND'
  | 'NOT_ALLOWED'
  | 'NOT_READABLE'
  | 'OVERCONSTRAINED'
  | 'ABORTED'
  | 'UNKNOWN';

export interface ClassifiedCameraError {
  kind: CameraErrorKind;
  title: string;
  description: string;
  actionLabel: string;
}

export interface CameraEnvironmentStatus {
  supported: boolean;
  secureContext: boolean;
  hasMediaDevices: boolean;
  reason?: ClassifiedCameraError;
}

export function checkCameraEnvironment(): CameraEnvironmentStatus {
  if (typeof window === 'undefined') {
    return {
      supported: false,
      secureContext: false,
      hasMediaDevices: false,
    };
  }

  const secureContext = Boolean(window.isSecureContext);
  const hasMediaDevices = Boolean(
    typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
  );

  if (!secureContext) {
    return {
      supported: false,
      secureContext: false,
      hasMediaDevices,
      reason: {
        kind: 'INSECURE_CONTEXT',
        title: 'Cần kết nối bảo mật HTTPS',
        description:
          'Trình duyệt chỉ cho phép bật camera qua HTTPS hoặc localhost. Hãy mở trang bằng HTTPS hoặc chuyển sang điện thoại.',
        actionLabel: 'Dùng điện thoại',
      },
    };
  }

  if (!hasMediaDevices) {
    return {
      supported: false,
      secureContext: true,
      hasMediaDevices: false,
      reason: {
        kind: 'UNSUPPORTED_BROWSER',
        title: 'Trình duyệt chưa hỗ trợ camera',
        description:
          'Hãy mở bằng Chrome, Safari hoặc Edge phiên bản mới để quét trực tiếp, hoặc nạp ảnh QR có sẵn.',
        actionLabel: 'Nạp ảnh QR',
      },
    };
  }

  return {
    supported: true,
    secureContext: true,
    hasMediaDevices: true,
  };
}

export function classifyCameraError(error: unknown): ClassifiedCameraError {
  let name = '';
  let message = '';

  if (typeof error === 'string') {
    message = error;
  } else if (error && typeof error === 'object') {
    const record = error as { name?: unknown; message?: unknown };
    name = typeof record.name === 'string' ? record.name : '';
    message = typeof record.message === 'string' ? record.message : String(error);
  }

  const combined = `${name} ${message}`.toLowerCase();

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    combined.includes('notallowederror') ||
    combined.includes('permission denied') ||
    combined.includes('permission dismissed')
  ) {
    return {
      kind: 'NOT_ALLOWED',
      title: 'Quyền camera đang bị chặn',
      description:
        'Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép Camera, kiểm tra cài đặt quyền của hệ điều hành rồi thử lại.',
      actionLabel: 'Thử lại',
    };
  }

  if (
    name === 'NotFoundError' ||
    name === 'DevicesNotFoundError' ||
    combined.includes('notfounderror') ||
    combined.includes('requested device not found') ||
    combined.includes('no camera') ||
    combined.includes('not found')
  ) {
    return {
      kind: 'NOT_FOUND',
      title: 'Không tìm thấy camera',
      description:
        'Thiết bị hiện chưa có webcam khả dụng. Bạn có thể cắm webcam và kiểm tra lại, nạp ảnh QR, hoặc tiếp tục trên điện thoại.',
      actionLabel: 'Kiểm tra lại camera',
    };
  }

  if (
    name === 'NotReadableError' ||
    name === 'TrackStartError' ||
    combined.includes('notreadableerror') ||
    combined.includes('could not start video source') ||
    combined.includes('device in use') ||
    combined.includes('already in use')
  ) {
    return {
      kind: 'NOT_READABLE',
      title: 'Camera đang được ứng dụng khác sử dụng',
      description:
        'Hãy đóng Zoom, Meet hoặc ứng dụng khác đang giữ camera, chọn thiết bị khác rồi thử lại.',
      actionLabel: 'Thử lại',
    };
  }

  if (
    name === 'OverconstrainedError' ||
    name === 'ConstraintNotSatisfiedError' ||
    combined.includes('overconstrainederror')
  ) {
    return {
      kind: 'OVERCONSTRAINED',
      title: 'Thông số camera không tương thích',
      description:
        'Thiết bị không hỗ trợ cấu hình camera ưu tiên. Hệ thống sẽ thử dùng camera mặc định.',
      actionLabel: 'Dùng camera mặc định',
    };
  }

  if (name === 'AbortError' || combined.includes('aborterror')) {
    return {
      kind: 'ABORTED',
      title: 'Đã hủy khởi động camera',
      description: 'Quá trình mở camera đã bị dừng trước khi hoàn tất.',
      actionLabel: 'Thử lại',
    };
  }

  return {
    kind: 'UNKNOWN',
    title: 'Không thể khởi động camera',
    description:
      message || 'Đã xảy ra sự cố khi kết nối camera. Hãy thử lại hoặc nạp ảnh QR.',
    actionLabel: 'Thử lại',
  };
}

export async function listVideoInputs(): Promise<MediaDeviceInfo[]> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.enumerateDevices !== 'function'
  ) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput');
  } catch {
    return [];
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // ignore track stop failures
    }
  }
}

export interface RequestCameraOptions {
  deviceId?: string;
  signal?: AbortSignal;
}

export async function requestCameraStream(
  options: RequestCameraOptions = {}
): Promise<MediaStream> {
  const env = checkCameraEnvironment();
  if (!env.supported) {
    throw new Error(env.reason?.title || 'Camera không khả dụng');
  }

  const constraints: MediaStreamConstraints = {
    audio: false,
    video: options.deviceId
      ? { deviceId: { exact: options.deviceId } }
      : { facingMode: { ideal: 'environment' } },
  };

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    const classified = classifyCameraError(err);
    if (classified.kind === 'OVERCONSTRAINED') {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: true,
      });
    } else {
      throw err;
    }
  }

  if (options.signal?.aborted) {
    stopMediaStream(stream);
    const abortErr = new Error('Camera request aborted');
    abortErr.name = 'AbortError';
    throw abortErr;
  }

  return stream;
}
