/**
 * Property-based tests for useDebounce hook
 * 
 * **Property 1: Debounce prevents rapid fetches**
 * For any sequence of focus events within the debounce window,
 * only one fetch should be triggered after the delay period
 * 
 * **Validates: Requirements 1.2**
 */

import { renderHook, act } from '@testing-library/react-native';
import { useDebouncedCallback } from '../useDebounce';

describe('useDebounce - Property 1: Debounce prevents rapid fetches', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  it('should only execute once after multiple rapid calls within debounce window', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn] = result.current;

    // Simulate rapid calls (5 calls within 100ms)
    act(() => {
      debouncedFn();
      jest.advanceTimersByTime(20);
      debouncedFn();
      jest.advanceTimersByTime(20);
      debouncedFn();
      jest.advanceTimersByTime(20);
      debouncedFn();
      jest.advanceTimersByTime(20);
      debouncedFn();
    });

    // Callback should not have been called yet
    expect(callback).not.toHaveBeenCalled();

    // Advance past the debounce delay
    act(() => {
      jest.advanceTimersByTime(delay);
    });

    // Callback should have been called exactly once
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should reset debounce timer on each call within window', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn] = result.current;

    // Call, wait 250ms, call again (resets timer)
    act(() => {
      debouncedFn();
      jest.advanceTimersByTime(250);
      debouncedFn();
      jest.advanceTimersByTime(250);
    });

    // Should not have been called yet (timer was reset)
    expect(callback).not.toHaveBeenCalled();

    // Advance remaining 50ms to complete the 300ms delay
    act(() => {
      jest.advanceTimersByTime(50);
    });

    // Now it should have been called
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('should allow multiple executions if calls are spaced beyond debounce window', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn] = result.current;

    // First call
    act(() => {
      debouncedFn();
      jest.advanceTimersByTime(delay);
    });

    expect(callback).toHaveBeenCalledTimes(1);

    // Second call after delay
    act(() => {
      debouncedFn();
      jest.advanceTimersByTime(delay);
    });

    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('should cancel pending execution when cancel is called', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn, cancel] = result.current;

    // Call debounced function
    act(() => {
      debouncedFn();
      jest.advanceTimersByTime(100);
    });

    // Cancel before delay completes
    act(() => {
      cancel();
      jest.advanceTimersByTime(delay);
    });

    // Callback should not have been called
    expect(callback).not.toHaveBeenCalled();
  });

  it('should preserve function arguments through debounce', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn] = result.current;

    const testArg1 = 'test';
    const testArg2 = 123;

    act(() => {
      debouncedFn(testArg1, testArg2);
      jest.advanceTimersByTime(delay);
    });

    expect(callback).toHaveBeenCalledWith(testArg1, testArg2);
  });

  it('should use latest arguments when multiple calls occur within window', () => {
    const callback = jest.fn();
    const delay = 300;

    const { result } = renderHook(() => useDebouncedCallback(callback, delay));
    const [debouncedFn] = result.current;

    act(() => {
      debouncedFn('first');
      jest.advanceTimersByTime(50);
      debouncedFn('second');
      jest.advanceTimersByTime(50);
      debouncedFn('third');
      jest.advanceTimersByTime(delay);
    });

    // Should be called with the last arguments
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith('third');
  });
});
