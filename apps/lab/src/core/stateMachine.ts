import { type ParsedHotelQr } from '@scan-core/index';
import {
  DEFAULT_REFERENCE_DATE,
  validateReviewForm,
  type ReviewFormDraft,
  type TripTypeValue,
  type ValidationErrors,
} from './schema';

export type LabPhase =
  | 'idle'
  | 'generated'
  | 'filled'
  | 'validating'
  | 'submitting'
  | 'success'
  | 'error';

export const MAX_RECEIPTS_IN_RAM = 20;

export interface SimulatedReceipt {
  mockId: string;
  runId: string;
  timestamp: string;
  seed: string;
  index: number;
  status: 'SIMULATED';
  hotel: {
    hotelName: string;
    city: string;
    geoId: string;
    detailId: string;
  };
  payload: {
    rating: number;
    travelDate: string;
    tripType: TripTypeValue;
    title: string;
    body: string;
    photoCount: number;
  };
}

export interface BatchStats {
  running: boolean;
  total: number;
  processed: number;
  pass: number;
  fail: number;
  cancelled: boolean;
  failedIndices: number[];
}

export interface LabMachineState {
  phase: LabPhase;
  errors: ValidationErrors;
  submitError: string | null;
  receipts: SimulatedReceipt[];
  recordedRunIds: string[];
  latestReceipt: SimulatedReceipt | null;
  activeRunId: string | null;
  batch: BatchStats;
}

export type LabAction =
  | { type: 'MARK_GENERATED' }
  | { type: 'MARK_FILLED' }
  | { type: 'START_SUBMIT'; runId: string }
  | { type: 'VALIDATION_FAILED'; errors: ValidationErrors }
  | { type: 'SUBMIT_SUCCESS'; receipt: SimulatedReceipt }
  | { type: 'SUBMIT_ERROR'; message: string; runId: string }
  | { type: 'RESET' }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'BATCH_START'; total: number }
  | { type: 'BATCH_STEP'; passed: boolean; index: number }
  | { type: 'BATCH_CANCEL' }
  | { type: 'BATCH_FINISH' };

export const INITIAL_BATCH_STATS: BatchStats = {
  running: false,
  total: 0,
  processed: 0,
  pass: 0,
  fail: 0,
  cancelled: false,
  failedIndices: [],
};

export const INITIAL_LAB_STATE: LabMachineState = {
  phase: 'idle',
  errors: {},
  submitError: null,
  receipts: [],
  recordedRunIds: [],
  latestReceipt: null,
  activeRunId: null,
  batch: INITIAL_BATCH_STATS,
};

export function labReducer(
  state: LabMachineState,
  action: LabAction
): LabMachineState {
  switch (action.type) {
    case 'MARK_GENERATED':
      return {
        ...state,
        phase: 'generated',
        submitError: null,
      };
    case 'MARK_FILLED':
      return {
        ...state,
        phase: 'filled',
        errors: {},
        submitError: null,
      };
    case 'START_SUBMIT':
      return {
        ...state,
        phase: 'submitting',
        errors: {},
        submitError: null,
        activeRunId: action.runId,
      };
    case 'VALIDATION_FAILED':
      return {
        ...state,
        phase: 'error',
        errors: action.errors,
        activeRunId: null,
      };
    case 'SUBMIT_SUCCESS': {
      // Deduplicate by runId and ignore stale results after reset
      if (
        state.activeRunId !== action.receipt.runId ||
        state.recordedRunIds.includes(action.receipt.runId)
      ) {
        return state;
      }
      const nextReceipts = [action.receipt, ...state.receipts].slice(
        0,
        MAX_RECEIPTS_IN_RAM
      );
      return {
        ...state,
        phase: 'success',
        errors: {},
        submitError: null,
        activeRunId: null,
        latestReceipt: action.receipt,
        receipts: nextReceipts,
        recordedRunIds: [...state.recordedRunIds, action.receipt.runId].slice(-500),
      };
    }
    case 'SUBMIT_ERROR': {
      if (state.activeRunId !== action.runId) {
        return state;
      }
      return {
        ...state,
        phase: 'error',
        submitError: action.message,
        activeRunId: null,
      };
    }
    case 'RESET':
      return {
        ...state,
        phase: 'idle',
        errors: {},
        submitError: null,
        activeRunId: null,
        latestReceipt: null,
      };
    case 'CLEAR_HISTORY':
      return {
        ...state,
        receipts: [],
        recordedRunIds: [],
        latestReceipt: null,
        batch: INITIAL_BATCH_STATS,
      };
    case 'BATCH_START':
      return {
        ...state,
        batch: {
          running: true,
          total: action.total,
          processed: 0,
          pass: 0,
          fail: 0,
          cancelled: false,
          failedIndices: [],
        },
      };
    case 'BATCH_STEP':
      return {
        ...state,
        batch: {
          ...state.batch,
          processed: state.batch.processed + 1,
          pass: state.batch.pass + (action.passed ? 1 : 0),
          fail: state.batch.fail + (action.passed ? 0 : 1),
          failedIndices: action.passed
            ? state.batch.failedIndices
            : [...state.batch.failedIndices, action.index],
        },
      };
    case 'BATCH_CANCEL':
      return {
        ...state,
        batch: {
          ...state.batch,
          running: false,
          cancelled: true,
        },
      };
    case 'BATCH_FINISH':
      return {
        ...state,
        batch: {
          ...state.batch,
          running: false,
        },
      };
  }
}

export interface MockSubmitOptions {
  draft: ReviewFormDraft;
  hotel: ParsedHotelQr;
  seed: string;
  index: number;
  runId: string;
  delayMs?: number;
  referenceDate?: string;
  simulateTimeout?: boolean;
}

export async function mockSubmit(
  options: MockSubmitOptions
): Promise<SimulatedReceipt> {
  const referenceDate = options.referenceDate || DEFAULT_REFERENCE_DATE;
  const errors = validateReviewForm(options.draft, referenceDate);
  if (Object.keys(errors).length > 0) {
    throw new Error('Dữ liệu form chưa hợp lệ.');
  }

  const delay = Math.max(0, options.delayMs ?? 0);
  if (delay > 0) {
    await new Promise<void>((resolve) => setTimeout(resolve, delay));
  }

  if (options.simulateTimeout) {
    throw new Error('Hết thời gian chờ mô phỏng (timeout). Vui lòng thử lại.');
  }

  return {
    mockId: `MOCK-${options.runId}`,
    runId: options.runId,
    timestamp: new Date().toISOString(),
    seed: options.seed,
    index: options.index,
    status: 'SIMULATED',
    hotel: {
      hotelName: options.hotel.hotelName,
      city: options.hotel.city,
      geoId: options.hotel.geoId,
      detailId: options.hotel.detailId,
    },
    payload: {
      rating: options.draft.rating!,
      travelDate: options.draft.travelDate,
      tripType: options.draft.tripType!,
      title: options.draft.title.trim(),
      body: options.draft.body.trim(),
      photoCount: options.draft.photos.length,
    },
  };
}
