import { ALLOWED_TRIPADVISOR_HOSTS } from '@scan-core/parser';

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
export const MAX_LOGIN_RETURN_REDIRECTS = 1;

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
  'CODE_USED' | 'ALREADY_REVIEWED' | 'THANK_YOU_BEFORE_SEND';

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
    const match =
      /^\/UserReviewEdit-g(\d+)-d(\d+)-([A-Za-z0-9_-]+)\.html$/i.exec(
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
    normBody.includes(
      'cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo!'
    ) && normBody.includes('bạn làm rất tốt! đánh giá thêm?');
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
      : 'AUTH_UNKNOWN');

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
  if (!msg || typeof msg !== 'object') return false;
  if ((msg.submitAttemptId ?? null) !== activeSubmitAttemptId) return false;
  if (!activeScanId || msg.scanId !== activeScanId) return false;
  if (!activeCheckAttemptId || msg.checkAttemptId !== activeCheckAttemptId) {
    return false;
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
  if (params.pendingRecord?.granted || params.pendingRecord?.clicked)
    return false;
  return true;
}

export function trustedPage(url: string) {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      !parsed.port &&
      !parsed.username &&
      !parsed.password &&
      ALLOWED_TRIPADVISOR_HOSTS.has(parsed.hostname)
    );
  } catch {
    return false;
  }
}
