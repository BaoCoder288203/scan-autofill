import { describe, expect, it, vi } from 'vitest';
import {
  classifyCameraError,
  stopMediaStream,
} from '@scan-core/index';

describe('classifyCameraError', () => {
  it('classifies NotAllowedError DOMException', () => {
    const err = new DOMException('Permission denied', 'NotAllowedError');
    expect(classifyCameraError(err).kind).toBe('NOT_ALLOWED');
  });

  it('classifies NotFoundError DOMException', () => {
    const err = new DOMException('Requested device not found', 'NotFoundError');
    expect(classifyCameraError(err).kind).toBe('NOT_FOUND');
  });

  it('classifies NotReadableError DOMException', () => {
    const err = new DOMException('Could not start video source', 'NotReadableError');
    expect(classifyCameraError(err).kind).toBe('NOT_READABLE');
  });

  it('classifies OverconstrainedError DOMException', () => {
    const err = new DOMException('Constraint not satisfied', 'OverconstrainedError');
    expect(classifyCameraError(err).kind).toBe('OVERCONSTRAINED');
  });

  it('classifies AbortError DOMException', () => {
    const err = new DOMException('Aborted', 'AbortError');
    expect(classifyCameraError(err).kind).toBe('ABORTED');
  });

  it('classifies stringified html5-qrcode NotFoundError', () => {
    expect(
      classifyCameraError('Error getting userMedia, error = NotFoundError: Requested device not found').kind
    ).toBe('NOT_FOUND');
  });

  it('classifies stringified html5-qrcode NotAllowedError', () => {
    expect(
      classifyCameraError('NotAllowedError: Permission denied by user').kind
    ).toBe('NOT_ALLOWED');
  });

  it('classifies stringified html5-qrcode NotReadableError', () => {
    expect(
      classifyCameraError('NotReadableError: Could not start video source').kind
    ).toBe('NOT_READABLE');
  });

  it('classifies stringified OverconstrainedError', () => {
    expect(classifyCameraError('OverconstrainedError').kind).toBe('OVERCONSTRAINED');
  });

  it('classifies unknown errors safely', () => {
    expect(classifyCameraError(new Error('Something weird')).kind).toBe('UNKNOWN');
    expect(classifyCameraError(null).kind).toBe('UNKNOWN');
  });
});

describe('stopMediaStream', () => {
  it('stops all tracks on a MediaStream', () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    } as unknown as MediaStream;

    stopMediaStream(fakeStream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  it('handles null/undefined safely', () => {
    expect(() => stopMediaStream(null)).not.toThrow();
    expect(() => stopMediaStream(undefined)).not.toThrow();
  });
});
