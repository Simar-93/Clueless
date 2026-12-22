/**
 * Spike baseline for garments photographed against a uniform backdrop.
 * Flood filling from the frame preserves similarly colored pixels that are
 * enclosed by the garment. Busy backgrounds need a segmentation model.
 */
export function removeFlatBackground(image: ImageData, tolerance = 35): ImageData {
  const { width, height, data } = image
  const result = new Uint8ClampedArray(data)
  const pixelCount = width * height
  const visited = new Uint8Array(pixelCount)
  const queue = new Uint32Array(pixelCount)
  const corners = [0, width - 1, pixelCount - width, pixelCount - 1]
  const background = [0, 1, 2].map(
    (channel) => corners.reduce((sum, pixel) => sum + data[pixel * 4 + channel], 0) / 4,
  )
  const limit = tolerance * tolerance
  let head = 0
  let tail = 0

  function visit(pixel: number) {
    if (visited[pixel]) return
    visited[pixel] = 1
    const offset = pixel * 4
    const red = data[offset] - background[0]
    const green = data[offset + 1] - background[1]
    const blue = data[offset + 2] - background[2]
    if (red * red + green * green + blue * blue > limit) return
    result[offset + 3] = 0
    queue[tail++] = pixel
  }

  for (let x = 0; x < width; x++) {
    visit(x)
    visit(pixelCount - width + x)
  }
  for (let y = 0; y < height; y++) {
    visit(y * width)
    visit(y * width + width - 1)
  }
  while (head < tail) {
    const pixel = queue[head++]
    const column = pixel % width
    if (column > 0) visit(pixel - 1)
    if (column < width - 1) visit(pixel + 1)
    if (pixel >= width) visit(pixel - width)
    if (pixel < pixelCount - width) visit(pixel + width)
  }

  return new ImageData(result, width, height)
}
