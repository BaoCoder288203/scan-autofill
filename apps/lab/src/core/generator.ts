import {
  DEFAULT_REFERENCE_DATE,
  TRIP_TYPE_OPTIONS,
  getAvailableTravelMonths,
  type ReviewFormDraft,
  type TripTypeValue,
} from './schema';

export const GENERATOR_VERSION = 'v2.0';

export type RatingMode = '4-5' | '1-5';

export type InvalidPresetKey =
  | 'missing-rating'
  | 'missing-date'
  | 'future-date'
  | 'missing-trip-type'
  | 'empty-title'
  | 'long-title'
  | 'short-body'
  | 'whitespace-body'
  | 'missing-terms';

export interface GeneratedPayload {
  seed: string;
  index: number;
  referenceDate: string;
  generatorVersion: string;
  rating: number;
  travelDate: string;
  tripType: TripTypeValue;
  title: string;
  body: string;
}

const UI_TOPICS = [
  'bộ đếm ký tự tiếng Việt',
  'trường chọn tháng lưu trú',
  'nhóm chip loại chuyến đi',
  'trạng thái bong bóng xếp hạng',
  'ô nhập tiêu đề giới hạn 120 ký tự',
  'khung tải ảnh xem trước cục bộ',
  'hộp thoại xác nhận mô phỏng',
  'bố cục hai cột trên màn hình rộng',
  'panel công cụ dạng bottom sheet',
  'thanh chuyển tab LiquidTabs',
  'trạng thái lỗi chuẩn aria-describedby',
  'biên nhận SIMULATED trong bộ nhớ',
];

const UI_ACTIONS = [
  'nhập liệu liên tục',
  'điền tự động theo seed',
  'chỉnh sửa thủ công sau điền',
  'kiểm tra cắt khoảng trắng đầu cuối',
  'đo đếm độ dài chuỗi UTF-16',
  'chuyển đổi qua lại bằng bàn phím',
  'xóa chọn và chọn lại giá trị',
  'thu gọn và mở rộng bảng công cụ',
  'khôi phục trạng thái mặc định',
  'xác thực dữ liệu trước khi gửi',
];

const UI_CONDITIONS = [
  'ở kích thước màn hình di động hẹp',
  'ở chế độ desktop hai cột',
  'khi bật tùy chọn giảm chuyển động',
  'khi dùng font Be Vietnam Pro cục bộ',
  'trong phiên làm việc không lưu trình duyệt',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createMulberry32(seedNum: number): () => number {
  let a = seedNum >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCombinationPool(seed: string, referenceDate: string): Array<{
  topic: string;
  action: string;
  condition: string;
}> {
  const pool: Array<{ topic: string; action: string; condition: string }> = [];
  for (const topic of UI_TOPICS) {
    for (const action of UI_ACTIONS) {
      for (const condition of UI_CONDITIONS) {
        pool.push({ topic, action, condition });
      }
    }
  }
  const rng = createMulberry32(
    hashString(`${seed}|${referenceDate}|${GENERATOR_VERSION}|pool`)
  );
  // Fisher-Yates deterministic shuffle without replacement
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }
  return pool;
}

export function generateSamplePayload(options: {
  seed: string;
  index: number;
  referenceDate?: string;
  ratingMode?: RatingMode;
}): GeneratedPayload {
  const seed = options.seed.trim() || 'hotel-lab-v2';
  const index = Math.max(0, Math.floor(options.index));
  const referenceDate = options.referenceDate || DEFAULT_REFERENCE_DATE;
  const ratingMode = options.ratingMode || '4-5';

  const rng = createMulberry32(
    hashString(`${seed}|${index}|${referenceDate}|${GENERATOR_VERSION}|${ratingMode}`)
  );

  const pool = buildCombinationPool(seed, referenceDate);
  const combo = pool[index % pool.length]!;

  const rating =
    ratingMode === '4-5'
      ? rng() < 0.5
        ? 4
        : 5
      : Math.floor(rng() * 5) + 1;

  const months = getAvailableTravelMonths(referenceDate);
  const travelDate =
    months[Math.floor(rng() * months.length)]?.value || referenceDate;

  const tripType =
    TRIP_TYPE_OPTIONS[Math.floor(rng() * TRIP_TYPE_OPTIONS.length)]?.value ||
    'BUSINESS';

  const paddedIdx = String(index + 1).padStart(3, '0');
  const shortCond = combo.condition.replace(/^ở |^khi |^trong /, '');
  const rawTitle = `[TEST] ${combo.topic}: ${combo.action} (${shortCond}) (${paddedIdx})`;
  const title = rawTitle.slice(0, 120);

  const body = `[TEST] Kịch bản kiểm thử ${paddedIdx}: thực hiện ${combo.action} cho ${combo.topic} ${combo.condition}. Seed ${seed}, tháng tham chiếu ${referenceDate}.`;

  return {
    seed,
    index,
    referenceDate,
    generatorVersion: GENERATOR_VERSION,
    rating,
    travelDate,
    tripType,
    title,
    body,
  };
}

export function payloadToDraft(
  payload: GeneratedPayload,
  termsAccepted = false
): ReviewFormDraft {
  return {
    rating: payload.rating,
    travelDate: payload.travelDate,
    tripType: payload.tripType,
    title: payload.title,
    body: payload.body,
    photos: [],
    termsAccepted,
  };
}

export function generateInvalidPreset(
  preset: InvalidPresetKey,
  referenceDate: string = DEFAULT_REFERENCE_DATE
): ReviewFormDraft {
  const base = payloadToDraft(
    generateSamplePayload({
      seed: 'invalid-preset',
      index: 0,
      referenceDate,
      ratingMode: '4-5',
    }),
    true
  );

  switch (preset) {
    case 'missing-rating':
      return { ...base, rating: null };
    case 'missing-date':
      return { ...base, travelDate: '' };
    case 'future-date':
      return { ...base, travelDate: '2099-01' };
    case 'missing-trip-type':
      return { ...base, tripType: null };
    case 'empty-title':
      return { ...base, title: '' };
    case 'long-title':
      return { ...base, title: `[TEST] ${'A'.repeat(114)}` }; // 121 chars
    case 'short-body':
      return { ...base, body: '[TEST] Ngắn hơn hai lăm' }; // 23 chars
    case 'whitespace-body':
      return { ...base, body: '                         ' };
    case 'missing-terms':
      return { ...base, termsAccepted: false };
  }
}
