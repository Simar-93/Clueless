import type { CutoutResult, RemoveBackground } from '../contracts/wardrobe'

const inferenceFailed = { ok: false, reason: 'inference' } as const
const timeoutMs = 45_000

export function createBackgroundRemover(
  createWorker = () => new Worker(new URL('./segmentation.worker.ts', import.meta.url), { type: 'module' }),
): RemoveBackground {
  let worker: Worker | undefined
  let queue: Promise<unknown> = Promise.resolve()

  function process(original: Blob): Promise<CutoutResult> {
    return new Promise((resolve) => {
      try {
        const active = (worker ??= createWorker())
        const finish = (result: CutoutResult) => {
          clearTimeout(timer)
          active.removeEventListener('message', onMessage)
          active.removeEventListener('error', onFailure)
          active.removeEventListener('messageerror', onFailure)
          resolve(result)
        }
        const onMessage = (event: MessageEvent<CutoutResult>) => finish(event.data)
        const onFailure = () => {
          active.terminate()
          worker = undefined
          finish(inferenceFailed)
        }

        const timer = setTimeout(onFailure, timeoutMs)
        active.addEventListener('message', onMessage)
        active.addEventListener('error', onFailure)
        active.addEventListener('messageerror', onFailure)
        try {
          active.postMessage(original)
        } catch {
          onFailure()
        }
      } catch {
        resolve(inferenceFailed)
      }
    })
  }

  return (original) => {
    const result = queue.then(() => process(original))
    queue = result
    return result
  }
}

export const removeBackground = createBackgroundRemover()
