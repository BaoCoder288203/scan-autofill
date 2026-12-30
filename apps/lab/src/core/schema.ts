export type TripTypeValue =
  | 'BUSINESS'
  | 'COUPLES'
  | 'FAMILY'
  | 'FRIENDS'
  | 'SOLO';

export interface PhotoAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl: string;
}

export interface ReviewFormDraft {
  rating: number | null;
  travelDate: string;
  tripType: TripTypeValue | null;
  title: string;
  body: string;
  photos: PhotoAttachment[];
  termsAccepted: boolean;
}

export type ValidationErrors = Partial<
  Record<
    | 'rating'
    | 'travelDate'
    | 'tripType'
    | 'title'
    | 'body'
    | 'photos'
    | 'termsAccepted',
    string
  >
>;

export const DEFAULT_REFERENCE_DATE = '2026-12';
export const MIN_BODY_LENGTH = 25;
export const MAX_TITLE_LENGTH = 120;
export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const RATING_LABELS: Record<number, string> = {
  1: 'Kinh khủng',
  2: 'Tồi tệ',
  3: 'Trung bình',
  4: 'Rất tốt',
  5: 'Tuyệt vời',
};

export const TRIP_TYPE_OPTIONS: Array<{ value: TripTypeValue; label: string }> = [
  { value: 'BUSINESS', label: 'Khách công tác' },
  { value: 'COUPLES', label: 'Cặp đôi' },
  { value: 'FAMILY', label: 'Gia đình' },
  { value: 'FRIENDS', label: 'Bạn bè' },
  { value: 'SOLO', label: 'Một mình' },
];

export interface TravelMonthOption {
  value: string;
  label: string;
}

export function formatTravelMonthLabel(ym: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return ym;
  const year = match[1];
  const month = Number(match[2]);
  return `Tháng ${month} ${year}`;
}

export function getAvailableTravelMonths(
  referenceDate: string = DEFAULT_REFERENCE_DATE
): TravelMonthOption[] {
  const match = /^(\d{4})-(\d{2})$/.exec(referenceDate.trim());
  const baseYear = match ? Number(match[1]) : 2026;
  const baseMonth = match ? Number(match[2]) : 12;

  const options: TravelMonthOption[] = [];
  for (let i = 0; i < 12; i += 1) {
    let m = baseMonth - i;
    let y = baseYear;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const ym = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;
    options.push({
      value: ym,
      label: formatTravelMonthLabel(ym),
    });
  }
  return options;
}

const ALLOWED_PHOTO_EXTENSIONS = /\.(jpg|jpeg|gif|png)$/i;
const ALLOWED_PHOTO_MIME = /^image\/(jpeg|jpg|gif|png)$/i;

export function validatePhotoFile(file: {
  name: string;
  size: number;
  type: string;
}): string | null {
  const validMime = file.type ? ALLOWED_PHOTO_MIME.test(file.type) : false;
  const validExt = ALLOWED_PHOTO_EXTENSIONS.test(file.name);
  if (!validMime && !validExt) {
    return `Tệp "${file.name}" không đúng định dạng JPG, JPEG, GIF hoặc PNG.`;
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return `Ảnh "${file.name}" vượt quá giới hạn 5 MiB.`;
  }
  return null;
}

export function validateReviewForm(
  draft: ReviewFormDraft,
  referenceDate: string = DEFAULT_REFERENCE_DATE
): ValidationErrors {
  const errors: ValidationErrors = {};

  if (
    draft.rating === null ||
    !Number.isInteger(draft.rating) ||
    draft.rating < 1 ||
    draft.rating > 5
  ) {
    errors.rating = 'Vui lòng chọn mức xếp hạng từ 1 đến 5 bong bóng.';
  }

  const validMonths = new Set(
    getAvailableTravelMonths(referenceDate).map((m) => m.value)
  );
  if (!draft.travelDate.trim()) {
    errors.travelDate = 'Vui lòng chọn tháng bạn đã lưu trú.';
  } else if (draft.travelDate > referenceDate) {
    errors.travelDate = 'Không được chọn tháng trong tương lai.';
  } else if (!validMonths.has(draft.travelDate)) {
    errors.travelDate = 'Tháng lưu trú phải nằm trong 12 tháng gần nhất.';
  }

  if (!draft.tripType) {
    errors.tripType = 'Vui lòng chọn loại chuyến đi.';
  }

  const trimmedTitle = draft.title.trim();
  if (!trimmedTitle) {
    errors.title = 'Vui lòng nhập tiêu đề đánh giá.';
  } else if (draft.title.length > MAX_TITLE_LENGTH) {
    errors.title = `Tiêu đề tối đa ${MAX_TITLE_LENGTH} ký tự (hiện ${draft.title.length}).`;
  }

  const trimmedBody = draft.body.trim();
  if (trimmedBody.length < MIN_BODY_LENGTH) {
    errors.body = `Nội dung đánh giá cần tối thiểu ${MIN_BODY_LENGTH} ký tự sau khi bỏ khoảng trắng (hiện ${trimmedBody.length}).`;
  }

  if (draft.photos.length > MAX_PHOTOS) {
    errors.photos = `Chỉ được đính kèm tối đa ${MAX_PHOTOS} ảnh.`;
  } else {
    for (const p of draft.photos) {
      const photoErr = validatePhotoFile(p);
      if (photoErr) {
        errors.photos = photoErr;
        break;
      }
    }
  }

  if (!draft.termsAccepted) {
    errors.termsAccepted =
      'Vui lòng xác nhận đây là dữ liệu kiểm thử trên máy này.';
  }

  return errors;
}

export function createEmptyDraft(
  referenceDate: string = DEFAULT_REFERENCE_DATE
): ReviewFormDraft {
  return {
    rating: null,
    travelDate: referenceDate,
    tripType: null,
    title: '',
    body: '',
    photos: [],
    termsAccepted: false,
  };
}
