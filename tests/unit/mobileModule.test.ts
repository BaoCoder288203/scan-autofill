import { describe, expect, it, vi } from 'vitest';
vi.mock("expo-file-system", () => ({ File: class {}, Paths: {} }));

vi.mock('react-native', () => ({
  AccessibilityInfo: { isReduceMotionEnabled: async () => false },
  Animated: {
    Value: class {
      setValue() {}
      interpolate() {
        return '0deg';
      }
    },
    View: () => null,
    timing: () => ({ start: () => {}, stop: () => {} }),
    loop: () => ({ start: () => {}, stop: () => {} }),
  },
  AppState: { addEventListener: () => ({ remove: () => {} }) },
  BackHandler: { addEventListener: () => ({ remove: () => {} }) },
  Easing: { linear: (x: number) => x },
  KeyboardAvoidingView: () => null,
  Linking: { openURL: async () => {} },
  Modal: () => null,
  Platform: { OS: 'ios' },
  Pressable: () => null,
  SafeAreaView: () => null,
  ScrollView: () => null,
  StyleSheet: { create: <T,>(styles: T) => styles },
  Text: () => null,
  TextInput: () => null,
  useWindowDimensions: () => ({ width: 390, height: 844 }),
  View: () => null,
}));

vi.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: () => null,
  SafeAreaView: () => null,
}));

vi.mock('react-native-svg', () => ({
  default: () => null,
  Circle: () => null,
  Line: () => null,
  Path: () => null,
  Polyline: () => null,
  Rect: () => null,
}));

vi.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [
    { granted: false },
    async () => ({ granted: false }),
  ],
}));

vi.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

vi.mock('react-native-webview', () => ({
  default: () => null,
}));

import {
  MSG_CHECKING_QR,
  MSG_CHECKING_SESSION,
  MSG_EXTERNAL_AUTH_UNVERIFIED,
  MSG_RECHECKING,
  MSG_SUBMITTING,
  POPUP_USED_BODY,
  POPUP_USED_TITLE,
  TRIPADVISOR_HOTEL_COMMITMENT,
  buildClassificationScript,
  buildFillAndSubmitScript,
  canDispatchUniqueSubmit,
  classifyTripadvisorDomSnapshot,
  createCommitmentFingerprint,
  isVerifiedTripadvisorReviewUrl,
  shouldAcceptBridgeMessage,
  validateReviewDraft,
  type PendingSubmitRecord,
  type ReviewDraft,
} from '../../apps/mobile/src/TripadvisorReviewModule';

const VALID_URL =
  'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html';

const BASE_DRAFT: ReviewDraft = {
  rating: 5,
  travelDate: '2026-12',
  tripType: 'COUPLES',
  reviewText:
    'Phòng sạch sẽ, nhân viên lễ tân hỗ trợ rất nhiệt tình.\nVị trí thuận tiện đi lại.',
  reviewTitle: 'Kỳ nghỉ tuyệt vời tại trung tâm',
  attachPhotosInWebView: false,
};

describe('TripadvisorReviewModule V2 Full Restore (01-04 & A-D)', () => {
  it('verifies Tripadvisor HTTPS review URL and geo/detail IDs strictly', () => {
    expect(isVerifiedTripadvisorReviewUrl(VALID_URL, '293925', '3673303')).toBe(
      true
    );
    expect(isVerifiedTripadvisorReviewUrl(VALID_URL, '293925', '9999999')).toBe(
      false
    );
    expect(
      isVerifiedTripadvisorReviewUrl(
        VALID_URL.replace('https://', 'http://'),
        '293925',
        '3673303'
      )
    ).toBe(false);
    expect(
      isVerifiedTripadvisorReviewUrl(
        'https://evil.example.com/UserReviewEdit-g293925-d3673303-Hotel.html',
        '293925',
        '3673303'
      )
    ).toBe(false);
  });

  it('requires AUTHENTICATED session before READY even when public review form is visible', () => {
    // Guest sees full public review form on Tripadvisor -> MUST return LOGIN_REQUIRED
    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Viết đánh giá cho khách sạn',
        authStatus: 'UNAUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 1,
        hasReviewText: true,
        hasReviewTitle: true,
        hasSubmitButton: true,
        submitDispatched: false,
      })
    ).toBe('LOGIN_REQUIRED');

    // Unknown auth state -> MUST return AUTH_UNKNOWN, never READY
    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Viết đánh giá cho khách sạn',
        authStatus: 'AUTH_UNKNOWN',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 1,
        hasReviewText: true,
        hasReviewTitle: true,
        hasSubmitButton: true,
        submitDispatched: false,
      })
    ).toBe('AUTH_UNKNOWN');

    // Verified AUTHENTICATED session + valid form -> READY
    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Viết đánh giá cho khách sạn',
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 1,
        hasReviewText: true,
        hasReviewTitle: true,
        hasSubmitButton: true,
        submitDispatched: false,
      })
    ).toBe('READY');
  });

  it('classifies CODE_USED, ALREADY_REVIEWED, and THANK_YOU_BEFORE_SEND before READY', () => {
    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Mã QR này đã được sử dụng trước đó.',
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 0,
        hasReviewText: false,
        hasReviewTitle: false,
        hasSubmitButton: false,
        submitDispatched: false,
      })
    ).toBe('CODE_USED');

    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Bạn đã đánh giá cơ sở này gần đây.',
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 0,
        hasReviewText: false,
        hasReviewTitle: false,
        hasSubmitButton: false,
        submitDispatched: false,
      })
    ).toBe('ALREADY_REVIEWED');

    const thankYouText =
      'Cảm ơn bạn đã mang đến cho khách du lịch tin sốt dẻo!\nBạn làm rất tốt! Đánh giá thêm?';

    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: thankYouText,
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 0,
        hasReviewText: false,
        hasReviewTitle: false,
        hasSubmitButton: false,
        submitDispatched: false,
      })
    ).toBe('THANK_YOU_BEFORE_SEND');

    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: thankYouText,
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 0,
        hasReviewText: false,
        hasReviewTitle: false,
        hasSubmitButton: false,
        submitDispatched: true,
      })
    ).toBe('RECEIVED');
  });

  it('does not misclassify a single "Cảm ơn" word as thank-you page', () => {
    expect(
      classifyTripadvisorDomSnapshot({
        url: VALID_URL,
        expectedGeoId: '293925',
        expectedDetailId: '3673303',
        bodyText: 'Cảm ơn quý khách',
        authStatus: 'AUTHENTICATED',
        hasPasswordOrLoginForm: false,
        hasCaptcha: false,
        matchingFormCount: 0,
        hasReviewText: false,
        hasReviewTitle: false,
        hasSubmitButton: false,
        submitDispatched: false,
      })
    ).toBe('UNRECOGNIZED');
  });

  it('drops stale WebView bridge callbacks by scanId, checkAttemptId, and submitAttemptId', () => {
    expect(
      shouldAcceptBridgeMessage(
        { type: 'PAGE_STATUS', scanId: 'scan-1', checkAttemptId: 'chk-1' },
        'scan-2',
        'chk-1',
        null
      )
    ).toBe(false);

    expect(
      shouldAcceptBridgeMessage(
        { type: 'PAGE_STATUS', scanId: 'scan-2', checkAttemptId: 'chk-1' },
        'scan-2',
        'chk-2',
        null
      )
    ).toBe(false);

    expect(
      shouldAcceptBridgeMessage(
        {
          type: 'SUBMIT_DISPATCHED',
          scanId: 'scan-2',
          checkAttemptId: 'chk-2',
          submitAttemptId: 'sub-1',
        },
        'scan-2',
        'chk-2',
        'sub-2'
      )
    ).toBe(false);

    expect(
      shouldAcceptBridgeMessage(
        {
          type: 'SUBMIT_DISPATCHED',
          scanId: 'scan-2',
          checkAttemptId: 'chk-2',
          submitAttemptId: 'sub-2',
        },
        'scan-2',
        'chk-2',
        'sub-2'
      )
    ).toBe(true);
  });

  it('prevents duplicate submit dispatch, blocks unauthenticated submit, and isolates commitment fingerprint', () => {
    const dispatched = new Set<string>();
    const pendingGrantedOnly: PendingSubmitRecord = {
      submitAttemptId: 'sub-1',
      accountKey: 'acct-A',
      hotelKey: 'g293925:d3673303',
      draftFingerprint: 'fp-1',
      commitmentFp: 'cfp-1',
      granted: true,
      clicked: false,
    };

    expect(
      canDispatchUniqueSubmit({
        dispatchedSet: dispatched,
        pendingRecord: pendingGrantedOnly,
        submitAttemptId: 'sub-1',
        commitmentVerified: true,
        formValid: true,
        sessionAuthenticated: false,
      })
    ).toBe(false);

    expect(
      canDispatchUniqueSubmit({
        dispatchedSet: dispatched,
        pendingRecord: pendingGrantedOnly,
        submitAttemptId: 'sub-1',
        commitmentVerified: true,
        formValid: true,
        sessionAuthenticated: true,
      })
    ).toBe(false);

    expect(
      canDispatchUniqueSubmit({
        dispatchedSet: dispatched,
        pendingRecord: { ...pendingGrantedOnly, clicked: true },
        submitAttemptId: 'sub-2',
        commitmentVerified: true,
        formValid: true,
        sessionAuthenticated: true,
      })
    ).toBe(false);

    dispatched.add('sub-1');
    expect(
      canDispatchUniqueSubmit({
        dispatchedSet: dispatched,
        pendingRecord: pendingGrantedOnly,
        submitAttemptId: 'sub-1',
        commitmentVerified: true,
        formValid: true,
        sessionAuthenticated: true,
      })
    ).toBe(false);

    expect(POPUP_USED_TITLE).toBe('Mã QR đã được sử dụng');
    expect(POPUP_USED_BODY).toBe(
      'Mã QR này đã được sử dụng trước đó. Vui lòng đăng nhập bằng tài khoản khác hoặc quét mã QR mới để tiếp tục.'
    );
    expect(MSG_CHECKING_SESSION).toBe('Đang kiểm tra phiên Tripadvisor…');
    expect(MSG_CHECKING_QR).toBe('Đang kiểm tra mã QR…');
    expect(MSG_RECHECKING).toBe('Đang kiểm tra lại…');
    expect(MSG_SUBMITTING).toBe('Đang gửi đánh giá…');
    expect(MSG_EXTERNAL_AUTH_UNVERIFIED).toBe(
      'Chưa xác nhận được đăng nhập trong ứng dụng. Vui lòng thử phương thức khác trên Tripadvisor.'
    );

    const fp1 = createCommitmentFingerprint({
      draft: BASE_DRAFT,
      accountKey: 'acct-A',
      hotelKey: 'g293925:d3673303',
    });
    const fp2 = createCommitmentFingerprint({
      draft: BASE_DRAFT,
      accountKey: 'acct-B',
      hotelKey: 'g293925:d3673303',
    });
    expect(fp1).not.toBe(fp2);
  });

  it('validates 24/25 body and 120/121 title boundaries without truncating', () => {
    expect(validateReviewDraft(BASE_DRAFT)).toEqual({});
    const boundary24 = validateReviewDraft({
      ...BASE_DRAFT,
      reviewText: 'a'.repeat(24),
    });
    expect(boundary24.reviewText).toBeTruthy();

    const boundary25 = validateReviewDraft({
      ...BASE_DRAFT,
      reviewText: 'a'.repeat(25),
      reviewTitle: 'T'.repeat(120),
    });
    expect(boundary25).toEqual({});

    const boundary121 = validateReviewDraft({
      ...BASE_DRAFT,
      reviewTitle: 'T'.repeat(121),
    });
    expect(boundary121.reviewTitle).toContain('120');
  });

  it('builds syntactically valid injected JS with IdP host guard and safe JSON escaping', () => {
    const classifyJs = buildClassificationScript({
      scanId: 'scan-1',
      checkAttemptId: 'chk-1',
      expectedGeoId: '293925',
      expectedDetailId: '3673303',
      submitDispatched: false,
      mode: 'WATCH_LOGIN',
      autoClickSignIn: true,
    });
    expect(classifyJs).toContain('EXTERNAL_AUTH_PAGE');
    expect(() => new Function(classifyJs)).not.toThrow();

    const fillJs = buildFillAndSubmitScript({
      accountId: 'acct-A',
      scanId: 'scan-1',
      checkAttemptId: 'chk-2',
      submitAttemptId: 'sub-1',
      expectedGeoId: '293925',
      expectedDetailId: '3673303',
      draft: {
        ...BASE_DRAFT,
        reviewText:
          'Khách sạn "tuyệt vời" — có dấu nháy \' và xuống dòng\nOK đủ 25 ký tự.',
      },
      commitmentText: TRIPADVISOR_HOTEL_COMMITMENT,
    });
    expect(() => new Function(fillJs)).not.toThrow();
  });
});
