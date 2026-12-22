import { describe, expect, it, vi } from 'vitest'
import { createBackgroundRemover } from './remove-background'
import { maskAlpha, modelPixels } from './u2net-pixels'

class WorkerStub extends EventTarget {
  postMessage = vi.fn<(blob: Blob) => void>()
  terminate = vi.fn()
}

describe('local segmentation', () => {
  it('packs normalized pixels into RGB planes and maps mask values to alpha', () => {
    const rgba = new Uint8ClampedArray([128, 64, 32, 255, 0, 128, 64, 255])
    const input = modelPixels(rgba)
    expect(input[0]).toBeCloseTo((1 - 0.485) / 0.229)
    expect(input[2]).toBeCloseTo((0.5 - 0.456) / 0.224)
    expect(input[5]).toBeCloseTo((0.5 - 0.406) / 0.225)

    const alpha = new Uint8ClampedArray(12)
    maskAlpha(new Float32Array([0.25, 0.5, 0.75]), alpha)
    expect([alpha[3], alpha[7], alpha[11]]).toEqual([0, 128, 255])
    expect(() => maskAlpha(new Float32Array([1, 1, 1]), alpha)).toThrow('No usable foreground')
  })

  it('queues calls and leaves the original available on decode failure', async () => {
    const worker = new WorkerStub()
    const remove = createBackgroundRemover(() => worker as unknown as Worker)
    const original = new Blob(['original'])
    const first = remove(original)
    const second = remove(original)
    await Promise.resolve()
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(original)
    worker.dispatchEvent(new MessageEvent('message', { data: { ok: false, reason: 'decode' } }))
    expect(await first).toEqual({ ok: false, reason: 'decode' })
    expect(await original.text()).toBe('original')
    expect(worker.postMessage).toHaveBeenCalledTimes(2)
    const cutout = new Blob(['cutout'], { type: 'image/png' })
    worker.dispatchEvent(new MessageEvent('message', { data: { ok: true, cutout } }))
    expect(await second).toEqual({ ok: true, cutout })
  })

  it('ends a stalled worker and creates a fresh one on retry', async () => {
    vi.useFakeTimers()
    try {
      const first = new WorkerStub()
      const second = new WorkerStub()
      const factory = vi.fn<() => Worker>()
        .mockReturnValueOnce(first as unknown as Worker)
        .mockReturnValueOnce(second as unknown as Worker)
      const remove = createBackgroundRemover(factory)
      const original = new Blob(['original'])
      const stalled = remove(original)
      await vi.advanceTimersByTimeAsync(45_000)
      expect(await stalled).toEqual({ ok: false, reason: 'inference' })
      expect(first.terminate).toHaveBeenCalledOnce()
      const retry = remove(original)
      await Promise.resolve()
      second.dispatchEvent(new MessageEvent('error'))
      expect(await retry).toEqual({ ok: false, reason: 'inference' })
      expect(factory).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
