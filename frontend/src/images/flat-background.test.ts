import { afterEach, expect, it, vi } from 'vitest'
import { removeFlatBackground } from './flat-background'

afterEach(() => vi.unstubAllGlobals())

it('makes the connected background transparent and preserves enclosed light garment detail', () => {
  class TestImageData {
    constructor(
      readonly data: Uint8ClampedArray,
      readonly width: number,
      readonly height: number,
    ) {}
  }
  vi.stubGlobal('ImageData', TestImageData)

  const size = 5
  const data = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 1; y < 4; y++) {
    for (let x = 1; x < 4; x++) {
      if (x === 2 && y === 2) continue
      data[(y * size + x) * 4 + 1] = 0
    }
  }
  const output = removeFlatBackground(new ImageData(data, size, size))
  const alpha = (x: number, y: number) => output.data[(y * size + x) * 4 + 3]
  expect(alpha(0, 2)).toBe(0)
  expect(alpha(1, 2)).toBe(255)
  expect(alpha(2, 2)).toBe(255)
  expect(data[3]).toBe(255)
})
