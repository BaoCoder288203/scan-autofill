import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { type ParsedHotelQr } from '@scan-core/index';
import { BareArc, LucentHeader, StatusBanner, StudioShell } from '@ui-fragma/index';
import { ConfirmedHotelView } from './components/ConfirmedHotelView';
import { InspectorPanel } from './components/InspectorPanel';
import { LabLandingView } from './components/LabLandingView';
import { ReceiptView } from './components/ReceiptView';
import { ReviewFormView } from './components/ReviewFormView';
import {
  generateInvalidPreset,
  generateSamplePayload,
  payloadToDraft,
  type InvalidPresetKey,
  type RatingMode,
} from './core/generator';
import {
  DEFAULT_REFERENCE_DATE,
  createEmptyDraft,
  validateReviewForm,
  type ReviewFormDraft,
} from './core/schema';
import {
  clearMockSessionStorage,
  loadMockSession,
  saveMockSession,
  type InspectorTab,
  type MockSessionState,
} from './core/session';
import {
  INITIAL_LAB_STATE,
  labReducer,
  mockSubmit,
} from './core/stateMachine';

type LabRoute = 'landing' | 'confirmed' | 'login' | 'form';

export function App() {
  const [route, setRoute] = useState<LabRoute>('landing');
  const [hotel, setHotel] = useState<ParsedHotelQr | null>(null);
  const [compactHeader, setCompactHeader] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [session, setSession] = useState<MockSessionState>(() => loadMockSession());
  const [seed, setSeed] = useState('hotel-lab-v2');
  const [index, setIndex] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [delayMs, setDelayMs] = useState(0);

  const [draft, setDraft] = useState<ReviewFormDraft>(() =>
    createEmptyDraft(DEFAULT_REFERENCE_DATE)
  );
  const [state, dispatch] = useReducer(labReducer, INITIAL_LAB_STATE);

  const submittingRef = useRef(false);
  const runCounterRef = useRef(0);
  const batchCancelledRef = useRef(false);

  useEffect(() => {
    const onScroll = () => setCompactHeader(window.scrollY > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const updateSession = useCallback(
    (updater: (prev: MockSessionState) => MockSessionState) => {
      setSession((prev) => saveMockSession(updater(prev)));
    },
    []
  );

  const preview = useMemo(
    () =>
      generateSamplePayload({
        seed,
        index,
        referenceDate,
        ratingMode: session.ratingMode,
      }),
    [seed, index, referenceDate, session.ratingMode]
  );

  const revokeDraftPhotos = useCallback((current: ReviewFormDraft) => {
    for (const p of current.photos) {
      URL.revokeObjectURL(p.previewUrl);
    }
  }, []);

  const submitDraftPayload = useCallback(
    async (
      targetDraft: ReviewFormDraft,
      meta: { seed: string; index: number },
      bypassSessionGuard = false
    ): Promise<boolean> => {
      if (!hotel || submittingRef.current) return false;

      if (
        !bypassSessionGuard &&
        (!session.authenticated || session.expired || session.loggedOut)
      ) {
        setDraft((prev) => ({ ...prev, termsAccepted: false }));
        setRoute('login');
        return false;
      }

      const errors = validateReviewForm(targetDraft, referenceDate);
      if (Object.keys(errors).length > 0) {
        dispatch({ type: 'VALIDATION_FAILED', errors });
        return false;
      }

      const runId = `${Date.now()}-${++runCounterRef.current}`;
      submittingRef.current = true;
      dispatch({ type: 'START_SUBMIT', runId });

      try {
        const receipt = await mockSubmit({
          draft: targetDraft,
          hotel,
          seed: meta.seed,
          index: meta.index,
          runId,
          delayMs,
          referenceDate,
        });
        dispatch({ type: 'SUBMIT_SUCCESS', receipt });
        return true;
      } catch (err) {
        dispatch({
          type: 'SUBMIT_ERROR',
          runId,
          message:
            err instanceof Error ? err.message : 'Lỗi khi gửi đánh giá mô phỏng.',
        });
        return false;
      } finally {
        submittingRef.current = false;
      }
    },
    [delayMs, hotel, referenceDate, session.authenticated, session.expired, session.loggedOut]
  );

  const handleOpenFormWithSessionGuard = useCallback(() => {
    dispatch({ type: 'RESET' });
    if (session.authenticated && !session.expired && !session.loggedOut) {
      setRoute('form');
    } else {
      setRoute('login');
    }
  }, [session.authenticated, session.expired, session.loggedOut]);

  const handleFillForm = useCallback(() => {
    revokeDraftPhotos(draft);
    setDraft(payloadToDraft(preview, false));
    dispatch({ type: 'MARK_FILLED' });
  }, [draft, preview, revokeDraftPhotos]);

  const handleApplyInvalidPreset = useCallback(
    (preset: InvalidPresetKey) => {
      revokeDraftPhotos(draft);
      setDraft(generateInvalidPreset(preset, referenceDate));
      dispatch({ type: 'MARK_FILLED' });
    },
    [draft, referenceDate, revokeDraftPhotos]
  );

  const handleRunBatch = useCallback(
    async (count: 10 | 100 | 300) => {
      if (!hotel || submittingRef.current) return;
      batchCancelledRef.current = false;
      dispatch({ type: 'BATCH_START', total: count });

      for (let i = 0; i < count; i += 1) {
        if (batchCancelledRef.current) break;

        const payload = generateSamplePayload({
          seed,
          index: i,
          referenceDate,
          ratingMode: session.ratingMode,
        });
        const nextDraft = payloadToDraft(payload, true);
        setIndex(i);
        setDraft(nextDraft);

        const ok = await submitDraftPayload(
          nextDraft,
          {
            seed: payload.seed,
            index: payload.index,
          },
          true
        );
        dispatch({ type: 'BATCH_STEP', passed: ok, index: i });
      }

      dispatch({ type: 'BATCH_FINISH' });
    },
    [hotel, referenceDate, seed, session.ratingMode, submitDraftPayload]
  );

  const handleCancelBatch = useCallback(() => {
    batchCancelledRef.current = true;
    dispatch({ type: 'BATCH_CANCEL' });
  }, []);

  const handleReset = useCallback(() => {
    submittingRef.current = false;
    revokeDraftPhotos(draft);
    setDraft(createEmptyDraft(referenceDate));
    dispatch({ type: 'RESET' });
  }, [draft, referenceDate, revokeDraftPhotos]);

  const handleClearSession = useCallback(() => {
    clearMockSessionStorage();
    setSession(loadMockSession());
    dispatch({ type: 'CLEAR_HISTORY' });
  }, []);

  return (
    <div className="ha-page-bg ha-lab-root">
      <StatusBanner text="MÔ PHỎNG LOCAL · KHÔNG ĐĂNG THẬT" />

      <LucentHeader
        title="Hotel Assistant"
        compact={compactHeader}
        helpOpen={helpOpen}
        onHelpToggle={() => setHelpOpen((v) => !v)}
        onHelpClose={() => setHelpOpen(false)}
        helpContent={
          <div>
            <strong>Chế độ Local Lab</strong>
            <p style={{ margin: '8px 0 0' }}>
              Mọi thao tác quét QR, điền thử và gửi đánh giá đều chạy hoàn toàn trong
              bộ nhớ máy cục bộ với trạng thái <code>SIMULATED</code>.
            </p>
          </div>
        }
      />

      {route === 'landing' ? (
        <LabLandingView
          onDecodedHotel={(decoded) => {
            setHotel(decoded);
            setRoute('confirmed');
          }}
        />
      ) : null}

      {route === 'confirmed' && hotel ? (
        <ConfirmedHotelView
          hotel={hotel}
          onOpenForm={handleOpenFormWithSessionGuard}
          onRescan={() => {
            setHotel(null);
            setRoute('landing');
          }}
        />
      ) : null}

      {route === 'login' && hotel ? (
        <main className="lab-main-single" style={{ maxWidth: 520, margin: '32px auto', padding: '0 20px' }}>
          <section className="lab-card" aria-labelledby="lab-login-heading">
            <BareArc label="Kiểm tra phiên mô phỏng" size="sm" />
            <h1 id="lab-login-heading" style={{ margin: '12px 0 8px', fontSize: 24 }}>
              Đăng nhập mô phỏng
            </h1>
            <p style={{ margin: '0 0 16px', color: 'var(--ha-ink-muted)' }}>
              Khách sạn: <strong>{hotel.hotelName}</strong> · g{hotel.geoId} · d{hotel.detailId}
            </p>
            <label className="lab-terms-row" style={{ marginBottom: 18 }}>
              <input
                type="checkbox"
                checked={session.remember}
                onChange={(e) =>
                  updateSession((prev) => ({
                    ...prev,
                    remember: e.target.checked,
                  }))
                }
              />
              <span>Nhớ trên thiết bị cá nhân (7 ngày · chỉ lưu phiên mô phỏng)</span>
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ha-btn ha-btn-primary"
                onClick={() => {
                  updateSession((prev) => ({
                    ...prev,
                    authenticated: true,
                    expired: false,
                    loggedOut: false,
                    expiresAt: Date.now() + 7 * 24 * 3600_000,
                  }));
                  setRoute('form');
                }}
              >
                Đăng nhập mô phỏng
              </button>
              <button
                type="button"
                className="ha-btn ha-btn-secondary"
                onClick={() => setRoute('confirmed')}
              >
                Hủy
              </button>
            </div>
          </section>
        </main>
      ) : null}

      {route === 'form' && hotel ? (
        <StudioShell
          inspectorTitle="Công cụ kiểm thử"
          inspectorOpen={session.inspectorOpen}
          onInspectorOpenChange={(open) =>
            updateSession((prev) => ({ ...prev, inspectorOpen: open }))
          }
          inspector={
            <InspectorPanel
              activeTab={session.activeTab}
              onTabChange={(tab: InspectorTab) =>
                updateSession((prev) => ({ ...prev, activeTab: tab }))
              }
              seed={seed}
              onSeedChange={setSeed}
              index={index}
              onIndexChange={setIndex}
              referenceDate={referenceDate}
              onReferenceDateChange={setReferenceDate}
              delayMs={delayMs}
              onDelayMsChange={setDelayMs}
              ratingMode={session.ratingMode}
              onRatingModeChange={(mode: RatingMode) =>
                updateSession((prev) => ({ ...prev, ratingMode: mode }))
              }
              preview={preview}
              onGenerateNext={() => {
                setIndex((i) => i + 1);
                dispatch({ type: 'MARK_GENERATED' });
              }}
              onReuseSeed={() => {
                dispatch({ type: 'MARK_GENERATED' });
              }}
              onFillForm={handleFillForm}
              onApplyInvalidPreset={handleApplyInvalidPreset}
              onSubmitDraft={() =>
                void submitDraftPayload(draft, { seed, index })
              }
              onReset={handleReset}
              submitting={state.phase === 'submitting'}
              batch={state.batch}
              onRunBatch={(count) => void handleRunBatch(count)}
              onCancelBatch={handleCancelBatch}
              receipts={state.receipts}
              session={session}
              onToggleRemember={(remember) =>
                updateSession((prev) => ({ ...prev, remember }))
              }
              onSimulateExpire={() => {
                setDraft((prev) => ({ ...prev, termsAccepted: false }));
                updateSession((prev) => ({
                  ...prev,
                  authenticated: false,
                  expired: true,
                  expiresAt: Date.now() - 1000,
                }));
              }}
              onLogoutSession={() => {
                revokeDraftPhotos(draft);
                setDraft(createEmptyDraft(referenceDate));
                dispatch({ type: 'CLEAR_HISTORY' });
                updateSession((prev) => ({
                  ...prev,
                  authenticated: false,
                  loggedOut: true,
                }));
                setRoute('login');
              }}
              onClearSession={handleClearSession}
            />
          }
        >
          {state.phase === 'success' && state.latestReceipt ? (
            <ReceiptView
              receipt={state.latestReceipt}
              onBackToForm={() => dispatch({ type: 'RESET' })}
            />
          ) : (
            <ReviewFormView
              hotel={hotel}
              draft={draft}
              errors={state.errors}
              submitError={state.submitError}
              submitting={state.phase === 'submitting'}
              referenceDate={referenceDate}
              onDraftChange={(updater) =>
                setDraft((prev) => {
                  const next = updater(prev);
                  // If user edits any form field after ticking termsAccepted, revoke confirmation
                  const fieldChanged =
                    next.rating !== prev.rating ||
                    next.travelDate !== prev.travelDate ||
                    next.tripType !== prev.tripType ||
                    next.title !== prev.title ||
                    next.body !== prev.body ||
                    next.photos.length !== prev.photos.length;
                  if (fieldChanged && prev.termsAccepted && next.termsAccepted === prev.termsAccepted) {
                    return { ...next, termsAccepted: false };
                  }
                  return next;
                })
              }
              onSubmit={() => void submitDraftPayload(draft, { seed, index })}
            />
          )}
        </StudioShell>
      ) : null}
    </div>
  );
}
