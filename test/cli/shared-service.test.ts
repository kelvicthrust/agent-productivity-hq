import { createRequire } from 'node:module';
import { afterEach, expect, it, vi } from 'vitest';

const { createLifecycle, boundedDrain } = createRequire(import.meta.url)(
  '../../packages/cli/bin/lifecycle.js',
);

it.each(['stop', 'idle'])(
  'bounds the whole %s drain even when a refresh stalls',
  async (reason) => {
    vi.useFakeTimers();
    const exit = vi.fn();
    const state = createLifecycle(() => boundedDrain(() => new Promise<void>(() => {}), exit));
    if (reason === 'stop') {
      state.acquireTerminal();
      void state.stopTerminal();
    } else {
      state.waitForPlugin();
      await vi.advanceTimersByTimeAsync(60_000);
    }
    await vi.advanceTimersByTimeAsync(6_500);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(state.phase).toBe('draining');
    expect(() => state.attach()).toThrow();
  },
);

afterEach(() => {
  vi.useRealTimers();
});

it('drains an abandoned plugin launch, including when the launcher never connects', async () => {
  vi.useFakeTimers();
  const drain = vi.fn();
  const state = createLifecycle(drain);
  state.waitForPlugin();
  expect(state.browserEnabled).toBe(false);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(drain).toHaveBeenCalledOnce();
});

it('preserves a pending Orca sign-in through sleep without activating background work', async () => {
  vi.useFakeTimers();
  const drain = vi.fn();
  const expires = Date.now() + 600_000;
  const state = createLifecycle(drain, vi.fn(), () => expires);
  state.acquireTerminal();
  const close = state.attach();
  close();
  await state.stopTerminal();
  expect(state.phase).toBe('idle');
  expect(state.browserEnabled).toBe(false);
  await vi.advanceTimersByTimeAsync(600_000);
  expect(drain).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(drain).toHaveBeenCalledOnce();
});

it('keeps Terminal active when a plugin leaves, and drops the browser when Terminal leaves first', async () => {
  vi.useFakeTimers();
  const drain = vi.fn();
  const state = createLifecycle(drain);
  state.waitForPlugin();
  const detach = state.attach();
  state.acquireTerminal();
  detach();
  await vi.advanceTimersByTimeAsync(60_001);
  expect(state.browserEnabled).toBe(true);
  const leave = state.attach();
  await state.stopTerminal();
  expect(state.phase).toBe('active');
  expect(state.browserEnabled).toBe(false);
  leave();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(drain).toHaveBeenCalledOnce();
});
