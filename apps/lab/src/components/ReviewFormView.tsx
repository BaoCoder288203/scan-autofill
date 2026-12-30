import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { HelpCircle, ImagePlus, Send, Trash2, X } from 'lucide-react';
import { type ParsedHotelQr } from '@scan-core/index';
import { BareArc } from '@ui-fragma/index';
import {
  MAX_PHOTOS,
  MAX_TITLE_LENGTH,
  MIN_BODY_LENGTH,
  RATING_LABELS,
  TRIP_TYPE_OPTIONS,
  getAvailableTravelMonths,
  validatePhotoFile,
  type PhotoAttachment,
  type ReviewFormDraft,
  type TripTypeValue,
  type ValidationErrors,
} from '../core/schema';

export interface ReviewFormViewProps {
  hotel: ParsedHotelQr;
  draft: ReviewFormDraft;
  errors: ValidationErrors;
  submitError: string | null;
  submitting: boolean;
  referenceDate: string;
  onDraftChange: (updater: (prev: ReviewFormDraft) => ReviewFormDraft) => void;
  onSubmit: () => void;
}

export function ReviewFormView({
  hotel,
  draft,
  errors,
  submitError,
  submitting,
  referenceDate,
  onDraftChange,
  onSubmit,
}: ReviewFormViewProps) {
  const [tipsOpen, setTipsOpen] = useState(false);
  const [photoLocalError, setPhotoLocalError] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const ratingGroupRef = useRef<HTMLDivElement | null>(null);
  const dateSelectRef = useRef<HTMLSelectElement | null>(null);
  const tripTypeRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const termsRef = useRef<HTMLInputElement | null>(null);

  const months = getAvailableTravelMonths(referenceDate);

  useEffect(() => {
    const firstKey = Object.keys(errors)[0] as keyof ValidationErrors | undefined;
    if (!firstKey) return;
    if (firstKey === 'rating') {
      ratingGroupRef.current?.querySelector('input')?.focus();
    } else if (firstKey === 'travelDate') {
      dateSelectRef.current?.focus();
    } else if (firstKey === 'tripType') {
      tripTypeRef.current?.querySelector('input')?.focus();
    } else if (firstKey === 'body') {
      bodyRef.current?.focus();
    } else if (firstKey === 'title') {
      titleRef.current?.focus();
    } else if (firstKey === 'termsAccepted') {
      termsRef.current?.focus();
    }
  }, [errors]);

  const handlePhotoFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setPhotoLocalError(null);
    const remaining = MAX_PHOTOS - draft.photos.length;
    if (files.length > remaining) {
      setPhotoLocalError(`Chỉ được thêm tối đa ${MAX_PHOTOS} ảnh.`);
      return;
    }

    const added: PhotoAttachment[] = [];
    for (const file of files) {
      const err = validatePhotoFile(file);
      if (err) {
        setPhotoLocalError(err);
        for (const p of added) {
          URL.revokeObjectURL(p.previewUrl);
        }
        return;
      }
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl: URL.createObjectURL(file),
      });
    }

    onDraftChange((prev) => ({
      ...prev,
      photos: [...prev.photos, ...added],
    }));
  };

  const handleRemovePhoto = (id: string) => {
    onDraftChange((prev) => {
      const target = prev.photos.find((p) => p.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return {
        ...prev,
        photos: prev.photos.filter((p) => p.id !== id),
      };
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  const bodyTrimmedLen = draft.body.trim().length;
  const combinedPhotoError = photoLocalError || errors.photos;

  return (
    <div className="lab-card">
      <div style={{ marginBottom: 20 }}>
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: 'var(--ha-cta)',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {hotel.hotelName} · g{hotel.geoId} · d{hotel.detailId}
        </div>
        <h1 style={{ margin: '6px 0 0', fontSize: 24, lineHeight: 1.25 }}>
          Form đánh giá mô phỏng
        </h1>
      </div>

      {submitError ? (
        <div className="lab-alert" role="alert" style={{ marginBottom: 16 }}>
          {submitError}
        </div>
      ) : null}

      <form className="lab-form" onSubmit={handleFormSubmit} noValidate>
        {/* 1. Rating */}
        <div className="lab-field">
          <span className="lab-label">
            Bạn xếp hạng trải nghiệm của mình bao nhiêu bong bóng?
          </span>
          <div
            ref={ratingGroupRef}
            role="radiogroup"
            aria-label="Xếp hạng của khách du lịch"
            aria-describedby={errors.rating ? 'ratingError' : undefined}
            className="lab-rating-row"
          >
            {[1, 2, 3, 4, 5].map((val) => {
              const selected = draft.rating === val;
              return (
                <label
                  key={val}
                  className="lab-bubble-label"
                  data-selected={selected ? 'true' : 'false'}
                >
                  <input
                    type="radio"
                    name="traveler-rating"
                    value={String(val)}
                    checked={selected}
                    aria-label={`${val} trên 5 bong bóng`}
                    aria-invalid={Boolean(errors.rating)}
                    onChange={() =>
                      onDraftChange((prev) => ({ ...prev, rating: val }))
                    }
                  />
                  <span>{val}</span>
                </label>
              );
            })}
            {draft.rating ? (
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ha-cta)' }}>
                {RATING_LABELS[draft.rating]}
              </span>
            ) : null}
          </div>
          {errors.rating ? (
            <span id="ratingError" className="lab-field-error">
              {errors.rating}
            </span>
          ) : null}
        </div>

        {/* 2. Travel Date */}
        <div className="lab-field">
          <label className="lab-label" htmlFor="travel-date-select">
            Bạn đi khi nào?
          </label>
          <div className="lab-date-row">
            <select
              ref={dateSelectRef}
              id="travel-date-select"
              data-automation="travel-date-trigger"
              className="lab-select"
              style={{ flex: 1, minWidth: 200 }}
              value={draft.travelDate}
              aria-invalid={Boolean(errors.travelDate)}
              aria-describedby={errors.travelDate ? 'travelDateError' : undefined}
              onChange={(e) =>
                onDraftChange((prev) => ({ ...prev, travelDate: e.target.value }))
              }
            >
              <option value="">-- Chọn tháng --</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="ha-btn ha-btn-secondary lab-btn-sm"
              onClick={() =>
                onDraftChange((prev) => ({ ...prev, travelDate: '' }))
              }
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Xóa tháng</span>
            </button>
          </div>
          {errors.travelDate ? (
            <span id="travelDateError" className="lab-field-error">
              {errors.travelDate}
            </span>
          ) : null}
        </div>

        {/* 3. Trip Type */}
        <div className="lab-field">
          <span className="lab-label">Bạn đã đi cùng ai?</span>
          <div
            ref={tripTypeRef}
            className="lab-chips-row"
            aria-describedby={errors.tripType ? 'tripTypeError' : undefined}
          >
            {TRIP_TYPE_OPTIONS.map((opt) => {
              const selected = draft.tripType === opt.value;
              return (
                <label
                  key={opt.value}
                  className="lab-chip"
                  data-selected={selected ? 'true' : 'false'}
                >
                  <input
                    type="checkbox"
                    value={opt.value}
                    data-automation={`trip-type-${opt.value}`}
                    checked={selected}
                    aria-invalid={Boolean(errors.tripType)}
                    onChange={() =>
                      onDraftChange((prev) => ({
                        ...prev,
                        tripType:
                          prev.tripType === opt.value
                            ? null
                            : (opt.value as TripTypeValue),
                      }))
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              );
            })}
          </div>
          {errors.tripType ? (
            <span id="tripTypeError" className="lab-field-error">
              {errors.tripType}
            </span>
          ) : null}
        </div>

        {/* 4. Review Text */}
        <div className="lab-field">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <label className="lab-label" htmlFor="review-text">
              Viết đánh giá
            </label>
            <button
              type="button"
              className="ha-icon-btn"
              style={{ minHeight: 36, padding: '0 10px', fontSize: 13 }}
              aria-expanded={tipsOpen}
              onClick={() => setTipsOpen((v) => !v)}
            >
              <HelpCircle size={15} aria-hidden="true" />
              <span style={{ marginLeft: 4 }}>Mẹo viết</span>
            </button>
          </div>

          {tipsOpen ? (
            <div className="lab-preview-box" role="note">
              Đây là form kiểm thử cục bộ. Dữ liệu mẫu luôn có tiền tố{' '}
              <code>[TEST]</code> và yêu cầu tối thiểu {MIN_BODY_LENGTH} ký tự sau
              khi bỏ khoảng trắng.
            </div>
          ) : null}

          <textarea
            ref={bodyRef}
            id="review-text"
            data-automation="reviewFormReviewInput"
            className="lab-textarea"
            rows={5}
            minLength={MIN_BODY_LENGTH}
            placeholder="Chia sẻ trải nghiệm kiểm thử của bạn…"
            value={draft.body}
            aria-invalid={Boolean(errors.body)}
            aria-describedby={errors.body ? 'reviewTextError' : undefined}
            onChange={(e) =>
              onDraftChange((prev) => ({ ...prev, body: e.target.value }))
            }
          />
          <div className="lab-counter-row">
            <span>
              {bodyTrimmedLen}/{MIN_BODY_LENGTH} tối thiểu
            </span>
          </div>
          {errors.body ? (
            <span id="reviewTextError" className="lab-field-error">
              {errors.body}
            </span>
          ) : null}
        </div>

        {/* 5. Review Title */}
        <div className="lab-field">
          <label className="lab-label" htmlFor="review-title">
            Viết tiêu đề cho đánh giá của bạn
          </label>
          <input
            ref={titleRef}
            id="review-title"
            type="text"
            className="lab-input"
            data-maxlength={String(MAX_TITLE_LENGTH)}
            placeholder="Cung cấp thông tin về trải nghiệm của bạn"
            value={draft.title}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'reviewTitleError' : undefined}
            onChange={(e) =>
              onDraftChange((prev) => ({ ...prev, title: e.target.value }))
            }
          />
          <div className="lab-counter-row">
            <span>
              {draft.title.length}/{MAX_TITLE_LENGTH} ký tự
            </span>
          </div>
          {errors.title ? (
            <span id="reviewTitleError" className="lab-field-error">
              {errors.title}
            </span>
          ) : null}
        </div>

        {/* 6. Photos */}
        <div className="lab-field">
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span className="lab-label">Thêm một số ảnh</span>
            <span className="lab-sublabel">Tùy chọn (tối đa {MAX_PHOTOS})</span>
          </div>

          <button
            type="button"
            className="lab-photo-drop"
            data-automation="photo-upload-trigger"
            onClick={() => photoInputRef.current?.click()}
          >
            <ImagePlus size={20} color="#08634F" aria-hidden="true" />
            <span style={{ fontWeight: 600, fontSize: 14 }}>Nhấp để thêm ảnh</span>
            <span className="lab-sublabel">JPG, JPEG, GIF, PNG · tối đa 5 MiB/ảnh</span>
          </button>

          <input
            ref={photoInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.gif,.png"
            style={{ display: 'none' }}
            aria-label="Chọn ảnh đính kèm"
            onChange={handlePhotoFiles}
          />

          {draft.photos.length > 0 ? (
            <div className="lab-photo-grid">
              {draft.photos.map((photo) => (
                <div key={photo.id} className="lab-photo-thumb">
                  <img src={photo.previewUrl} alt={photo.name} />
                  <button
                    type="button"
                    className="lab-photo-remove"
                    aria-label={`Xóa ảnh ${photo.name}`}
                    onClick={() => handleRemovePhoto(photo.id)}
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {combinedPhotoError ? (
            <span className="lab-field-error" role="alert">
              {combinedPhotoError}
            </span>
          ) : null}
        </div>

        {/* 7. Terms */}
        <div className="lab-field">
          <label className="lab-terms-row">
            <input
              ref={termsRef}
              type="checkbox"
              value="termsAccepted"
              checked={draft.termsAccepted}
              aria-invalid={Boolean(errors.termsAccepted)}
              aria-describedby={errors.termsAccepted ? 'termsError' : undefined}
              onChange={(e) =>
                onDraftChange((prev) => ({
                  ...prev,
                  termsAccepted: e.target.checked,
                }))
              }
            />
            <span>Tôi xác nhận đây là dữ liệu kiểm thử trên máy này.</span>
          </label>
          {errors.termsAccepted ? (
            <span id="termsError" className="lab-field-error">
              {errors.termsAccepted}
            </span>
          ) : null}
        </div>

        {/* 8. Submit */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button
            type="submit"
            data-automation="submit"
            className="ha-btn ha-btn-primary"
            disabled={submitting}
          >
            <Send size={17} aria-hidden="true" />
            <span>Gửi đánh giá · Mô phỏng</span>
          </button>
          {submitting ? <BareArc label="Đang gửi mô phỏng..." size="sm" /> : null}
        </div>
      </form>
    </div>
  );
}
