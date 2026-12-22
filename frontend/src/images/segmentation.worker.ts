import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import ortWasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import ortModule from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import type { CutoutResult } from '../contracts/wardrobe'
import { maskAlpha, modelPixels, modelSide } from './u2net-pixels'

env.wasm.numThreads = 1
env.wasm.wasmPaths = {
  wasm: new URL(ortWasm, self.location.href).href,
  mjs: new URL(ortModule, self.location.href).href,
}

const maxCutoutEdge = 2048
let session: Promise<InferenceSession> | undefined

function loadSession() {
  if (!session) {
    const baseUrl = new URL(import.meta.env.BASE_URL, self.location.origin)
    const model = new URL('models/u2netp.onnx', baseUrl)
    if (model.origin !== self.location.origin) throw new Error('Model must be served by the app')
    session = InferenceSession.create(model.href, { executionProviders: ['wasm'] }).catch((error: unknown) => {
      session = undefined
      throw error
    })
  }
  return session
}

async function segment(original: Blob): Promise<CutoutResult> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(original)
  } catch {
    return { ok: false, reason: 'decode' }
  }

  try {
    const model = await loadSession()
    const inputCanvas = new OffscreenCanvas(modelSide, modelSide)
    const input = inputCanvas.getContext('2d')
    if (!input) return { ok: false, reason: 'inference' }
    input.drawImage(bitmap, 0, 0, modelSide, modelSide)
    const pixels = input.getImageData(0, 0, modelSide, modelSide)
    const tensor = new Tensor('float32', modelPixels(pixels.data), [1, 3, modelSide, modelSide])
    const outputName = model.outputNames[0]
    const outputs = await model.run({ [model.inputNames[0]]: tensor }, [outputName]).finally(() => tensor.dispose())

    try {
      const mask = outputs[outputName].data
      if (!(mask instanceof Float32Array)) return { ok: false, reason: 'inference' }
      const alpha = input.createImageData(modelSide, modelSide)
      maskAlpha(mask, alpha.data)
      input.putImageData(alpha, 0, 0)

      const scale = Math.min(1, maxCutoutEdge / Math.max(bitmap.width, bitmap.height))
      const width = Math.max(1, Math.round(bitmap.width * scale))
      const height = Math.max(1, Math.round(bitmap.height * scale))
      const outputCanvas = new OffscreenCanvas(width, height)
      const output = outputCanvas.getContext('2d')
      if (!output) return { ok: false, reason: 'inference' }
      output.drawImage(bitmap, 0, 0, width, height)
      output.globalCompositeOperation = 'destination-in'
      output.drawImage(inputCanvas, 0, 0, width, height)
      return { ok: true, cutout: await outputCanvas.convertToBlob({ type: 'image/png' }) }
    } finally {
      for (const tensor of Object.values(outputs)) tensor.dispose()
    }
  } catch {
    return { ok: false, reason: 'inference' }
  } finally {
    bitmap.close()
  }
}

self.addEventListener('message', async (event: MessageEvent<Blob>) => {
  self.postMessage(await segment(event.data))
})
