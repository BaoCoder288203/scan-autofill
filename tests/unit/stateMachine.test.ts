import { describe, expect, it } from 'vitest';
import {
  INITIAL_LAB_STATE,
  MAX_RECEIPTS_IN_RAM,
  labReducer,
  mockSubmit,
} from '../../apps/lab/src/core/stateMachine';

const SAMPLE_HOTEL = {
  rawUrl:
    'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html',
  canonicalUrl:
    'https://www.tripadvisor.com.vn/UserReviewEdit-g293925-d3673303-Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City.html',
  host: 'www.tripadvisor.com.vn',
  geoId: '293925',
  detailId: '3673303',
  slug: 'Eden_Star_Saigon_Hotel-Ho_Chi_Minh_City',
  hotelName: 'Eden Star Saigon Hotel',
  city: 'Ho Chi Minh City',
};

describe('lab state machine & mockSubmit', () => {
  it('creates SIMULATED receipt with mockSubmit', async () => {
    const receipt = await mockSubmit({
      draft: {
        rating: 5,
        travelDate: '2026-12',
        tripType: 'SOLO',
        title: '[TEST] Tiêu đề kiểm thử',
        body: '[TEST] Nội dung kiểm thử đủ hai mươi lăm ký tự.',
        photos: [],
        termsAccepted: true,
      },
      hotel: SAMPLE_HOTEL,
      seed: 's1',
      index: 0,
      runId: 'run-1',
      delayMs: 0,
    });
    expect(receipt.status).toBe('SIMULATED');
    expect(receipt.hotel.geoId).toBe('293925');
  });

  it('caps RAM receipts at 20 and ignores stale/duplicate runIds', () => {
    let state = INITIAL_LAB_STATE;
    for (let i = 0; i < 25; i += 1) {
      const runId = `r-${i}`;
      state = labReducer(state, { type: 'START_SUBMIT', runId });
      state = labReducer(state, {
        type: 'SUBMIT_SUCCESS',
        receipt: {
          mockId: `MOCK-${runId}`,
          runId,
          timestamp: '2026-12-28T00:00:00.000Z',
          seed: 's',
          index: i,
          status: 'SIMULATED',
          hotel: {
            hotelName: 'Eden Star Saigon Hotel',
            city: 'Ho Chi Minh City',
            geoId: '293925',
            detailId: '3673303',
          },
          payload: {
            rating: 5,
            travelDate: '2026-12',
            tripType: 'BUSINESS',
            title: `[TEST] ${i}`,
            body: '[TEST] Nội dung kiểm thử đủ 25 ký tự.',
            photoCount: 0,
          },
        },
      });
    }

    expect(state.receipts).toHaveLength(MAX_RECEIPTS_IN_RAM);

    // Duplicate runId should be ignored
    const countBefore = state.receipts.length;
    state = labReducer(state, { type: 'START_SUBMIT', runId: 'r-24' });
    state = labReducer(state, {
      type: 'SUBMIT_SUCCESS',
      receipt: state.receipts[0]!,
    });
    expect(state.receipts).toHaveLength(countBefore);
  });

  it('invalidates pending submit on RESET', () => {
    let state = labReducer(INITIAL_LAB_STATE, {
      type: 'START_SUBMIT',
      runId: 'pending-1',
    });
    state = labReducer(state, { type: 'RESET' });
    state = labReducer(state, {
      type: 'SUBMIT_SUCCESS',
      receipt: {
        mockId: 'MOCK-pending-1',
        runId: 'pending-1',
        timestamp: '2026-12-28T00:00:00.000Z',
        seed: 's',
        index: 0,
        status: 'SIMULATED',
        hotel: {
          hotelName: 'Eden Star Saigon Hotel',
          city: 'Ho Chi Minh City',
          geoId: '293925',
          detailId: '3673303',
        },
        payload: {
          rating: 5,
          travelDate: '2026-12',
          tripType: 'BUSINESS',
          title: '[TEST] Late',
          body: '[TEST] Nội dung kiểm thử đủ 25 ký tự.',
          photoCount: 0,
        },
      },
    });
    expect(state.receipts).toHaveLength(0);
    expect(state.phase).toBe('idle');
  });
});
