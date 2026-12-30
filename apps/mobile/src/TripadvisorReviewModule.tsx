/* eslint-disable react-refresh/only-export-components */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ComponentType,
  type Ref,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import {
  ALLOWED_TRIPADVISOR_HOSTS,
  parseTripadvisorQrUrl,
  type ParsedHotelQr,
} from '@scan-core/parser';

interface NativeWebViewHandle {
  injectJavaScript: (script: string) => void;
}

interface ShouldStartLoadRequest {
  url: string;
}

const TypedWebView = WebView as unknown as ComponentType<{
  key?: number;
  ref?: Ref<NativeWebViewHandle>;
  source: { uri: string };
  sharedCookiesEnabled?: boolean;
  thirdPartyCookiesEnabled?: boolean;
  domStorageEnabled?: boolean;
  javaScriptEnabled?: boolean;
  cacheEnabled?: boolean;
  incognito?: boolean;
  setSupportMultipleWindows?: boolean;
  onShouldStartLoadWithRequest?: (req: ShouldStartLoadRequest) => boolean;
  onLoadEnd?: (e: { nativeEvent: { url: string } }) => void;
  onNavigationStateChange?: (nav: { loading: boolean; url: string }) => void;
  onMessage?: (event: WebViewMessageEvent) => void;
  onError?: () => void;
  onHttpError?: (e: { nativeEvent: { statusCode: number } }) => void;
  onContentProcessDidTerminate?: () => void;
}>;

// ---------------------------------------------------------------------------
// Constants & Verbatim Copy (Sections 01-04 & Parts B-C)
// ---------------------------------------------------------------------------

export const COMMITMENT_VERSION = 'tripadvisor-hotel-v2-2026';

export const TRIPADVISOR_HOTEL_COMMITMENT =
  'Tôi chứng nhận rằng đánh giá này được dựa trên trải nghiệm riêng của tôi và là ý kiến chân thực của tôi về khách sạn này và rằng tôi không có mối quan hệ cá nhân hay kinh doanh nào với cơ sở này và không được cơ sở này tặng bất kỳ khoản khuyến khích hay thanh toán nào để viết đánh giá này. Tôi hiểu rằng Tripadvisor có chính sách không khoan nhượng đối với đánh giá giả mạo.';

export const POPUP_USED_TITLE = 'Mã QR đã được sử dụng';
export const POPUP_USED_BODY =
  'Mã QR này đã được sử dụng trước đó. Vui lòng đăng nhập bằng tài khoản khác hoặc quét mã QR mới để tiếp tục.';

export const MSG_CHECKING_SESSION = 'Đang kiểm tra phiên Tripadvisor…';
export const MSG_CHECKING_QR = 'Đang kiểm tra mã QR…';
export const MSG_RECHECKING = 'Đang kiểm tra lại…';
export const MSG_SUBMITTING = 'Đang gửi đánh giá…';
export const MSG_LOGGING_OUT = 'Đang đăng xuất Tripadvisor…';
export const MSG_EXTERNAL_AUTH_UNVERIFIED =
  'Chưa xác nhận được đăng nhập trong ứng dụng. Vui lòng thử phương thức khác trên Tripadvisor.';
export const MSG_LOGOUT_UNVERIFIED =
  'Chưa thể xác nhận đăng xuất trên Tripadvisor. Form đã được khóa để bảo vệ phiên.';
export const MSG_COMMITMENT_MISMATCH =
  'Chưa thể xác minh cam kết trên Tripadvisor. Đánh giá chưa được gửi.';
export const MSG_RECEIVED = 'Tripadvisor đã nhận đánh giá của bạn.';
export const MSG_RECEIVED_PENDING_MODERATION =
  'Tripadvisor đã nhận đánh giá của bạn và đang xét duyệt.';
export const MSG_UNKNOWN_RESULT =
  'Chưa xác định được kết quả gửi. Hãy kiểm tra tài khoản Tripadvisor trước khi gửi lại.';

export const CHECK_TIMEOUT_MS = 15_000;
export const MIN_REVIEW_TEXT_LENGTH = 25;
export const MAX_REVIEW_TITLE_LENGTH = 120;
export const MAX_LOGIN_RETURN_REDIRECTS = 2;

export const RATING_LABELS: Record<number, string> = {
  1: 'Rất tệ',
  2: 'Tệ',
  3: 'Bình thường',
  4: 'Tốt',
  5: 'Tuyệt vời',
};

export const TRIP_TYPE_OPTIONS = [
  { value: 'BUSINESS', label: 'Khách công tác' },
  { value: 'COUPLES', label: 'Cặp đôi' },
  { value: 'FAMILY', label: 'Gia đình' },
  { value: 'FRIENDS', label: 'Bạn bè' },
  { value: 'SOLO', label: 'Một mình' },
] as const;

export type TripTypeValue = (typeof TRIP_TYPE_OPTIONS)[number]['value'];

export type BlockedCause =
  | 'CODE_USED'
  | 'ALREADY_REVIEWED'
  | 'THANK_YOU_BEFORE_SEND';

export type AuthStatus = 'AUTHENTICATED' | 'UNAUTHENTICATED' | 'AUTH_UNKNOWN';

export type PageClassification =
  | 'READY'
  | 'LOGIN_REQUIRED'
  | 'CAPTCHA_OR_CHALLENGE'
  | 'AUTH_UNKNOWN'
  | 'CODE_USED'
  | 'ALREADY_REVIEWED'
  | 'THANK_YOU_BEFORE_SEND'
  | 'RECEIVED'
  | 'SIGNED_OUT'
  | 'UNRECOGNIZED';

export interface ReviewDraft {
  rating: number | null;
  travelDate: string;
  tripType: TripTypeValue | null;
  reviewText: string;
  reviewTitle: string;
  attachPhotosInWebView: boolean;
}

export interface ValidationErrors {
  rating?: string;
  travelDate?: string;
  tripType?: string;
  reviewText?: string;
  reviewTitle?: string;
}

export interface PendingSubmitRecord {
  submitAttemptId: string;
  accountKey: string;
  hotelKey: string;
  draftFingerprint: string;
  commitmentFp: string;
  granted: boolean;
  clicked: boolean;
}

export interface DomClassificationInput {
  url: string;
  expectedGeoId: string;
  expectedDetailId: string;
  bodyText: string;
  authStatus?: AuthStatus;
  hasPasswordOrLoginForm: boolean;
  hasCaptcha: boolean;
  matchingFormCount: number;
  hasReviewText: boolean;
  hasReviewTitle: boolean;
  hasSubmitButton: boolean;
  submitDispatched: boolean;
}

export interface WebViewBridgeMessage {
  type:
    | 'PAGE_STATUS'
    | 'EXTERNAL_AUTH_PAGE'
    | 'NEEDS_USER_ACTION'
    | 'SUBMIT_DISPATCHED'
    | 'ERROR';
  scanId: string;
  checkAttemptId: string;
  submitAttemptId?: string;
  status?: PageClassification;
  authStatus?: AuthStatus;
  origin?: string;
  pathname?: string;
  accountId?: string;
  accountName?: string;
  field?: string;
  message?: string;
  isPendingModeration?: boolean;
}

// ---------------------------------------------------------------------------
// Fragma UI Crisp Vector Icons & BareArc (react-native-svg, zero emoji)
// ---------------------------------------------------------------------------

function QrGlyphSvg({ size = 20, color = '#08634F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="14" y="3" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="3" y="14" width="7" height="7" rx="1.5" stroke={color} strokeWidth={1.8} />
      <Rect x="14" y="14" width="3" height="3" rx="0.6" fill={color} />
      <Rect x="18.5" y="14" width="2.5" height="2.5" rx="0.5" fill={color} />
      <Rect x="14" y="18.5" width="2.5" height="2.5" rx="0.5" fill={color} />
      <Rect x="18" y="18" width="3" height="3" rx="0.6" fill={color} />
    </Svg>
  );
}

function ShieldCheckSvg({ size = 15, color = '#08634F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="9 12 11 14 15 10"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CameraSvg({ size = 20, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="13" r="3.2" stroke={color} strokeWidth={1.85} />
    </Svg>
  );
}

function FlashSvg({
  size = 18,
  color = '#FFFFFF',
  off = false,
}: {
  size?: number;
  color?: string;
  off?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"
        stroke={color}
        strokeWidth={1.85}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {off ? (
        <Line x1="3" y1="3" x2="21" y2="21" stroke={color} strokeWidth={1.85} strokeLinecap="round" />
      ) : null}
    </Svg>
  );
}

function RefreshSvg({ size = 18, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="3 3 3 8 8 8"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="16 16 21 16 21 21"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CloseSvg({ size = 18, color = '#102C2A' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="18" y1="6" x2="6" y2="18" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1="6" y1="6" x2="18" y2="18" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function HelpSvg({ size = 18, color = '#102C2A' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={1.8} />
      <Path
        d="M9.3 9.3a2.8 2.8 0 0 1 5.3 1c0 1.8-2.6 2.3-2.6 3.7"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Circle cx="12" cy="17.3" r="0.9" fill={color} />
    </Svg>
  );
}

function UserCheckSvg({ size = 15, color = '#08634F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx="9" cy="7" r="4" stroke={color} strokeWidth={2} />
      <Polyline
        points="16 11 18 13 22 9"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function LogOutSvg({ size = 16, color = '#B42318' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Polyline
        points="16 17 21 12 16 7"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Line x1="21" y1="12" x2="9" y2="12" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ArrowLeftSvg({ size = 18, color = '#102C2A' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="19" y1="12" x2="5" y2="12" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Polyline
        points="12 19 5 12 12 5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CheckSvg({ size = 13, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline
        points="20 6 9 17 4 12"
        stroke={color}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function SendSvg({ size = 17, color = '#FFFFFF' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Line x1="22" y1="2" x2="11" y2="13" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path
        d="M22 2L15 22l-4-9-9-4 20-7z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ImagePlusSvg({ size = 18, color = '#08634F' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Rect x="3" y="3" width="18" height="18" rx="3" stroke={color} strokeWidth={1.8} />
      <Circle cx="8.5" cy="8.5" r="1.5" fill={color} />
      <Polyline
        points="21 15 16 10 5 21"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AlertCircleSvg({ size = 20, color = '#B42318' }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9.5" stroke={color} strokeWidth={1.9} />
      <Line x1="12" y1="8" x2="12" y2="12.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx="12" cy="16.2" r="1" fill={color} />
    </Svg>
  );
}

/**
 * Fragma UI BareArc: Quarter-arc on subtle track, respects reduced motion, no fake %.
 */
function BareArcLoader({
  label,
  size = 38,
}: {
  label: string;
  size?: number;
}) {
  const spin = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      spin.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 950,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      })
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, spin]);

  const stroke = 3.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const quarter = c * 0.27;
  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <View style={styles.bareArcWrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <Animated.View style={{ width: size, height: size, transform: [{ rotate }] }}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="rgba(8, 99, 79, 0.14)"
            strokeWidth={stroke}
            fill="none"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="#08634F"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${quarter} ${c}`}
            fill="none"
          />
        </Svg>
      </Animated.View>
      <Text style={styles.bareArcLabel}>{label}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Pure Helpers (Exported for Vitest; single-module architecture)
// ---------------------------------------------------------------------------

export function normalizeText(input: string): string {
  return input
    .normalize('NFC')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function createEmptyDraft(): ReviewDraft {
  return {
    rating: null,
    travelDate: '',
    tripType: null,
    reviewText: '',
    reviewTitle: '',
    attachPhotosInWebView: false,
  };
}

export function getRecentTravelMonths(
  referenceDate: Date = new Date(),
  count = 12
): Array<{ value: string; label: string }> {
  const result: Array<{ value: string; label: string }> = [];
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(year, month - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    result.push({
      value: `${yyyy}-${mm}`,
      label: `Tháng ${d.getMonth() + 1} ${yyyy}`,
    });
  }
  return result;
}

export function validateReviewDraft(draft: ReviewDraft): ValidationErrors {
  const errors: ValidationErrors = {};
  if (!draft.rating || draft.rating < 1 || draft.rating > 5) {
    errors.rating = 'Vui lòng chọn mức xếp hạng từ 1 đến 5 bong bóng.';
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.travelDate)) {
    errors.travelDate = 'Vui lòng chọn tháng và năm lưu trú.';
  }
  if (!draft.tripType) {
    errors.tripType = 'Vui lòng chọn nhóm đi cùng.';
  }
  const textLen = draft.reviewText.trim().length;
  if (textLen < MIN_REVIEW_TEXT_LENGTH) {
    errors.reviewText = `Nội dung đánh giá cần tối thiểu ${MIN_REVIEW_TEXT_LENGTH} ký tự (hiện tại ${textLen}).`;
  }
  if (!draft.reviewTitle.trim()) {
    errors.reviewTitle = 'Vui lòng nhập tiêu đề đánh giá.';
  } else if (draft.reviewTitle.length > MAX_REVIEW_TITLE_LENGTH) {
    errors.reviewTitle = `Tiêu đề tối đa ${MAX_REVIEW_TITLE_LENGTH} ký tự (hiện tại ${draft.reviewTitle.length}).`;
  }
  return errors;
}

export function createDraftFingerprint(draft: ReviewDraft): string {
  return JSON.stringify({
    rating: draft.rating,
    travelDate: draft.travelDate,
    tripType: draft.tripType,
    reviewText: draft.reviewText,
    reviewTitle: draft.reviewTitle,
    attachPhotosInWebView: draft.attachPhotosInWebView,
  });
}

export function createCommitmentFingerprint(params: {
  draft: ReviewDraft;
  accountKey: string;
  hotelKey: string;
}): string {
  return [
    COMMITMENT_VERSION,
    params.accountKey,
    params.hotelKey,
    createDraftFingerprint(params.draft),
  ].join('::');
}

export function isVerifiedTripadvisorReviewUrl(
  rawUrl: string,
  expectedGeoId: string,
  expectedDetailId: string
): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    if (u.username !== '' || u.password !== '') return false;
    if (u.port !== '') return false;
    if (!ALLOWED_TRIPADVISOR_HOSTS.has(u.hostname.toLowerCase())) return false;
    const match = /^\/UserReviewEdit-g(\d+)-d(\d+)-([A-Za-z0-9_-]+)\.html$/i.exec(
      u.pathname
    );
    if (!match) return false;
    return match[1] === expectedGeoId && match[2] === expectedDetailId;
  } catch {
    return false;
  }
}

export function isAuthOrCaptchaUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase();
    const path = u.pathname.toLowerCase();
    if (
      host.includes('accounts.google.') ||
      host.includes('appleid.apple.') ||
      host.includes('facebook.com')
    ) {
      return true;
    }
    return (
      path.includes('login') ||
      path.includes('signin') ||
      path.includes('registrationcontroller') ||
      path.includes('auth') ||
      path.includes('challenge') ||
      path.includes('captcha')
    );
  } catch {
    return false;
  }
}

/**
 * Shared classifier for Check 1, Check 2, and Login verification.
 * Enforces Section 01-02: READY requires verified AUTHENTICATED session,
 * EVEN WHEN Tripadvisor renders a public review form to an unauthenticated guest.
 */
export function classifyTripadvisorDomSnapshot(
  input: DomClassificationInput
): PageClassification {
  const normBody = normalizeText(input.bodyText);

  // 1. Priority blocked states
  if (
    normBody.includes('mã qr này đã được sử dụng') ||
    normBody.includes('liên kết đã được sử dụng') ||
    normBody.includes('liên kết này đã hết hạn') ||
    normBody.includes('link has already been used') ||
    normBody.includes('qr code has already been used') ||
    normBody.includes('token already used')
  ) {
    return 'CODE_USED';
  }

  if (
    normBody.includes('bạn đã đánh giá cơ sở này') ||
    normBody.includes('bạn đã gửi đánh giá cho khách sạn này') ||
    normBody.includes('you have already reviewed this') ||
    normBody.includes('you already reviewed this property') ||
    normBody.includes('already submitted a review for this')
  ) {
    return 'ALREADY_REVIEWED';
  }

  const hasViThankYou =
    normBody.includes('cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo!') &&
    normBody.includes('bạn làm rất tốt! đánh giá thêm?');
  const hasEnThankYou =
    normBody.includes('thank you for giving travelers the inside scoop!') &&
    normBody.includes("you're on a roll! review another?");
  const targetFormAbsent =
    input.matchingFormCount === 0 &&
    !input.hasReviewText &&
    !input.hasReviewTitle &&
    !input.hasSubmitButton;

  if ((hasViThankYou || hasEnThankYou) && targetFormAbsent) {
    return input.submitDispatched ? 'RECEIVED' : 'THANK_YOU_BEFORE_SEND';
  }

  // 2. CAPTCHA / challenge
  if (input.hasCaptcha) {
    return 'CAPTCHA_OR_CHALLENGE';
  }

  // 3. Mandatory Session Verification BEFORE opening form (Section 01-02)
  const effectiveAuth: AuthStatus =
    input.authStatus ??
    (input.hasPasswordOrLoginForm || isAuthOrCaptchaUrl(input.url)
      ? 'UNAUTHENTICATED'
      : 'AUTHENTICATED');

  if (
    effectiveAuth === 'UNAUTHENTICATED' ||
    input.hasPasswordOrLoginForm ||
    isAuthOrCaptchaUrl(input.url)
  ) {
    return 'LOGIN_REQUIRED';
  }

  if (effectiveAuth === 'AUTH_UNKNOWN') {
    return 'AUTH_UNKNOWN';
  }

  // 4. READY only when AUTHENTICATED + verified URL + exact 1 valid review form
  const urlOk = isVerifiedTripadvisorReviewUrl(
    input.url,
    input.expectedGeoId,
    input.expectedDetailId
  );
  if (
    urlOk &&
    input.matchingFormCount === 1 &&
    input.hasReviewText &&
    input.hasReviewTitle &&
    input.hasSubmitButton
  ) {
    return 'READY';
  }

  return 'UNRECOGNIZED';
}

export function shouldAcceptBridgeMessage(
  msg: WebViewBridgeMessage,
  activeScanId: string | null,
  activeCheckAttemptId: string | null,
  activeSubmitAttemptId: string | null
): boolean {
  if (!activeScanId || msg.scanId !== activeScanId) return false;
  if (!activeCheckAttemptId || msg.checkAttemptId !== activeCheckAttemptId) {
    return false;
  }
  if (msg.submitAttemptId && activeSubmitAttemptId) {
    if (msg.submitAttemptId !== activeSubmitAttemptId) return false;
  }
  return true;
}

export function canDispatchUniqueSubmit(params: {
  dispatchedSet: ReadonlySet<string>;
  pendingRecord: PendingSubmitRecord | null;
  submitAttemptId: string;
  commitmentVerified: boolean;
  formValid: boolean;
  sessionAuthenticated?: boolean;
}): boolean {
  if (params.sessionAuthenticated === false) return false;
  if (!params.commitmentVerified || !params.formValid) return false;
  if (params.dispatchedSet.has(params.submitAttemptId)) return false;
  if (params.pendingRecord?.clicked) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Injected JavaScript Builders (Safe JSON serialization; zero IdP DOM access)
// ---------------------------------------------------------------------------

export function buildClassificationScript(params: {
  scanId: string;
  checkAttemptId: string;
  expectedGeoId: string;
  expectedDetailId: string;
  submitAttemptId?: string;
  submitDispatched: boolean;
  mode?: 'CHECK' | 'WATCH_LOGIN' | 'VERIFY_LOGOUT';
  autoClickSignIn?: boolean;
  triggerSignOut?: boolean;
}): string {
  const payloadJson = JSON.stringify(params);
  return `
(function() {
  var cfg = ${payloadJson};
  function post(data) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  }
  var host = (window.location.hostname || '').toLowerCase();
  var isTaHost = host === 'www.tripadvisor.com.vn' || host === 'www.tripadvisor.com';
  if (!isTaHost) {
    // Section 02.4: Never inspect DOM, inputs, or callback params on external IdP domains
    post({
      type: 'EXTERNAL_AUTH_PAGE',
      scanId: cfg.scanId,
      checkAttemptId: cfg.checkAttemptId,
      submitAttemptId: cfg.submitAttemptId,
      origin: window.location.origin
    });
    return;
  }

  function norm(s) {
    return (s || '').normalize('NFC').replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim().toLowerCase();
  }
  function isVisible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function findMatchingForms() {
    var forms = Array.prototype.slice.call(document.querySelectorAll('form'));
    return forms.filter(function(f) {
      return Boolean(
        f.querySelector('textarea#review-text[data-automation="reviewFormReviewInput"]') &&
        f.querySelector('input#review-title') &&
        f.querySelector('button[type="submit"][data-automation="submit"]')
      );
    });
  }
  function detectSessionSignals() {
    var pathname = window.location.pathname || '';
    var hasLoginModalOrForm = Boolean(
      document.querySelector(
        'input[type="password"], iframe[src*="RegistrationController"], iframe[src*="SignIn"], form[action*="SignIn"], form[action*="login"]'
      )
    );
    var signInControl = null;
    var signInCandidates = document.querySelectorAll(
      'header a, header button, nav a, nav button, a[href*="RegistrationController"], a[href*="SignIn"], button[data-automation*="sign"], [data-test-target*="signin"]'
    );
    for (var i = 0; i < signInCandidates.length; i++) {
      var el = signInCandidates[i];
      var href = (el.getAttribute('href') || '').toLowerCase();
      var txt = norm(el.innerText || el.textContent || el.getAttribute('aria-label') || '');
      if (
        href.indexOf('signin') !== -1 ||
        (href.indexOf('registrationcontroller') !== -1 && href.indexOf('sign_out') === -1) ||
        txt === 'đăng nhập' ||
        txt === 'sign in' ||
        txt === 'đăng nhập / đăng ký'
      ) {
        signInControl = el;
        break;
      }
    }

    var profileLink = document.querySelector(
      'a[href*="/Profile/"], a[href*="/MemberProfile"], [data-automation="profile-name"], [data-test-target*="user-profile"], [data-automation*="member"], a[href*="SignOut"], a[href*="sign_out"], button[aria-label*="Hồ sơ"], button[aria-label*="Profile"], a[aria-label*="Hồ sơ"], a[aria-label*="Profile"], button[aria-label*="Tài khoản"], button[aria-label*="Account"]'
    );

    var accountId = '';
    var accountName = '';
    var profAnchor = document.querySelector('a[href*="/Profile/"]');
    if (profAnchor) {
      var pm = /\\/Profile\\/([A-Za-z0-9_.-]+)/.exec(profAnchor.getAttribute('href') || '');
      if (pm && pm[1]) accountId = pm[1];
    }
    var nameNode = document.querySelector('[data-automation="profile-name"], [data-test-target*="user-profile"], .memberName');
    if (nameNode) {
      var rawName = (nameNode.textContent || '').trim().slice(0, 48);
      var normName = norm(rawName);
      if (rawName && normName !== 'hồ sơ' && normName !== 'profile' && normName !== 'tài khoản' && normName !== 'account') {
        accountName = rawName;
      }
    }
    if (!accountId && accountName) {
      accountId = norm(accountName);
    }

    var signOutControl = null;
    var allInteractive = document.querySelectorAll('a, button');
    for (var k = 0; k < allInteractive.length; k++) {
      var node = allInteractive[k];
      var nhref = (node.getAttribute('href') || '').toLowerCase();
      var ntxt = norm(node.innerText || node.textContent || node.getAttribute('aria-label') || '');
      if (
        nhref.indexOf('signout') !== -1 ||
        nhref.indexOf('sign_out') !== -1 ||
        ntxt === 'đăng xuất' ||
        ntxt === 'sign out' ||
        ntxt === 'log out'
      ) {
        signOutControl = node;
        break;
      }
    }

    var menuToggleBtn = document.querySelector(
      'header button[aria-label*="menu" i], header button[aria-label*="điều hướng" i], nav button[aria-label*="menu" i]'
    );
    if (!menuToggleBtn) {
      var firstHeaderBtn = document.querySelector('header button');
      if (firstHeaderBtn) {
        var btxt = norm(firstHeaderBtn.innerText || firstHeaderBtn.textContent || firstHeaderBtn.getAttribute('aria-label') || '');
        if (btxt.indexOf('app') === -1 && btxt.indexOf('search') === -1 && btxt.indexOf('tìm') === -1) {
          menuToggleBtn = firstHeaderBtn;
        }
      }
    }

    var onAuthPath = /signin|login/i.test(pathname);
    var authStatus = 'AUTH_UNKNOWN';
    if (hasLoginModalOrForm || onAuthPath || (signInControl && !profileLink && !signOutControl)) {
      authStatus = 'UNAUTHENTICATED';
    } else if ((profileLink || signOutControl) && !signInControl && !hasLoginModalOrForm) {
      authStatus = 'AUTHENTICATED';
    }

    return {
      authStatus: authStatus,
      accountId: accountId || (authStatus === 'AUTHENTICATED' ? 'verified-ta-member' : ''),
      accountName: accountName,
      signInControl: signInControl,
      signOutControl: signOutControl,
      menuToggleBtn: menuToggleBtn,
      hasLoginModalOrForm: hasLoginModalOrForm
    };
  }

  function inspect() {
    var bodyText = document.body ? (document.body.innerText || document.body.textContent || '') : '';
    var normBody = norm(bodyText);
    var matchingForms = findMatchingForms();
    var hasReviewText = Boolean(document.querySelector('textarea#review-text[data-automation="reviewFormReviewInput"]'));
    var hasReviewTitle = Boolean(document.querySelector('input#review-title'));
    var hasSubmitBtn = Boolean(document.querySelector('button[type="submit"][data-automation="submit"]'));
    var hasCaptcha = Boolean(
      document.querySelector(
        'iframe[src*="captcha"], iframe[src*="captcha-delivery"], iframe[src*="datadome"], iframe[src*="turnstile"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], #cf-turnstile, .g-recaptcha, .h-captcha, [data-sitekey]'
      )
    );
    var pathname = window.location.pathname || '';
    var pathMatch = /^\\/UserReviewEdit-g(\\d+)-d(\\d+)-/i.exec(pathname);
    var hostOk = window.location.protocol === 'https:' && isTaHost;
    var locOk = Boolean(pathMatch && pathMatch[1] === cfg.expectedGeoId && pathMatch[2] === cfg.expectedDetailId);

    var sess = detectSessionSignals();

    // Probe mobile hamburger drawer once if header hides Sign In / Profile inside drawer
    if (sess.authStatus === 'AUTH_UNKNOWN' && sess.menuToggleBtn && !window.__haMenuProbed && !hasCaptcha) {
      window.__haMenuProbed = true;
      window.__haMenuOpenedByProbe = true;
      try { sess.menuToggleBtn.click(); } catch (e) {}
    }

    // Trigger real Tripadvisor Sign Out via official on-page control (no 404 /RegistrationController)
    if ((cfg.mode === 'VERIFY_LOGOUT' || cfg.triggerSignOut) && !window.__haSignedOutOnce) {
      if (sess.authStatus === 'UNAUTHENTICATED') {
        window.__haSignedOutOnce = true;
      } else {
        if (sess.signOutControl && !window.__haSignOutClicked) {
          window.__haSignOutClicked = true;
          try { sess.signOutControl.click(); } catch (e) {}
        } else if (sess.menuToggleBtn && !window.__haLogoutMenuOpened) {
          window.__haLogoutMenuOpened = true;
          try { sess.menuToggleBtn.click(); } catch (e) {}
        }
        if (cfg.triggerSignOut) {
          return 'WAITING_LOGOUT';
        }
      }
    }

    if (cfg.mode === 'VERIFY_LOGOUT') {
      if (sess.authStatus === 'UNAUTHENTICATED') {
        post({
          type: 'PAGE_STATUS',
          scanId: cfg.scanId,
          checkAttemptId: cfg.checkAttemptId,
          status: 'SIGNED_OUT',
          authStatus: 'UNAUTHENTICATED',
          origin: window.location.origin,
          pathname: pathname
        });
        return 'SIGNED_OUT';
      }
      return 'WAITING_LOGOUT';
    }

    // Close probed mobile menu cleanly once AUTHENTICATED is confirmed during background check
    if (sess.authStatus === 'AUTHENTICATED' && window.__haMenuOpenedByProbe && sess.menuToggleBtn && cfg.mode === 'CHECK') {
      window.__haMenuOpenedByProbe = false;
      try { sess.menuToggleBtn.click(); } catch (e) {}
    }

    var status = 'UNRECOGNIZED';
    if (
      normBody.indexOf('mã qr này đã được sử dụng') !== -1 ||
      normBody.indexOf('liên kết đã được sử dụng') !== -1 ||
      normBody.indexOf('liên kết này đã hết hạn') !== -1 ||
      normBody.indexOf('link has already been used') !== -1 ||
      normBody.indexOf('qr code has already been used') !== -1
    ) {
      status = 'CODE_USED';
    } else if (
      normBody.indexOf('bạn đã đánh giá cơ sở này') !== -1 ||
      normBody.indexOf('bạn đã gửi đánh giá cho khách sạn này') !== -1 ||
      normBody.indexOf('you have already reviewed this') !== -1 ||
      normBody.indexOf('you already reviewed this property') !== -1
    ) {
      status = 'ALREADY_REVIEWED';
    } else {
      var hasViTy = normBody.indexOf('cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo!') !== -1 &&
                    normBody.indexOf('bạn làm rất tốt! đánh giá thêm?') !== -1;
      var hasEnTy = normBody.indexOf('thank you for giving travelers the inside scoop!') !== -1 &&
                    normBody.indexOf("you're on a roll! review another?") !== -1;
      if ((hasViTy || hasEnTy) && matchingForms.length === 0 && !hasReviewText && !hasReviewTitle && !hasSubmitBtn) {
        status = cfg.submitDispatched ? 'RECEIVED' : 'THANK_YOU_BEFORE_SEND';
      } else if (hasCaptcha) {
        status = 'CAPTCHA_OR_CHALLENGE';
      } else if (sess.authStatus === 'UNAUTHENTICATED') {
        status = 'LOGIN_REQUIRED';
        if (cfg.autoClickSignIn && sess.signInControl && !sess.hasLoginModalOrForm && !window.__haSignInClicked) {
          window.__haSignInClicked = true;
          try { sess.signInControl.click(); } catch (e) {}
        }
      } else if (sess.authStatus === 'AUTH_UNKNOWN') {
        status = 'AUTH_UNKNOWN';
      } else if (sess.authStatus === 'AUTHENTICATED' && hostOk && locOk && matchingForms.length === 1 && hasReviewText && hasReviewTitle && hasSubmitBtn) {
        status = 'READY';
      } else if (sess.authStatus === 'AUTHENTICATED') {
        status = 'UNRECOGNIZED';
      }
    }

    var isPendingMod = normBody.indexOf('đang xét duyệt') !== -1 || normBody.indexOf('pending review') !== -1;
    post({
      type: 'PAGE_STATUS',
      scanId: cfg.scanId,
      checkAttemptId: cfg.checkAttemptId,
      submitAttemptId: cfg.submitAttemptId,
      status: status,
      authStatus: sess.authStatus,
      origin: window.location.origin,
      pathname: pathname,
      accountId: sess.accountId,
      accountName: sess.accountName,
      isPendingModeration: isPendingMod
    });
    return status;
  }

  if (window.__haObserver) {
    try { window.__haObserver.disconnect(); } catch (e) {}
    window.__haObserver = null;
  }

  var initial = inspect();
  var keepObserving =
    initial === 'UNRECOGNIZED' ||
    initial === 'AUTH_UNKNOWN' ||
    initial === 'WAITING_LOGOUT' ||
    (cfg.mode === 'WATCH_LOGIN' && initial === 'LOGIN_REQUIRED');

  if (keepObserving && document.body) {
    var obs = new MutationObserver(function() {
      var nextStatus = inspect();
      var done =
        nextStatus === 'READY' ||
        nextStatus === 'CODE_USED' ||
        nextStatus === 'ALREADY_REVIEWED' ||
        nextStatus === 'THANK_YOU_BEFORE_SEND' ||
        nextStatus === 'RECEIVED' ||
        nextStatus === 'SIGNED_OUT' ||
        (cfg.mode !== 'WATCH_LOGIN' && nextStatus === 'LOGIN_REQUIRED');
      if (done) {
        obs.disconnect();
        window.__haObserver = null;
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, attributes: true });
    window.__haObserver = obs;
  }
})();
true;
`;
}

export function buildFillAndSubmitScript(params: {
  scanId: string;
  checkAttemptId: string;
  submitAttemptId: string;
  expectedGeoId: string;
  expectedDetailId: string;
  draft: ReviewDraft;
  commitmentText: string;
}): string {
  const payloadJson = JSON.stringify(params);
  return `
(function() {
  var cfg = ${payloadJson};
  function post(data) {
    if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
      window.ReactNativeWebView.postMessage(JSON.stringify(data));
    }
  }
  function norm(s) {
    return (s || '').normalize('NFC').replace(/\\u00a0/g, ' ').replace(/\\s+/g, ' ').trim().toLowerCase();
  }
  function fail(field, message) {
    post({
      type: 'ERROR',
      scanId: cfg.scanId,
      checkAttemptId: cfg.checkAttemptId,
      submitAttemptId: cfg.submitAttemptId,
      field: field,
      message: message
    });
  }

  window.__haSubmitDispatched = window.__haSubmitDispatched || {};
  if (window.__haSubmitDispatched[cfg.submitAttemptId]) {
    return;
  }

  var host = (window.location.hostname || '').toLowerCase();
  var pathMatch = /^\\/UserReviewEdit-g(\\d+)-d(\\d+)-/i.exec(window.location.pathname || '');
  var hostOk = window.location.protocol === 'https:' &&
    (host === 'www.tripadvisor.com.vn' || host === 'www.tripadvisor.com');
  if (!hostOk || !pathMatch || pathMatch[1] !== cfg.expectedGeoId || pathMatch[2] !== cfg.expectedDetailId) {
    return fail('url', 'URL hoặc mã khách sạn trên trang không khớp với mã QR đã xác minh.');
  }

  var forms = Array.prototype.slice.call(document.querySelectorAll('form')).filter(function(f) {
    return Boolean(
      f.querySelector('textarea#review-text[data-automation="reviewFormReviewInput"]') &&
      f.querySelector('input#review-title') &&
      f.querySelector('button[type="submit"][data-automation="submit"]')
    );
  });
  if (forms.length !== 1) {
    return fail('form', 'Không tìm thấy duy nhất một form đánh giá hợp lệ trên Tripadvisor.');
  }
  var form = forms[0];

  // 1. Rating
  var ratingRadios = Array.prototype.slice.call(form.querySelectorAll('input[type="radio"][name="traveler-rating"]'));
  var targetRadio = ratingRadios.find(function(r) { return String(r.value) === String(cfg.draft.rating); });
  if (!targetRadio) {
    return fail('rating', 'Không tìm thấy tùy chọn xếp hạng tương ứng.');
  }
  if (!targetRadio.checked) {
    targetRadio.click();
  }
  var checkedRadio = form.querySelector('input[type="radio"][name="traveler-rating"]:checked');
  if (!checkedRadio || String(checkedRadio.value) !== String(cfg.draft.rating)) {
    return fail('rating', 'Không xác minh được giá trị xếp hạng sau khi chọn.');
  }

  // 2. TripType
  var tripBoxes = Array.prototype.slice.call(form.querySelectorAll('input[type="checkbox"][data-automation^="trip-type-"]'));
  var targetTripBox = tripBoxes.find(function(cb) { return String(cb.value) === String(cfg.draft.tripType); });
  if (!targetTripBox) {
    return fail('tripType', 'Không tìm thấy tùy chọn nhóm đi cùng.');
  }
  for (var i = 0; i < tripBoxes.length; i++) {
    var box = tripBoxes[i];
    var shouldBeChecked = String(box.value) === String(cfg.draft.tripType);
    if (Boolean(box.checked) !== shouldBeChecked) {
      box.click();
    }
  }
  var checkedTripBoxes = tripBoxes.filter(function(cb) { return cb.checked; });
  if (checkedTripBoxes.length !== 1 || String(checkedTripBoxes[0].value) !== String(cfg.draft.tripType)) {
    return fail('tripType', 'Trạng thái nhóm đi cùng trên trang không khớp.');
  }

  // 3. ReviewText via native prototype setter
  var textarea = form.querySelector('textarea#review-text[data-automation="reviewFormReviewInput"]');
  var taDesc = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value');
  if (taDesc && taDesc.set) {
    taDesc.set.call(textarea, cfg.draft.reviewText);
  } else {
    textarea.value = cfg.draft.reviewText;
  }
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  textarea.dispatchEvent(new Event('change', { bubbles: true }));
  if (form.querySelector('textarea#review-text[data-automation="reviewFormReviewInput"]').value !== cfg.draft.reviewText) {
    return fail('reviewText', 'Nội dung đánh giá trên trang không khớp bản nháp.');
  }

  // 4. ReviewTitle via native prototype setter
  var titleInput = form.querySelector('input#review-title');
  var inDesc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
  if (inDesc && inDesc.set) {
    inDesc.set.call(titleInput, cfg.draft.reviewTitle);
  } else {
    titleInput.value = cfg.draft.reviewTitle;
  }
  titleInput.dispatchEvent(new Event('input', { bubbles: true }));
  titleInput.dispatchEvent(new Event('change', { bubbles: true }));
  if (form.querySelector('input#review-title').value !== cfg.draft.reviewTitle) {
    return fail('reviewTitle', 'Tiêu đề đánh giá trên trang không khớp bản nháp.');
  }

  // 5. TravelDate
  var dateTrigger = form.querySelector('button[data-automation="travel-date-trigger"]');
  if (!dateTrigger) {
    return fail('travelDate', 'Không tìm thấy nút chọn tháng lưu trú.');
  }
  var ym = cfg.draft.travelDate.split('-');
  var targetYear = ym[0];
  var targetMonthNum = String(parseInt(ym[1], 10));
  var currentDateLabel = norm(dateTrigger.innerText || dateTrigger.textContent || '');
  function matchesMonthYear(text) {
    return text.indexOf(targetYear) !== -1 && (
      text.indexOf('tháng ' + targetMonthNum) !== -1 ||
      text.indexOf('thg ' + targetMonthNum) !== -1 ||
      text.indexOf(ym[1] + '/' + targetYear) !== -1
    );
  }
  if (!matchesMonthYear(currentDateLabel)) {
    dateTrigger.click();
    var ctrlId = dateTrigger.getAttribute('aria-controls');
    var listbox = (ctrlId && document.getElementById(ctrlId)) || document.querySelector('[role="listbox"]');
    var options = listbox ? Array.prototype.slice.call(listbox.querySelectorAll('[role="option"], button, li')) : [];
    var matches = options.filter(function(opt) { return matchesMonthYear(norm(opt.innerText || opt.textContent || '')); });
    if (matches.length !== 1) {
      post({
        type: 'NEEDS_USER_ACTION',
        scanId: cfg.scanId,
        checkAttemptId: cfg.checkAttemptId,
        submitAttemptId: cfg.submitAttemptId,
        field: 'travelDate',
        message: 'Vui lòng chọn đúng tháng lưu trú trên trang Tripadvisor.'
      });
      return;
    }
    matches[0].click();
    if (!matchesMonthYear(norm(dateTrigger.innerText || dateTrigger.textContent || ''))) {
      return fail('travelDate', 'Không xác minh được tháng lưu trú sau khi chọn.');
    }
  }

  // 6. Optional photos via WebView file picker
  var fileInput = form.querySelector('input[type="file"][multiple]');
  if (cfg.draft.attachPhotosInWebView && fileInput && (!fileInput.files || fileInput.files.length === 0)) {
    post({
      type: 'NEEDS_USER_ACTION',
      scanId: cfg.scanId,
      checkAttemptId: cfg.checkAttemptId,
      submitAttemptId: cfg.submitAttemptId,
      field: 'photos',
      message: 'Vui lòng chọn ảnh trực tiếp trên trang Tripadvisor trước khi tiếp tục.'
    });
    return;
  }

  // 7. Commitment verification & click
  var termsBox = form.querySelector('input[type="checkbox"][value="termsAccepted"]');
  if (!termsBox) {
    return fail('termsAccepted', ${JSON.stringify(MSG_COMMITMENT_MISMATCH)});
  }
  var termsLabel = termsBox.closest('label') || termsBox.parentElement;
  var rawLabelText = termsLabel ? (termsLabel.innerText || termsLabel.textContent || '') : '';
  var cleanedWebTerms = norm(rawLabelText.replace(/tìm hiểu thêm[^]*$/i, '').replace(/learn more[^]*$/i, ''));
  var expectedTerms = norm(cfg.commitmentText);
  if (!cleanedWebTerms || cleanedWebTerms.indexOf(expectedTerms) === -1) {
    return fail('termsAccepted', ${JSON.stringify(MSG_COMMITMENT_MISMATCH)});
  }
  if (!termsBox.checked) {
    termsBox.click();
  }
  if (!form.querySelector('input[type="checkbox"][value="termsAccepted"]').checked) {
    return fail('termsAccepted', ${JSON.stringify(MSG_COMMITMENT_MISMATCH)});
  }

  // 8. Final validity gate before unique single click
  var submitBtn = form.querySelector('button[type="submit"][data-automation="submit"]');
  if (!submitBtn || submitBtn.disabled || submitBtn.getAttribute('aria-disabled') === 'true') {
    return fail('submit', 'Nút gửi trên Tripadvisor đang bị vô hiệu hóa.');
  }
  if (typeof form.checkValidity === 'function' && !form.checkValidity()) {
    return fail('form', 'Form trên Tripadvisor chưa hợp lệ.');
  }
  if (form.querySelector('[aria-invalid="true"]')) {
    return fail('form', 'Có trường dữ liệu đang báo lỗi (aria-invalid) trên Tripadvisor.');
  }

  if (!window.__haUserClickBound) {
    window.__haUserClickBound = true;
    submitBtn.addEventListener('click', function(ev) {
      if (window.__haSubmitDispatched[cfg.submitAttemptId] && !ev.__haAuthorized) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);
  }

  window.__haSubmitDispatched[cfg.submitAttemptId] = true;
  post({
    type: 'SUBMIT_DISPATCHED',
    scanId: cfg.scanId,
    checkAttemptId: cfg.checkAttemptId,
    submitAttemptId: cfg.submitAttemptId
  });
  submitBtn.click();
})();
true;
`;
}

// ---------------------------------------------------------------------------
// Fragma UI Single-Module Component (Sections 01-04 & Parts A-D)
// ---------------------------------------------------------------------------

type ModuleScreen =
  | 'LANDING'
  | 'SCANNING'
  | 'LOGIN_WEBVIEW'
  | 'FORM'
  | 'RESULT';

type FlowPhase =
  | 'IDLE'
  | 'CHECK_1'
  | 'WAITING_LOGIN'
  | 'CHECK_2'
  | 'ACCOUNT_SWITCH'
  | 'LOGGING_OUT'
  | 'POST_SUBMIT'
  | 'INSPECT_ONLY';

export function TripadvisorReviewModule() {
  return (
    <SafeAreaProvider>
      <TripadvisorReviewModuleInner />
    </SafeAreaProvider>
  );
}

function TripadvisorReviewModuleInner() {
  const [permission, requestPermission] = useCameraPermissions();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  // Refs for strict stale-callback isolation & duplicate-submit prevention
  const scanIdRef = useRef<string | null>(null);
  const checkAttemptIdRef = useRef<string | null>(null);
  const submitAttemptIdRef = useRef<string | null>(null);
  const scanLockRef = useRef(false);
  const checkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dispatchedSetRef = useRef<Set<string>>(new Set());
  const pendingRecordRef = useRef<PendingSubmitRecord | null>(null);
  const loginReturnCountRef = useRef(0);
  const externalAuthOpenedRef = useRef(false);
  const previousAccountBeforeSwitchRef = useRef<string | null>(null);
  const switchFromBlockedCauseRef = useRef<BlockedCause | null>(null);
  const accountSwitchSignedOutRef = useRef(false);

  const webViewRef = useRef<NativeWebViewHandle | null>(null);
  const reviewTextInputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const reviewTitleInputRef = useRef<ComponentRef<typeof TextInput> | null>(
    null
  );

  // UI & Flow State
  const [screen, setScreen] = useState<ModuleScreen>('LANDING');
  const [cameraPaused, setCameraPaused] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torchOn, setTorchOn] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const [checkingOverlay, setCheckingOverlay] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<{
    title: string;
    description: string;
    canRetry: boolean;
    canReopenLogin?: boolean;
  } | null>(null);

  const [hotel, setHotel] = useState<ParsedHotelQr | null>(null);
  const [cancelledLoginHotel, setCancelledLoginHotel] =
    useState<ParsedHotelQr | null>(null);
  const [webUrl, setWebUrl] = useState<string | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);

  // Verified Tripadvisor session state (never hardcoded to true!)
  const [sessionVerified, setSessionVerified] = useState(false);
  const [accountKey, setAccountKey] = useState('unverified-session');
  const [verifiedAccountName, setVerifiedAccountName] = useState('');

  // Drafts isolated strictly by `${accountKey}::g${geoId}:d${detailId}`
  const [draftStore, setDraftStore] = useState<Record<string, ReviewDraft>>({});
  const [commitmentFingerprint, setCommitmentFingerprint] = useState<string | null>(
    null
  );
  const [formErrors, setFormErrors] = useState<ValidationErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const [flowPhase, setFlowPhase] = useState<FlowPhase>('IDLE');
  const flowPhaseRef = useRef<FlowPhase>(flowPhase);
  flowPhaseRef.current = flowPhase;

  const [blockedCause, setBlockedCause] = useState<BlockedCause | null>(null);
  const [webViewHeaderTitle, setWebViewHeaderTitle] = useState(
    'Đăng nhập Tripadvisor'
  );
  const [finalResult, setFinalResult] = useState<{
    status: 'RECEIVED' | 'UNKNOWN';
    message: string;
  } | null>(null);

  const hotelKey = hotel ? `g${hotel.geoId}:d${hotel.detailId}` : 'none';
  const draftKey = `${accountKey}::${hotelKey}`;
  const currentDraft = draftStore[draftKey] ?? createEmptyDraft();
  const months = useMemo(() => getRecentTravelMonths(new Date(), 12), []);

  const expectedCommitmentFp =
    hotel && sessionVerified
      ? createCommitmentFingerprint({
          draft: currentDraft,
          accountKey,
          hotelKey,
        })
      : null;

  const isCommitmentChecked =
    Boolean(expectedCommitmentFp) &&
    commitmentFingerprint === expectedCommitmentFp;

  const liveValidationErrors = useMemo(
    () => validateReviewDraft(currentDraft),
    [currentDraft]
  );
  const isFormValid = Object.keys(liveValidationErrors).length === 0;

  const clearCheckTimer = useCallback(() => {
    if (checkTimerRef.current) {
      clearTimeout(checkTimerRef.current);
      checkTimerRef.current = null;
    }
  }, []);

  const startCheckTimer = useCallback(
    (expectedScanId: string, expectedAttemptId: string) => {
      clearCheckTimer();
      checkTimerRef.current = setTimeout(() => {
        if (
          scanIdRef.current !== expectedScanId ||
          checkAttemptIdRef.current !== expectedAttemptId
        ) {
          return;
        }
        setCheckingOverlay(null);
        setSubmitting(false);

        if (flowPhaseRef.current === 'POST_SUBMIT') {
          setFlowPhase('IDLE');
          setFinalResult({
            status: 'UNKNOWN',
            message: MSG_UNKNOWN_RESULT,
          });
          setScreen('RESULT');
          return;
        }

        if (flowPhaseRef.current === 'LOGGING_OUT') {
          // Section 03: Unverified logout -> lock form and warn user
          setFlowPhase('IDLE');
          setSessionVerified(false);
          setCommitmentFingerprint(null);
          setScreen('LANDING');
          setErrorBanner({
            title: 'Chưa xác nhận được đăng xuất',
            description: MSG_LOGOUT_UNVERIFIED,
            canRetry: false,
          });
          return;
        }

        setErrorBanner({
          title: 'Hết thời gian phản hồi',
          description:
            'Quá 15 giây chưa xác định được trạng thái trang Tripadvisor. Vui lòng thử lại hoặc quét mã mới.',
          canRetry: true,
        });
      }, CHECK_TIMEOUT_MS);
    },
    [clearCheckTimer]
  );

  // Hardware Back button guard: never allow Back to bypass blocked popup
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blockedCause) {
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [blockedCause]);

  // Re-verify session inside WebView when returning from external browser or background (Section 02.5 & 03)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && hotel && scanIdRef.current) {
        if (
          externalAuthOpenedRef.current &&
          (flowPhaseRef.current === 'WAITING_LOGIN' ||
            flowPhaseRef.current === 'ACCOUNT_SWITCH')
        ) {
          const nextAttempt = `ext-return-${Date.now()}`;
          checkAttemptIdRef.current = nextAttempt;
          webViewRef.current?.injectJavaScript(
            buildClassificationScript({
              scanId: scanIdRef.current,
              checkAttemptId: nextAttempt,
              expectedGeoId: hotel.geoId,
              expectedDetailId: hotel.detailId,
              submitDispatched: Boolean(pendingRecordRef.current?.clicked),
              mode: 'WATCH_LOGIN',
            })
          );
        }
      }
    });
    return () => sub.remove();
  }, [hotel]);

  useEffect(() => {
    return () => clearCheckTimer();
  }, [clearCheckTimer]);

  const updateCurrentDraft = useCallback(
    (updater: (prev: ReviewDraft) => ReviewDraft) => {
      setDraftStore((prev) => {
        const existing = prev[draftKey] ?? createEmptyDraft();
        return { ...prev, [draftKey]: updater(existing) };
      });
      setCommitmentFingerprint(null);
    },
    [draftKey]
  );

  const startCameraScan = useCallback(async () => {
    setErrorBanner(null);
    setCancelledLoginHotel(null);
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setErrorBanner({
          title: 'Chưa được cấp quyền camera',
          description:
            'Vui lòng mở quyền camera trong Cài đặt thiết bị rồi bấm Quét mã QR để thử lại.',
          canRetry: false,
        });
        return;
      }
    }
    scanLockRef.current = false;
    setCameraPaused(false);
    setTorchOn(false);
    setScreen('SCANNING');
  }, [permission?.granted, requestPermission]);

  const beginCheck1ForHotel = useCallback(
    (parsedHotel: ParsedHotelQr) => {
      const nextScanId = `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const nextAttemptId = `chk1-${Date.now()}`;
      scanIdRef.current = nextScanId;
      checkAttemptIdRef.current = nextAttemptId;
      submitAttemptIdRef.current = null;
      pendingRecordRef.current = null;
      loginReturnCountRef.current = 0;
      externalAuthOpenedRef.current = false;

      setHotel(parsedHotel);
      setCancelledLoginHotel(null);
      setBlockedCause(null);
      setErrorBanner(null);
      setFinalResult(null);
      setCommitmentFingerprint(null);
      setCameraPaused(true);
      setTorchOn(false);
      setFlowPhase('CHECK_1');
      // Section 01: Immediately display "Đang kiểm tra phiên Tripadvisor…" without opening FORM
      setCheckingOverlay(MSG_CHECKING_SESSION);
      setWebUrl(parsedHotel.canonicalUrl);
      setWebViewKey((k) => k + 1);
      startCheckTimer(nextScanId, nextAttemptId);
    },
    [startCheckTimer]
  );

  const handleBarcodeScanned = useCallback(
    ({ data }: { data: string }) => {
      if (scanLockRef.current || cameraPaused) return;
      scanLockRef.current = true;
      setTorchOn(false);

      const parsed = parseTripadvisorQrUrl(data);
      if (!parsed.ok) {
        scanLockRef.current = false;
        setErrorBanner({
          title: 'Mã QR không hợp lệ',
          description: parsed.message,
          canRetry: false,
        });
        return;
      }

      beginCheck1ForHotel(parsed.data);
    },
    [beginCheck1ForHotel, cameraPaused]
  );

  const handleRescanNewCode = useCallback(() => {
    clearCheckTimer();
    scanIdRef.current = null;
    checkAttemptIdRef.current = null;
    submitAttemptIdRef.current = null;
    pendingRecordRef.current = null;
    loginReturnCountRef.current = 0;
    externalAuthOpenedRef.current = false;
    switchFromBlockedCauseRef.current = null;
    scanLockRef.current = false;

    setBlockedCause(null);
    setCheckingOverlay(null);
    setErrorBanner(null);
    setFinalResult(null);
    setCommitmentFingerprint(null);
    setSubmitting(false);
    setAccountMenuOpen(false);
    setTorchOn(false);
    setCameraPaused(false);
    setFlowPhase('IDLE');
    setHotel(null);
    setCancelledLoginHotel(null);
    setWebUrl(null);
    // Keep persistent WebView cookie store intact for next QR!
    void startCameraScan();
  }, [clearCheckTimer, startCameraScan]);

  const handleSwitchAccount = useCallback(
    (originBlockedCause: BlockedCause | null = blockedCause) => {
      const targetHotel = hotel ?? cancelledLoginHotel;
      clearCheckTimer();
      setAccountMenuOpen(false);

      previousAccountBeforeSwitchRef.current = sessionVerified
        ? accountKey
        : null;
      switchFromBlockedCauseRef.current = originBlockedCause;
      accountSwitchSignedOutRef.current = !sessionVerified;

      const activeScan =
        scanIdRef.current ??
        `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      scanIdRef.current = activeScan;
      const nextAttemptId = `acct-switch-${Date.now()}`;
      checkAttemptIdRef.current = nextAttemptId;
      submitAttemptIdRef.current = null;
      pendingRecordRef.current = null;
      loginReturnCountRef.current = 0;

      setCommitmentFingerprint(null);
      setSubmitting(false);
      setBlockedCause(null);
      setCheckingOverlay(null);
      setSessionVerified(false);
      setVerifiedAccountName('');
      setFlowPhase('ACCOUNT_SWITCH');
      setWebViewHeaderTitle('Đổi tài khoản Tripadvisor');
      setScreen('LOGIN_WEBVIEW');

      const host = targetHotel?.host ?? 'www.tripadvisor.com.vn';
      const targetUrl = targetHotel?.canonicalUrl ?? `https://${host}/`;
      // Load real Tripadvisor page and trigger official on-page Sign Out -> Sign In controls
      setWebUrl(targetUrl);
      setWebViewKey((k) => k + 1);
    },
    [accountKey, blockedCause, cancelledLoginHotel, clearCheckTimer, hotel, sessionVerified]
  );

  const handleLogoutTripadvisor = useCallback(() => {
    clearCheckTimer();
    setAccountMenuOpen(false);

    const activeScan =
      scanIdRef.current ??
      `logout-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    scanIdRef.current = activeScan;
    const nextAttemptId = `logout-chk-${Date.now()}`;
    checkAttemptIdRef.current = nextAttemptId;
    submitAttemptIdRef.current = null;
    pendingRecordRef.current = null;

    // Immediately clear UI permissions, commitment & hide sensitive draft
    setCommitmentFingerprint(null);
    setSubmitting(false);
    setBlockedCause(null);
    setFlowPhase('LOGGING_OUT');
    setCheckingOverlay(MSG_LOGGING_OUT);

    const host = hotel?.host ?? 'www.tripadvisor.com.vn';
    setWebUrl(hotel?.canonicalUrl ?? `https://${host}/`);
    setWebViewKey((k) => k + 1);
    startCheckTimer(activeScan, nextAttemptId);
  }, [clearCheckTimer, hotel?.canonicalUrl, hotel?.host, startCheckTimer]);

  const handleCancelLoginScreen = useCallback(() => {
    clearCheckTimer();
    setCheckingOverlay(null);
    setSubmitting(false);

    // Section 01: If switching account from blocked popup, return to blocked popup!
    if (
      flowPhase === 'ACCOUNT_SWITCH' &&
      switchFromBlockedCauseRef.current !== null
    ) {
      const prevCause = switchFromBlockedCauseRef.current;
      switchFromBlockedCauseRef.current = null;
      setFlowPhase('IDLE');
      setScreen('LANDING');
      setBlockedCause(prevCause);
      return;
    }

    // Cancel active check, do NOT open form, allow Re-login or Scan new QR
    checkAttemptIdRef.current = null;
    submitAttemptIdRef.current = null;
    setFlowPhase('IDLE');
    if (hotel) {
      setCancelledLoginHotel(hotel);
    }
    setScreen('LANDING');
  }, [clearCheckTimer, flowPhase, hotel]);

  const handleRetryCurrentCheck = useCallback(() => {
    const target = hotel ?? cancelledLoginHotel;
    if (!target) return;
    beginCheck1ForHotel(target);
  }, [beginCheck1ForHotel, cancelledLoginHotel, hotel]);

  const handleSubmitFromApp = useCallback(() => {
    if (!hotel || submitting) return;
    const errs = validateReviewDraft(currentDraft);
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) {
      if (errs.reviewText) {
        reviewTextInputRef.current?.focus();
      } else if (errs.reviewTitle) {
        reviewTitleInputRef.current?.focus();
      }
      return;
    }
    if (!isCommitmentChecked || !expectedCommitmentFp) {
      return;
    }

    const nextSubmitId = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (
      !canDispatchUniqueSubmit({
        dispatchedSet: dispatchedSetRef.current,
        pendingRecord: pendingRecordRef.current,
        submitAttemptId: nextSubmitId,
        commitmentVerified: isCommitmentChecked,
        formValid: true,
        sessionAuthenticated: sessionVerified,
      })
    ) {
      return;
    }

    const nextAttemptId = `chk2-${Date.now()}`;
    checkAttemptIdRef.current = nextAttemptId;
    submitAttemptIdRef.current = nextSubmitId;
    loginReturnCountRef.current = 0;

    pendingRecordRef.current = {
      submitAttemptId: nextSubmitId,
      accountKey,
      hotelKey,
      draftFingerprint: createDraftFingerprint(currentDraft),
      commitmentFp: expectedCommitmentFp,
      granted: false,
      clicked: false,
    };

    setSubmitting(true);
    setErrorBanner(null);
    setFlowPhase('CHECK_2');
    setCheckingOverlay(MSG_RECHECKING);
    // Always reload canonical URL in the same WebView for fresh Check 2 verification
    setWebUrl(hotel.canonicalUrl);
    setWebViewKey((k) => k + 1);
    if (scanIdRef.current) {
      startCheckTimer(scanIdRef.current, nextAttemptId);
    }
  }, [
    accountKey,
    currentDraft,
    expectedCommitmentFp,
    hotel,
    hotelKey,
    isCommitmentChecked,
    sessionVerified,
    startCheckTimer,
    submitting,
  ]);

  const handleWebViewLoadEnd = useCallback(
    (_navUrl?: string) => {
      if (!scanIdRef.current || !checkAttemptIdRef.current) return;
      if (flowPhase === 'IDLE' || flowPhase === 'INSPECT_ONLY') return;

      const mode =
        flowPhase === 'LOGGING_OUT'
          ? 'VERIFY_LOGOUT'
          : flowPhase === 'WAITING_LOGIN' || flowPhase === 'ACCOUNT_SWITCH'
            ? 'WATCH_LOGIN'
            : 'CHECK';

      const script = buildClassificationScript({
        scanId: scanIdRef.current,
        checkAttemptId: checkAttemptIdRef.current,
        expectedGeoId: hotel?.geoId ?? '',
        expectedDetailId: hotel?.detailId ?? '',
        submitAttemptId: submitAttemptIdRef.current ?? undefined,
        submitDispatched: Boolean(pendingRecordRef.current?.clicked),
        mode,
        autoClickSignIn: mode === 'WATCH_LOGIN' || flowPhase === 'CHECK_1',
        triggerSignOut:
          flowPhase === 'ACCOUNT_SWITCH' && !accountSwitchSignedOutRef.current,
      });
      webViewRef.current?.injectJavaScript(script);
    },
    [flowPhase, hotel?.detailId, hotel?.geoId]
  );

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      let msg: WebViewBridgeMessage;
      try {
        msg = JSON.parse(event.nativeEvent.data) as WebViewBridgeMessage;
      } catch {
        return;
      }

      if (
        !shouldAcceptBridgeMessage(
          msg,
          scanIdRef.current,
          checkAttemptIdRef.current,
          submitAttemptIdRef.current
        )
      ) {
        return;
      }

      // External IdP page loaded inside WebView (Google/Apple/Facebook): pause check timer
      if (msg.type === 'EXTERNAL_AUTH_PAGE') {
        clearCheckTimer();
        setCheckingOverlay(null);
        setScreen('LOGIN_WEBVIEW');
        return;
      }

      if (msg.type === 'PAGE_STATUS' && msg.status) {
        const status = msg.status;

        // 0. Verified Logout completion
        if (status === 'SIGNED_OUT' && flowPhase === 'LOGGING_OUT') {
          clearCheckTimer();
          setCheckingOverlay(null);
          setSessionVerified(false);
          setAccountKey('unverified-session');
          setVerifiedAccountName('');
          setCommitmentFingerprint(null);
          setHotel(null);
          setWebUrl(null);
          setFlowPhase('IDLE');
          setScreen('LANDING');
          return;
        }

        // 1. Blocked causes (Check 1 or Check 2) -> open verbatim 2-button popup immediately
        if (
          status === 'CODE_USED' ||
          status === 'ALREADY_REVIEWED' ||
          status === 'THANK_YOU_BEFORE_SEND'
        ) {
          clearCheckTimer();
          setCheckingOverlay(null);
          setSubmitting(false);
          setCommitmentFingerprint(null);
          switchFromBlockedCauseRef.current = null;
          setFlowPhase('IDLE');
          if (msg.authStatus === 'AUTHENTICATED') {
            setSessionVerified(true);
            if (msg.accountId) setAccountKey(msg.accountId);
            setVerifiedAccountName(msg.accountName ?? '');
          }
          setBlockedCause(status);
          return;
        }

        // 2. Unauthenticated or CAPTCHA -> open full-screen real Tripadvisor Login / Challenge
        if (
          status === 'LOGIN_REQUIRED' ||
          status === 'CAPTCHA_OR_CHALLENGE'
        ) {
          clearCheckTimer();
          setCheckingOverlay(null);
          if (status === 'LOGIN_REQUIRED') {
            setSessionVerified(false);
            if (flowPhase === 'ACCOUNT_SWITCH') {
              accountSwitchSignedOutRef.current = true;
            }
          }

          if (externalAuthOpenedRef.current && status === 'LOGIN_REQUIRED') {
            externalAuthOpenedRef.current = false;
            setErrorBanner({
              title: 'Chưa xác nhận được đăng nhập',
              description: MSG_EXTERNAL_AUTH_UNVERIFIED,
              canRetry: true,
            });
          }

          // Guard against infinite redirect loops back to login after returning
          if (loginReturnCountRef.current > MAX_LOGIN_RETURN_REDIRECTS) {
            setFlowPhase('IDLE');
            setSubmitting(false);
            setScreen('LANDING');
            setErrorBanner({
              title: 'Tripadvisor vẫn yêu cầu đăng nhập',
              description:
                'Phiên đăng nhập chưa được Tripadvisor ghi nhận. Vui lòng thử đăng nhập lại.',
              canRetry: true,
              canReopenLogin: true,
            });
            return;
          }

          setWebViewHeaderTitle(
            status === 'CAPTCHA_OR_CHALLENGE'
              ? 'Xác minh bảo mật Tripadvisor'
              : flowPhase === 'ACCOUNT_SWITCH'
                ? 'Đổi tài khoản Tripadvisor'
                : 'Đăng nhập Tripadvisor'
          );

          if (flowPhase !== 'ACCOUNT_SWITCH') {
            setFlowPhase('WAITING_LOGIN');
          }
          setScreen('LOGIN_WEBVIEW');
          return;
        }

        // 3. AUTH_UNKNOWN -> Section 02.3 & 02.7: show real Tripadvisor page so user can sign in or re-check
        if (status === 'AUTH_UNKNOWN') {
          clearCheckTimer();
          setCheckingOverlay(null);
          setWebViewHeaderTitle('Đăng nhập Tripadvisor');
          if (flowPhase !== 'ACCOUNT_SWITCH') {
            setFlowPhase('WAITING_LOGIN');
          }
          setScreen('LOGIN_WEBVIEW');
          return;
        }

        // 4. RECEIVED after verified Submit click
        if (status === 'RECEIVED') {
          clearCheckTimer();
          setCheckingOverlay(null);
          setSubmitting(false);
          setFlowPhase('IDLE');
          if (!pendingRecordRef.current?.clicked) {
            setFinalResult({
              status: 'UNKNOWN',
              message: MSG_UNKNOWN_RESULT,
            });
            setScreen('RESULT');
            return;
          }
          setDraftStore((prev) => {
            const next = { ...prev };
            delete next[draftKey];
            return next;
          });
          setCommitmentFingerprint(null);
          pendingRecordRef.current = null;
          setFinalResult({
            status: 'RECEIVED',
            message: msg.isPendingModeration
              ? MSG_RECEIVED_PENDING_MODERATION
              : MSG_RECEIVED,
          });
          setScreen('RESULT');
          return;
        }

        // 5. Verified AUTHENTICATED session handling
        if (msg.authStatus === 'AUTHENTICATED') {
          if (
            flowPhase === 'ACCOUNT_SWITCH' &&
            !accountSwitchSignedOutRef.current
          ) {
            // Still signing out of previous account; wait for UNAUTHENTICATED first
            return;
          }
          const resolvedAcct = msg.accountId || 'verified-ta-member';
          const prevBeforeSwitch = previousAccountBeforeSwitchRef.current;

          setSessionVerified(true);
          setAccountKey(resolvedAcct);
          setVerifiedAccountName(msg.accountName ?? '');

          // Section 03: If switching account returned to the exact same previous account while blocked
          if (
            flowPhase === 'ACCOUNT_SWITCH' &&
            prevBeforeSwitch &&
            resolvedAcct === prevBeforeSwitch &&
            resolvedAcct !== 'verified-ta-member' &&
            switchFromBlockedCauseRef.current
          ) {
            const cause = switchFromBlockedCauseRef.current;
            switchFromBlockedCauseRef.current = null;
            previousAccountBeforeSwitchRef.current = null;
            clearCheckTimer();
            setCheckingOverlay(null);
            setFlowPhase('IDLE');
            setScreen('LANDING');
            setBlockedCause(cause);
            return;
          }

          // Section 01-02: Logged in, but Tripadvisor redirected to homepage/profile instead of hotel review URL
          if (status === 'UNRECOGNIZED' && hotel) {
            const onTargetPath = msg.pathname
              ? new RegExp(
                  `^/UserReviewEdit-g${hotel.geoId}-d${hotel.detailId}-`,
                  'i'
                ).test(msg.pathname)
              : false;
            if (
              !onTargetPath &&
              loginReturnCountRef.current < MAX_LOGIN_RETURN_REDIRECTS
            ) {
              loginReturnCountRef.current += 1;
              const returnAttempt = `return-chk-${Date.now()}`;
              checkAttemptIdRef.current = returnAttempt;
              setFlowPhase(
                pendingRecordRef.current && !pendingRecordRef.current.clicked
                  ? 'CHECK_2'
                  : 'CHECK_1'
              );
              // Auto-close login layer and show "Đang kiểm tra mã QR…"
              setCheckingOverlay(MSG_CHECKING_QR);
              if (screen === 'LOGIN_WEBVIEW') {
                setScreen('SCANNING');
              }
              setWebUrl(hotel.canonicalUrl);
              setWebViewKey((k) => k + 1);
              if (scanIdRef.current) {
                startCheckTimer(scanIdRef.current, returnAttempt);
              }
              return;
            }
          }

          // 6. READY (AUTHENTICATED + right hotel + 1 valid form + 0 blocked notices)
          if (status === 'READY' && hotel) {
            clearCheckTimer();
            switchFromBlockedCauseRef.current = null;
            previousAccountBeforeSwitchRef.current = null;

            // Check 2 continuation (Submit in progress)
            if (
              submitAttemptIdRef.current &&
              pendingRecordRef.current &&
              (flowPhase === 'CHECK_2' || flowPhase === 'WAITING_LOGIN')
            ) {
              if (pendingRecordRef.current.clicked) {
                // Already clicked: never re-dispatch, only observe result
                setFlowPhase('POST_SUBMIT');
                setCheckingOverlay(MSG_SUBMITTING);
                return;
              }
              // Section 03: Verify same account, same hotel, and matching commitment after re-login
              const sameAcct =
                pendingRecordRef.current.accountKey === resolvedAcct;
              const sameHotel =
                pendingRecordRef.current.hotelKey ===
                `g${hotel.geoId}:d${hotel.detailId}`;
              const currentFp = createCommitmentFingerprint({
                draft: currentDraft,
                accountKey: resolvedAcct,
                hotelKey: `g${hotel.geoId}:d${hotel.detailId}`,
              });
              if (
                !sameAcct ||
                !sameHotel ||
                currentFp !== pendingRecordRef.current.commitmentFp
              ) {
                pendingRecordRef.current = null;
                submitAttemptIdRef.current = null;
                setCheckingOverlay(null);
                setSubmitting(false);
                setCommitmentFingerprint(null);
                setFlowPhase('IDLE');
                setErrorBanner({
                  title: 'Phiên tài khoản đã thay đổi',
                  description:
                    'Vui lòng kiểm tra lại nội dung và xác nhận cam kết cho tài khoản hiện tại trước khi bấm Submit.',
                  canRetry: false,
                });
                setScreen('FORM');
                return;
              }

              if (
                !canDispatchUniqueSubmit({
                  dispatchedSet: dispatchedSetRef.current,
                  pendingRecord: pendingRecordRef.current,
                  submitAttemptId: submitAttemptIdRef.current,
                  commitmentVerified: true,
                  formValid: isFormValid,
                  sessionAuthenticated: true,
                })
              ) {
                setCheckingOverlay(null);
                setSubmitting(false);
                setFlowPhase('IDLE');
                return;
              }

              pendingRecordRef.current.granted = true;
              setFlowPhase('CHECK_2');
              setCheckingOverlay(MSG_SUBMITTING);
              if (screen === 'LOGIN_WEBVIEW') {
                setScreen('FORM');
              }
              const injectFill = buildFillAndSubmitScript({
                scanId: msg.scanId,
                checkAttemptId: msg.checkAttemptId,
                submitAttemptId: submitAttemptIdRef.current,
                expectedGeoId: hotel.geoId,
                expectedDetailId: hotel.detailId,
                draft: currentDraft,
                commitmentText: TRIPADVISOR_HOTEL_COMMITMENT,
              });
              webViewRef.current?.injectJavaScript(injectFill);
              return;
            }

            // Check 1 / Login / Account Switch complete -> Auto-close login & open FORM!
            setCheckingOverlay(null);
            setErrorBanner(null);
            setFlowPhase('IDLE');
            setScreen('FORM');
            return;
          }
        }
      }

      if (msg.type === 'SUBMIT_DISPATCHED' && msg.submitAttemptId) {
        dispatchedSetRef.current.add(msg.submitAttemptId);
        if (
          pendingRecordRef.current &&
          pendingRecordRef.current.submitAttemptId === msg.submitAttemptId
        ) {
          pendingRecordRef.current.clicked = true;
        }
        setFlowPhase('POST_SUBMIT');
        setCheckingOverlay(MSG_SUBMITTING);
        if (scanIdRef.current && checkAttemptIdRef.current) {
          startCheckTimer(scanIdRef.current, checkAttemptIdRef.current);
        }
        return;
      }

      if (msg.type === 'NEEDS_USER_ACTION') {
        clearCheckTimer();
        setCheckingOverlay(null);
        setWebViewHeaderTitle(
          msg.field === 'photos'
            ? 'Chọn ảnh trên Tripadvisor'
            : 'Chọn tháng lưu trú trên Tripadvisor'
        );
        setScreen('LOGIN_WEBVIEW');
        return;
      }

      if (msg.type === 'ERROR') {
        clearCheckTimer();
        setCheckingOverlay(null);
        setSubmitting(false);
        setFlowPhase('IDLE');
        setErrorBanner({
          title: 'Không thể gửi đánh giá',
          description: msg.message || 'Dữ liệu trên Tripadvisor không khớp.',
          canRetry: false,
        });
        setScreen('FORM');
      }
    },
    [
      clearCheckTimer,
      currentDraft,
      draftKey,
      flowPhase,
      hotel,
      isFormValid,
      screen,
      startCheckTimer,
    ]
  );

  const handleWebViewError = useCallback(() => {
    clearCheckTimer();
    setCheckingOverlay(null);
    setSubmitting(false);
    if (flowPhase === 'POST_SUBMIT') {
      setFlowPhase('IDLE');
      setFinalResult({
        status: 'UNKNOWN',
        message: MSG_UNKNOWN_RESULT,
      });
      setScreen('RESULT');
      return;
    }
    setErrorBanner({
      title: 'Lỗi kết nối Tripadvisor',
      description:
        'Không thể tải trang Tripadvisor. Vui lòng kiểm tra kết nối mạng và thử lại.',
      canRetry: true,
    });
  }, [clearCheckTimer, flowPhase]);

  const handleManualRecheckFromWebView = useCallback(() => {
    if (!hotel) return;
    if (pendingRecordRef.current?.clicked) {
      setFlowPhase('POST_SUBMIT');
      setCheckingOverlay(MSG_SUBMITTING);
      setScreen('FORM');
      return;
    }
    const nextAttempt = `manual-rechk-${Date.now()}`;
    checkAttemptIdRef.current = nextAttempt;
    setCheckingOverlay(MSG_CHECKING_QR);
    setFlowPhase(submitAttemptIdRef.current ? 'CHECK_2' : 'CHECK_1');
    setWebUrl(hotel.canonicalUrl);
    setWebViewKey((k) => k + 1);
    if (scanIdRef.current) {
      startCheckTimer(scanIdRef.current, nextAttempt);
    }
  }, [hotel, startCheckTimer]);

  // -------------------------------------------------------------------------
  // Render (Fragma UI: LucentHeader + StudioShell + LiquidDock + BareArc)
  // -------------------------------------------------------------------------

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <View pointerEvents="none" style={styles.mintGlowTop} />
      <View pointerEvents="none" style={styles.mintGlowOrb} />

      {/* Lucent Header (hidden during full-screen mobile LOGIN_WEBVIEW to maximize WebView space) */}
      {screen !== 'LOGIN_WEBVIEW' ? (
        <View style={styles.lucentHeaderWrap}>
          <View style={styles.lucentHeader}>
            <View style={styles.headerBrand}>
              <View style={styles.brandIconBadge}>
                <QrGlyphSvg size={19} color="#08634F" />
              </View>
              <Text style={styles.headerTitle}>Hotel Assistant</Text>
            </View>

            <View style={styles.headerRight}>
              {sessionVerified ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mở menu phiên Tripadvisor"
                  accessibilityState={{ expanded: accountMenuOpen }}
                  style={styles.verifiedSessionPill}
                  onPress={() => {
                    setHelpOpen(false);
                    setAccountMenuOpen((v) => !v);
                  }}
                >
                  <UserCheckSvg size={14} color="#08634F" />
                  <Text numberOfLines={1} style={styles.verifiedSessionText}>
                    {verifiedAccountName
                      ? `Đã đăng nhập · ${verifiedAccountName}`
                      : 'Đã đăng nhập Tripadvisor'}
                  </Text>
                </Pressable>
              ) : null}

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hướng dẫn quyền camera và bảo mật"
                accessibilityState={{ expanded: helpOpen }}
                style={styles.iconCircleBtn}
                onPress={() => {
                  setAccountMenuOpen(false);
                  setHelpOpen((v) => !v);
                }}
              >
                {helpOpen ? (
                  <CloseSvg size={17} color="#102C2A" />
                ) : (
                  <HelpSvg size={18} color="#102C2A" />
                )}
              </Pressable>
            </View>
          </View>

          {/* Fragma Account Session Menu Popover (Section 01 & 03) */}
          {accountMenuOpen && sessionVerified ? (
            <View style={styles.headerPopover}>
              <Text style={styles.popoverTitle}>Phiên Tripadvisor hiện tại</Text>
              <Text style={styles.popoverBody}>
                {verifiedAccountName
                  ? `Tài khoản: ${verifiedAccountName}`
                  : 'Phiên đăng nhập đã được xác minh trong ứng dụng.'}
              </Text>
              <View style={styles.popoverActions}>
                <Pressable
                  style={[styles.btn, styles.btnSecondary, styles.btnFull]}
                  onPress={() => handleSwitchAccount(null)}
                >
                  <RefreshSvg size={16} color="#102C2A" />
                  <Text style={styles.btnSecondaryText}>Đổi tài khoản</Text>
                </Pressable>
                <Pressable
                  style={[styles.btn, styles.btnDangerOutline, styles.btnFull]}
                  onPress={handleLogoutTripadvisor}
                >
                  <LogOutSvg size={16} color="#B42318" />
                  <Text style={styles.btnDangerOutlineText}>Đăng xuất</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* Fragma Help Popover */}
          {helpOpen ? (
            <View style={styles.headerPopover}>
              <Text style={styles.popoverTitle}>Quyền camera &amp; phiên Tripadvisor</Text>
              <Text style={styles.popoverBody}>
                Ứng dụng chỉ bật camera khi bạn bấm Quét mã QR, kiểm tra phiên
                đăng nhập trực tiếp trên website Tripadvisor thật và không lưu
                mật khẩu của bạn.
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Error Banner */}
      {errorBanner && screen !== 'LOGIN_WEBVIEW' ? (
        <View style={styles.container}>
          <View style={styles.alertBox} accessibilityRole="alert">
            <View style={styles.alertHeaderRow}>
              <AlertCircleSvg size={18} color="#B42318" />
              <Text style={styles.alertTitle}>{errorBanner.title}</Text>
            </View>
            <Text style={styles.alertBody}>{errorBanner.description}</Text>
            <View style={styles.rowGapWrap}>
              {errorBanner.canRetry ? (
                <Pressable
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={handleRetryCurrentCheck}
                >
                  <Text style={styles.btnPrimaryText}>
                    {errorBanner.canReopenLogin ? 'Đăng nhập lại' : 'Thử lại'}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.btn, styles.btnSecondary]}
                onPress={handleRescanNewCode}
              >
                <Text style={styles.btnSecondaryText}>Quét mã mới</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Screen 1 & 2: Landing & Camera Scanning (Studio Shell 5/7 Desktop, 1-Col Mobile) */}
      {screen === 'LANDING' || screen === 'SCANNING' ? (
        <ScrollView
          contentContainerStyle={styles.scannerScroll}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.container,
              isDesktop ? styles.scannerGridDesktop : styles.scannerGridMobile,
            ]}
          >
            {/* Left Copy Column */}
            <View style={isDesktop ? styles.scannerCopyDesktop : styles.scannerCopy}>
              <View style={styles.eyebrowPill}>
                <ShieldCheckSvg size={15} color="#08634F" />
                <Text style={styles.eyebrowText}>
                  Xác minh phiên thật · Tripadvisor
                </Text>
              </View>

              <Text style={isDesktop ? styles.scannerH1Desktop : styles.scannerH1}>
                Quét mã QR khách sạn
              </Text>
              <Text style={styles.scannerLead}>
                Cho phép sử dụng camera để quét mã đánh giá của khách sạn.
              </Text>

              {cancelledLoginHotel && screen === 'LANDING' ? (
                <View style={styles.cancelledLoginCard}>
                  <Text style={styles.cancelledLoginTitle}>
                    Đã hủy đăng nhập cho {cancelledLoginHotel.hotelName}
                  </Text>
                  <Text style={styles.cancelledLoginSub}>
                    Bạn cần đăng nhập Tripadvisor để mở form đánh giá khách sạn này.
                  </Text>
                  <View style={styles.rowGapWrap}>
                    <Pressable
                      style={[styles.btn, styles.btnPrimary]}
                      onPress={() => beginCheck1ForHotel(cancelledLoginHotel)}
                    >
                      <Text style={styles.btnPrimaryText}>Đăng nhập lại</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.btn, styles.btnSecondary]}
                      onPress={handleRescanNewCode}
                    >
                      <Text style={styles.btnSecondaryText}>Quét mã mới</Text>
                    </Pressable>
                  </View>
                </View>
              ) : screen === 'LANDING' ? (
                <View style={styles.scannerActions}>
                  <Pressable
                    style={[styles.btn, styles.btnPrimary, styles.btnHero]}
                    onPress={() => void startCameraScan()}
                  >
                    <CameraSvg size={19} color="#FFFFFF" />
                    <Text style={styles.btnPrimaryText}>Quét mã QR</Text>
                  </Pressable>
                </View>
              ) : null}

              {Platform.OS === 'web' ? (
                <View style={styles.platformInfoCard}>
                  <Text style={styles.platformInfoText}>
                    Trình duyệt web không có WebView native để kiểm tra phiên và
                    điều khiển DOM Tripadvisor khác nguồn. Hãy mở trên thiết bị
                    iOS/Android để chạy trọn luồng.
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Right Stage Column */}
            <View style={isDesktop ? styles.scannerStageDesktop : styles.scannerStage}>
              {screen === 'LANDING' ? (
                <View style={styles.reticleBoxStage}>
                  <View style={styles.reticleFrame}>
                    <View style={[styles.cornerGreen, styles.cornerTL]} />
                    <View style={[styles.cornerGreen, styles.cornerTR]} />
                    <View style={[styles.cornerGreen, styles.cornerBL]} />
                    <View style={[styles.cornerGreen, styles.cornerBR]} />
                    <View style={styles.centerCamCircle}>
                      <CameraSvg size={34} color="#08634F" />
                    </View>
                  </View>
                  <Text style={styles.reticleCaption}>
                    Nhấn <Text style={styles.boldText}>Quét mã QR</Text> để bật
                    camera và kiểm tra trang đánh giá khách sạn.
                  </Text>
                </View>
              ) : cameraPaused && checkingOverlay ? (
                <View style={styles.reticleBoxStage}>
                  <BareArcLoader label={checkingOverlay} size={44} />
                  {hotel ? (
                    <Text style={styles.checkingHotelSub}>
                      {hotel.hotelName} · g{hotel.geoId} · d{hotel.detailId}
                    </Text>
                  ) : null}
                </View>
              ) : (
                <View>
                  <View style={styles.cameraFrame}>
                    <CameraView
                      style={styles.camera}
                      facing={facing}
                      enableTorch={torchOn}
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={handleBarcodeScanned}
                    />
                    <View pointerEvents="none" style={styles.reticleOverlay}>
                      <View style={styles.reticleFrame}>
                        <View style={[styles.cornerWhite, styles.cornerTL]} />
                        <View style={[styles.cornerWhite, styles.cornerTR]} />
                        <View style={[styles.cornerWhite, styles.cornerBL]} />
                        <View style={[styles.cornerWhite, styles.cornerBR]} />
                      </View>
                      <Text style={styles.scanGuideBadge}>
                        Đưa mã QR vào khung hình
                      </Text>
                    </View>
                  </View>

                  {/* Fragma Liquid Dock (strictly outside QR scan frame) */}
                  <View
                    style={styles.liquidDock}
                    accessibilityRole="toolbar"
                    accessibilityLabel="Điều khiển camera"
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Đổi camera trước hoặc sau"
                      style={styles.dockBtn}
                      onPress={() =>
                        setFacing((f) => (f === 'back' ? 'front' : 'back'))
                      }
                    >
                      <RefreshSvg size={17} color="#FFFFFF" />
                      <Text style={styles.dockBtnText}>Đổi cam</Text>
                    </Pressable>

                    {facing === 'back' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          torchOn ? 'Tắt đèn pin' : 'Bật đèn pin'
                        }
                        accessibilityState={{ selected: torchOn }}
                        style={[
                          styles.dockBtn,
                          torchOn ? styles.dockBtnActive : undefined,
                        ]}
                        onPress={() => setTorchOn((t) => !t)}
                      >
                        <FlashSvg
                          size={17}
                          color={torchOn ? '#102C2A' : '#FFFFFF'}
                          off={torchOn}
                        />
                        <Text
                          style={[
                            styles.dockBtnText,
                            torchOn ? styles.dockBtnTextActive : undefined,
                          ]}
                        >
                          {torchOn ? 'Tắt đèn' : 'Đèn pin'}
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Hủy quét mã QR"
                      style={styles.dockBtn}
                      onPress={() => {
                        setTorchOn(false);
                        setCameraPaused(false);
                        setScreen('LANDING');
                      }}
                    >
                      <CloseSvg size={17} color="#FFFFFF" />
                      <Text style={styles.dockBtnText}>Hủy</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      ) : null}

      {/* Screen 3: Write Review Form (Studio Shell, opened ONLY after verified AUTHENTICATED + READY) */}
      {screen === 'FORM' && hotel && sessionVerified ? (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <View
              style={[
                styles.container,
                isDesktop ? styles.formDesktopGrid : styles.formMobileStack,
              ]}
            >
              {/* Verified Hotel Summary Card */}
              <View
                style={
                  isDesktop ? styles.hotelSideCardDesktop : styles.hotelTopCardMobile
                }
              >
                <View style={styles.verifiedBadgeSmall}>
                  <CheckSvg size={11} color="#08634F" />
                  <Text style={styles.verifiedBadgeSmallText}>
                    Đã xác minh · g{hotel.geoId} · d{hotel.detailId}
                  </Text>
                </View>
                <Text style={styles.hotelCardName}>{hotel.hotelName}</Text>
                <Text style={styles.hotelCardCity}>{hotel.city}</Text>
                <Pressable
                  style={[styles.btn, styles.btnSecondary, { alignSelf: 'flex-start', marginTop: 12 }]}
                  onPress={handleRescanNewCode}
                >
                  <RefreshSvg size={15} color="#102C2A" />
                  <Text style={styles.btnSecondaryText}>Quét lại</Text>
                </Pressable>
              </View>

              {/* Main Review Form Card */}
              <View style={[styles.card, isDesktop ? { flex: 1 } : undefined]}>
                <Text style={styles.h1}>Viết đánh giá</Text>

                {/* 1. Rating 1-5 */}
                <Text style={styles.label}>
                  Bạn xếp hạng trải nghiệm của mình bao nhiêu bong bóng?
                </Text>
                <View style={styles.rowGapWrap}>
                  {[1, 2, 3, 4, 5].map((val) => {
                    const selected = currentDraft.rating === val;
                    return (
                      <Pressable
                        key={val}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${val} trên 5 bong bóng: ${RATING_LABELS[val]}`}
                        style={[
                          styles.bubble,
                          selected ? styles.bubbleSelected : undefined,
                        ]}
                        onPress={() =>
                          updateCurrentDraft((d) => ({ ...d, rating: val }))
                        }
                      >
                        <Text
                          style={[
                            styles.bubbleText,
                            selected ? styles.bubbleTextSelected : undefined,
                          ]}
                        >
                          {val}
                        </Text>
                      </Pressable>
                    );
                  })}
                  {currentDraft.rating ? (
                    <View style={styles.ratingLabelPill}>
                      <Text style={styles.ratingLabelText}>
                        {RATING_LABELS[currentDraft.rating]}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {formErrors.rating ? (
                  <Text style={styles.fieldError}>{formErrors.rating}</Text>
                ) : null}

                {/* 2. Travel Date */}
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Bạn đi khi nào?</Text>
                  {currentDraft.travelDate ? (
                    <Pressable
                      onPress={() =>
                        updateCurrentDraft((d) => ({ ...d, travelDate: '' }))
                      }
                    >
                      <Text style={styles.clearLink}>Xóa tháng</Text>
                    </Pressable>
                  ) : null}
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.horizontalChipsRow}
                >
                  {months.map((m) => {
                    const selected = currentDraft.travelDate === m.value;
                    return (
                      <Pressable
                        key={m.value}
                        style={[
                          styles.chip,
                          selected ? styles.chipSelected : undefined,
                        ]}
                        onPress={() =>
                          updateCurrentDraft((d) => ({
                            ...d,
                            travelDate: m.value,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected ? styles.chipTextSelected : undefined,
                          ]}
                        >
                          {m.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                {formErrors.travelDate ? (
                  <Text style={styles.fieldError}>{formErrors.travelDate}</Text>
                ) : null}

                {/* 3. Trip Type */}
                <Text style={styles.label}>Bạn đã đi cùng ai?</Text>
                <View style={styles.rowGapWrap}>
                  {TRIP_TYPE_OPTIONS.map((opt) => {
                    const selected = currentDraft.tripType === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        style={[
                          styles.chip,
                          selected ? styles.chipSelected : undefined,
                        ]}
                        onPress={() =>
                          updateCurrentDraft((d) => ({
                            ...d,
                            tripType: d.tripType === opt.value ? null : opt.value,
                          }))
                        }
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected ? styles.chipTextSelected : undefined,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {formErrors.tripType ? (
                  <Text style={styles.fieldError}>{formErrors.tripType}</Text>
                ) : null}

                {/* 4. Review Text */}
                <Text style={styles.label}>Viết đánh giá</Text>
                <TextInput
                  ref={reviewTextInputRef}
                  style={[styles.input, styles.textarea]}
                  multiline
                  value={currentDraft.reviewText}
                  onChangeText={(text) =>
                    updateCurrentDraft((d) => ({ ...d, reviewText: text }))
                  }
                  placeholder="Chia sẻ trải nghiệm chân thực của bạn…"
                  placeholderTextColor="#6E8580"
                />
                <Text style={styles.counterText}>
                  {currentDraft.reviewText.trim().length}/{MIN_REVIEW_TEXT_LENGTH}{' '}
                  tối thiểu
                </Text>
                {formErrors.reviewText ? (
                  <Text style={styles.fieldError}>{formErrors.reviewText}</Text>
                ) : null}

                {/* 5. Review Title */}
                <Text style={styles.label}>Viết tiêu đề cho đánh giá của bạn</Text>
                <TextInput
                  ref={reviewTitleInputRef}
                  style={styles.input}
                  value={currentDraft.reviewTitle}
                  onChangeText={(text) =>
                    updateCurrentDraft((d) => ({ ...d, reviewTitle: text }))
                  }
                  placeholder="Cung cấp thông tin về trải nghiệm của bạn"
                  placeholderTextColor="#6E8580"
                />
                <Text style={styles.counterText}>
                  {currentDraft.reviewTitle.length}/{MAX_REVIEW_TITLE_LENGTH} ký tự
                </Text>
                {formErrors.reviewTitle ? (
                  <Text style={styles.fieldError}>{formErrors.reviewTitle}</Text>
                ) : null}

                {/* 6. Optional Photos via WebView File Picker */}
                <Pressable
                  style={styles.photoOptionBox}
                  onPress={() =>
                    updateCurrentDraft((d) => ({
                      ...d,
                      attachPhotosInWebView: !d.attachPhotosInWebView,
                    }))
                  }
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      currentDraft.attachPhotosInWebView
                        ? styles.checkboxBoxChecked
                        : undefined,
                    ]}
                  >
                    {currentDraft.attachPhotosInWebView ? (
                      <CheckSvg size={13} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <ImagePlusSvg size={18} color="#08634F" />
                  <Text style={styles.photoOptionText}>
                    Đính kèm ảnh qua trình chọn tệp trên Tripadvisor (tùy chọn)
                  </Text>
                </Pressable>

                {/* 7. Verbatim Tripadvisor Hotel Commitment Checkbox */}
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isCommitmentChecked }}
                  style={styles.commitmentBox}
                  onPress={() => {
                    if (!expectedCommitmentFp) return;
                    setCommitmentFingerprint((prev) =>
                      prev === expectedCommitmentFp ? null : expectedCommitmentFp
                    );
                  }}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      isCommitmentChecked ? styles.checkboxBoxChecked : undefined,
                    ]}
                  >
                    {isCommitmentChecked ? (
                      <CheckSvg size={13} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <Text style={styles.commitmentText}>
                    {TRIPADVISOR_HOTEL_COMMITMENT}
                  </Text>
                </Pressable>

                {/* 8. Submit Section */}
                <View style={styles.submitFooterRow}>
                  <Pressable
                    style={[
                      styles.btn,
                      styles.btnPrimary,
                      styles.btnHero,
                      !isFormValid || !isCommitmentChecked || submitting
                        ? styles.btnDisabled
                        : undefined,
                    ]}
                    disabled={!isFormValid || !isCommitmentChecked || submitting}
                    onPress={handleSubmitFromApp}
                  >
                    <SendSvg size={17} color="#FFFFFF" />
                    <Text style={styles.btnPrimaryText}>
                      {submitting ? MSG_SUBMITTING : 'Submit'}
                    </Text>
                  </Pressable>
                  <Text style={styles.submitHelperText}>
                    Bấm Submit để gửi đánh giá này lên Tripadvisor
                  </Text>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}

      {/* Screen 4: Final Result ("Kết quả": RECEIVED or UNKNOWN) */}
      {screen === 'RESULT' && finalResult ? (
        <View style={[styles.container, styles.centerStage]}>
          <View style={[styles.card, { maxWidth: 540, width: '100%', alignSelf: 'center' }]}>
            <View
              style={
                finalResult.status === 'RECEIVED'
                  ? styles.resultBadgeSuccess
                  : styles.resultBadgeWarn
              }
            >
              {finalResult.status === 'RECEIVED' ? (
                <CheckSvg size={16} color="#08634F" />
              ) : (
                <AlertCircleSvg size={18} color="#723A08" />
              )}
              <Text
                style={
                  finalResult.status === 'RECEIVED'
                    ? styles.resultBadgeSuccessText
                    : styles.resultBadgeWarnText
                }
              >
                {finalResult.status === 'RECEIVED'
                  ? 'Tripadvisor đã tiếp nhận'
                  : 'Cần kiểm tra trạng thái'}
              </Text>
            </View>

            <Text style={styles.h1}>
              {finalResult.status === 'RECEIVED'
                ? 'Đã gửi đánh giá'
                : 'Chưa xác định kết quả'}
            </Text>
            <Text style={styles.lead}>{finalResult.message}</Text>

            <View style={styles.rowGapWrap}>
              {finalResult.status === 'UNKNOWN' && hotel ? (
                <>
                  <Pressable
                    style={[styles.btn, styles.btnPrimary]}
                    onPress={() => {
                      setFlowPhase('INSPECT_ONLY');
                      setWebViewHeaderTitle('Kiểm tra trên Tripadvisor');
                      setWebUrl(`https://${hotel.host}/Profile`);
                      setWebViewKey((k) => k + 1);
                      setScreen('LOGIN_WEBVIEW');
                    }}
                  >
                    <Text style={styles.btnPrimaryText}>
                      Kiểm tra trên Tripadvisor
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.btn, styles.btnSecondary]}
                    onPress={() => setScreen('FORM')}
                  >
                    <Text style={styles.btnSecondaryText}>Quay lại</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={handleRescanNewCode}
                >
                  <CameraSvg size={18} color="#FFFFFF" />
                  <Text style={styles.btnPrimaryText}>Quét mã mới</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      ) : null}

      {/* Full-Screen Top Bar for Real Tripadvisor Login / Inspect WebView (Section 01: never overlaps WebView or keyboard) */}
      {screen === 'LOGIN_WEBVIEW' ? (
        <View style={styles.loginTopBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            style={styles.loginBackBtn}
            onPress={() => {
              if (flowPhase === 'INSPECT_ONLY') {
                setFlowPhase('IDLE');
                setScreen('RESULT');
              } else {
                handleCancelLoginScreen();
              }
            }}
          >
            <ArrowLeftSvg size={18} color="#102C2A" />
            <Text style={styles.loginBackText}>Quay lại</Text>
          </Pressable>

          <View style={styles.loginTitleCenter}>
            <Text numberOfLines={1} style={styles.loginTopTitle}>
              {webViewHeaderTitle}
            </Text>
            {hotel ? (
              <Text numberOfLines={1} style={styles.loginTopSubtitle}>
                {hotel.hotelName}
              </Text>
            ) : null}
          </View>

          {flowPhase !== 'INSPECT_ONLY' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kiểm tra lại phiên"
              style={styles.loginRecheckBtn}
              onPress={handleManualRecheckFromWebView}
            >
              <RefreshSvg size={16} color="#08634F" />
            </Pressable>
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>
      ) : null}

      {/* Single Persistent Real WebView (Session preserved across scans & checks) */}
      {webUrl ? (
        <View
          style={
            screen === 'LOGIN_WEBVIEW'
              ? styles.webViewVisible
              : styles.webViewHidden
          }
          pointerEvents={screen === 'LOGIN_WEBVIEW' ? 'auto' : 'none'}
        >
          <TypedWebView
            key={webViewKey}
            ref={webViewRef}
            source={{ uri: webUrl }}
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            domStorageEnabled
            javaScriptEnabled
            cacheEnabled
            incognito={false}
            setSupportMultipleWindows={false}
            onShouldStartLoadWithRequest={(req) => {
              const url = req.url || '';
              if (/^https?:/i.test(url) || url.startsWith('about:')) {
                return true;
              }
              // External scheme requested by third-party login method (Section 02.5)
              externalAuthOpenedRef.current = true;
              Linking.openURL(url).catch(() => {});
              return false;
            }}
            onLoadEnd={(e) => handleWebViewLoadEnd(e.nativeEvent.url)}
            onNavigationStateChange={(nav) => {
              if (!nav.loading) {
                handleWebViewLoadEnd(nav.url);
              }
            }}
            onMessage={handleWebViewMessage}
            onError={handleWebViewError}
            onHttpError={(e) => {
              if (e.nativeEvent.statusCode >= 500) {
                handleWebViewError();
              }
            }}
            onContentProcessDidTerminate={() => {
              clearCheckTimer();
              setCheckingOverlay(null);
              setSubmitting(false);
              if (pendingRecordRef.current?.granted) {
                setFlowPhase('IDLE');
                setFinalResult({
                  status: 'UNKNOWN',
                  message: MSG_UNKNOWN_RESULT,
                });
                setScreen('RESULT');
                return;
              }
              setCommitmentFingerprint(null);
              if (hotel) {
                beginCheck1ForHotel(hotel);
              }
            }}
          />
        </View>
      ) : null}

      {/* Bare Arc Modal Overlay (during Check 2, Logout, or background verification outside SCANNING stage) */}
      {checkingOverlay && !(screen === 'SCANNING' && cameraPaused) ? (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingCard}>
            <BareArcLoader label={checkingOverlay} size={42} />
          </View>
        </View>
      ) : null}

      {/* Verbatim Fragma Popup: "Mã QR đã được sử dụng" (highest priority over form & loader) */}
      <Modal
        visible={blockedCause !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          // Strict rule: Back button or backdrop dismiss MUST NOT unlock form
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard} accessibilityViewIsModal>
            <View style={styles.modalIconBadge}>
              <AlertCircleSvg size={22} color="#B42318" />
            </View>
            <Text style={styles.modalTitle}>{POPUP_USED_TITLE}</Text>
            <Text style={styles.modalBody}>{POPUP_USED_BODY}</Text>
            <View style={styles.modalActions}>
              <Pressable
                style={[styles.btn, styles.btnPrimary, styles.btnFull]}
                onPress={() => handleSwitchAccount(blockedCause)}
              >
                <RefreshSvg size={16} color="#FFFFFF" />
                <Text style={styles.btnPrimaryText}>Đổi tài khoản</Text>
              </Pressable>
              <Pressable
                style={[styles.btn, styles.btnSecondary, styles.btnFull]}
                onPress={handleRescanNewCode}
              >
                <CameraSvg size={17} color="#102C2A" />
                <Text style={styles.btnSecondaryText}>Quét mã mới</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ---------------------------------------------------------------------------
// Fragma UI Stylesheet (Liquid Glass Header/Dock + Soft Glass Studio Cards)
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F6F8F6',
    overflow: 'hidden',
  },
  mintGlowTop: {
    position: 'absolute',
    top: -140,
    left: 0,
    right: 0,
    height: 360,
    backgroundColor: '#D7F1E7',
    opacity: 0.52,
  },
  mintGlowOrb: {
    position: 'absolute',
    top: 80,
    right: -80,
    width: 280,
    height: 280,
    borderRadius: 999,
    backgroundColor: '#CBECE0',
    opacity: 0.35,
  },
  lucentHeaderWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    zIndex: 30,
  },
  lucentHeader: {
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.09,
    shadowRadius: 18,
    elevation: 3,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 0,
  },
  brandIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(8, 99, 79, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#102C2A',
    letterSpacing: -0.2,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  verifiedSessionPill: {
    minHeight: 38,
    maxWidth: 210,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5F4EE',
    borderWidth: 1,
    borderColor: 'rgba(8, 99, 79, 0.2)',
  },
  verifiedSessionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#08634F',
    flexShrink: 1,
  },
  iconCircleBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.1)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPopover: {
    maxWidth: 420,
    width: '100%',
    alignSelf: 'center',
    marginTop: 8,
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 5,
  },
  popoverTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#102C2A',
    marginBottom: 4,
  },
  popoverBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#48605B',
  },
  popoverActions: {
    marginTop: 14,
    gap: 10,
  },
  container: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: 16,
  },
  scannerScroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  scannerGridMobile: {
    flexDirection: 'column',
    gap: 24,
  },
  scannerGridDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 48,
    paddingVertical: 16,
  },
  scannerCopy: {
    gap: 14,
  },
  scannerCopyDesktop: {
    flex: 5,
    gap: 16,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 99, 79, 0.09)',
  },
  eyebrowText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08634F',
  },
  scannerH1: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    color: '#102C2A',
    letterSpacing: -0.4,
  },
  scannerH1Desktop: {
    fontSize: 42,
    lineHeight: 50,
    fontWeight: '700',
    color: '#102C2A',
    letterSpacing: -0.6,
  },
  scannerLead: {
    fontSize: 16,
    lineHeight: 24,
    color: '#48605B',
  },
  scannerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  cancelledLoginCard: {
    marginTop: 4,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.1)',
    gap: 8,
  },
  cancelledLoginTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#102C2A',
  },
  cancelledLoginSub: {
    fontSize: 14,
    lineHeight: 20,
    color: '#48605B',
    marginBottom: 4,
  },
  platformInfoCard: {
    marginTop: 6,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
  },
  platformInfoText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#48605B',
  },
  scannerStage: {
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
    padding: 18,
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.11,
    shadowRadius: 30,
    elevation: 4,
  },
  scannerStageDesktop: {
    flex: 7,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
    padding: 20,
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.11,
    shadowRadius: 30,
    elevation: 4,
  },
  reticleBoxStage: {
    minHeight: 296,
    borderRadius: 18,
    backgroundColor: '#EAF4F0',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  reticleFrame: {
    width: 196,
    height: 196,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerCamCircle: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: 'rgba(8, 99, 79, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cornerGreen: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#08634F',
  },
  cornerWhite: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: '#FFFFFF',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 10,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 10,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 10,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 10,
  },
  reticleCaption: {
    fontSize: 15,
    lineHeight: 22,
    color: '#48605B',
    textAlign: 'center',
    maxWidth: 310,
  },
  boldText: {
    fontWeight: '700',
    color: '#102C2A',
  },
  checkingHotelSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#48605B',
    textAlign: 'center',
  },
  cameraFrame: {
    height: 320,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0D1D1B',
  },
  camera: {
    flex: 1,
  },
  reticleOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanGuideBadge: {
    marginTop: 14,
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    backgroundColor: 'rgba(13, 29, 27, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  liquidDock: {
    marginTop: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(12, 24, 22, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  dockBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  dockBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  dockBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  dockBtnTextActive: {
    color: '#102C2A',
  },
  bareArcWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  bareArcLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#102C2A',
    textAlign: 'center',
  },
  formDesktopGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 24,
  },
  formMobileStack: {
    flexDirection: 'column',
    gap: 16,
  },
  hotelSideCardDesktop: {
    width: 300,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
  },
  hotelTopCardMobile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
  },
  verifiedBadgeSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#E5F4EE',
    marginBottom: 8,
  },
  verifiedBadgeSmallText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#08634F',
  },
  hotelCardName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#102C2A',
  },
  hotelCardCity: {
    fontSize: 14,
    color: '#48605B',
    marginTop: 2,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 16,
  },
  scrollContent: {
    paddingVertical: 16,
    paddingBottom: 48,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.08)',
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 3,
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    color: '#102C2A',
    marginBottom: 6,
  },
  lead: {
    fontSize: 16,
    lineHeight: 24,
    color: '#48605B',
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#102C2A',
    marginTop: 16,
    marginBottom: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  clearLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08634F',
    marginTop: 16,
  },
  input: {
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.16)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#102C2A',
    backgroundColor: '#FFFFFF',
    minHeight: 46,
  },
  textarea: {
    minHeight: 124,
    textAlignVertical: 'top',
  },
  counterText: {
    fontSize: 12,
    color: '#48605B',
    marginTop: 4,
    textAlign: 'right',
  },
  rowGapWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
  horizontalChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  bubble: {
    width: 48,
    height: 48,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(8, 99, 79, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  bubbleSelected: {
    backgroundColor: '#08634F',
    borderColor: '#08634F',
  },
  bubbleText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#102C2A',
  },
  bubbleTextSelected: {
    color: '#FFFFFF',
  },
  ratingLabelPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5F4EE',
  },
  ratingLabelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08634F',
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.15)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: '#08634F',
    borderColor: '#08634F',
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#102C2A',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  photoOptionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.12)',
    backgroundColor: '#FAFDFB',
    minHeight: 48,
  },
  photoOptionText: {
    flex: 1,
    fontSize: 14,
    color: '#102C2A',
    lineHeight: 20,
  },
  commitmentBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#EDF6F2',
    borderWidth: 1,
    borderColor: 'rgba(8, 99, 79, 0.18)',
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#08634F',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    backgroundColor: '#FFFFFF',
  },
  checkboxBoxChecked: {
    backgroundColor: '#08634F',
  },
  commitmentText: {
    flex: 1,
    fontSize: 13,
    color: '#102C2A',
    lineHeight: 19,
  },
  submitFooterRow: {
    marginTop: 18,
    gap: 10,
  },
  submitHelperText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#48605B',
  },
  fieldError: {
    fontSize: 13,
    color: '#B42318',
    marginTop: 6,
    fontWeight: '500',
  },
  btn: {
    minHeight: 46,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnHero: {
    minHeight: 50,
    paddingHorizontal: 22,
  },
  btnFull: {
    width: '100%',
  },
  btnPrimary: {
    backgroundColor: '#08634F',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  btnSecondary: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(16, 44, 42, 0.18)',
  },
  btnSecondaryText: {
    color: '#102C2A',
    fontSize: 15,
    fontWeight: '600',
  },
  btnDangerOutline: {
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: 'rgba(180, 35, 24, 0.25)',
  },
  btnDangerOutlineText: {
    color: '#B42318',
    fontSize: 15,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.42,
  },
  alertBox: {
    marginTop: 8,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FEF3F2',
    borderWidth: 1,
    borderColor: 'rgba(180, 35, 24, 0.25)',
  },
  alertHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  alertTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#B42318',
  },
  alertBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#7A271A',
    marginBottom: 12,
  },
  loginTopBar: {
    minHeight: 54,
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(16, 44, 42, 0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  loginBackBtn: {
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  loginBackText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#102C2A',
  },
  loginTitleCenter: {
    flex: 1,
    alignItems: 'center',
  },
  loginTopTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#102C2A',
  },
  loginTopSubtitle: {
    fontSize: 12,
    color: '#48605B',
  },
  loginRecheckBtn: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E5F4EE',
  },
  resultBadgeSuccess: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#E5F4EE',
    marginBottom: 12,
  },
  resultBadgeSuccessText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#08634F',
  },
  resultBadgeWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFF1D6',
    marginBottom: 12,
  },
  resultBadgeWarnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#723A08',
  },
  webViewVisible: {
    flex: 1,
  },
  webViewHidden: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    opacity: 0.01,
    zIndex: -1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(16, 44, 42, 0.36)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    paddingVertical: 26,
    paddingHorizontal: 28,
    alignItems: 'center',
    minWidth: 250,
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 44, 42, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#102C2A',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.2,
    shadowRadius: 32,
    elevation: 6,
  },
  modalIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: '#FEF3F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#102C2A',
    marginBottom: 8,
  },
  modalBody: {
    fontSize: 15,
    lineHeight: 22,
    color: '#48605B',
    marginBottom: 22,
  },
  modalActions: {
    gap: 10,
  },
});
