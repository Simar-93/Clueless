export const modelSide = 320
const mean = [0.485, 0.456, 0.406]
const deviation = [0.229, 0.224, 0.225]

export function modelPixels(rgba: Uint8ClampedArray): Float32Array {
  const pixels = rgba.length / 4
  let max = 1
  for (let i = 0; i < rgba.length; i += 4) {
    max = Math.max(max, rgba[i], rgba[i + 1], rgba[i + 2])
  }

  const channels = new Float32Array(pixels * 3)
  for (let channel = 0; channel < 3; channel++) {
    for (let pixel = 0; pixel < pixels; pixel++) {
      channels[channel * pixels + pixel] = (rgba[pixel * 4 + channel] / max - mean[channel]) / deviation[channel]
    }
  }
  return channels
}

export function maskAlpha(mask: Float32Array, rgba: Uint8ClampedArray): void {
  if (mask.length * 4 !== rgba.length) throw new Error('Unexpected mask dimensions')

  let min = Infinity
  let max = -Infinity
  for (const value of mask) {
    min = Math.min(min, value)
    max = Math.max(max, value)
  }
  const range = max - min
  if (!Number.isFinite(range) || range < 1e-6) throw new Error('No usable foreground mask')

  for (let i = 0; i < mask.length; i++) rgba[i * 4 + 3] = (mask[i] - min) / range * 255
}
