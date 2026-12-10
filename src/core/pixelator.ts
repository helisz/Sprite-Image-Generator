import type { PixelateConfig } from "@/types/sprite"

/**
 * Pixelates an RGBA ImageData with crisp edges:
 * - Averages RGB only over non-transparent pixels (prevents dark/white halo bleeding).
 * - Applies optional binary alpha cutoff (alphaThreshold > 0) for razor-sharp pixel-art edges.
 * - Applies optional per-channel color quantization for retro palette aesthetics.
 * - Writes crisp nearest-neighbor blocks back at source dimensions so downstream
 *   coordinate mapping & layout stay 1:1 aligned.
 */
export function pixelateImageData(
  source: ImageData,
  config: PixelateConfig
): ImageData {
  if (!config.enabled) return source

  const { width, height, data } = source
  let gridW = width
  let gridH = height

  if (config.mode === "factor") {
    const block = Math.max(2, Math.floor(config.pixelSize || 2))
    gridW = Math.max(1, Math.round(width / block))
    gridH = Math.max(1, Math.round(height / block))
  } else {
    gridW = Math.max(4, Math.min(width, Math.floor(config.targetWidth || 64)))
    gridH = Math.max(1, Math.round((gridW / width) * height))
  }

  if (gridW >= width && gridH >= height && config.alphaThreshold === 0 && config.colorLevels === 0) {
    return source
  }

  const out = new ImageData(width, height)
  const outData = out.data

  const levels = config.colorLevels >= 2 ? Math.floor(config.colorLevels) : 0
  const quantStep = levels >= 2 ? 255 / (levels - 1) : 0
  const quantize = (v: number) =>
    levels >= 2 ? Math.round(Math.round(v / quantStep) * quantStep) : v

  const alphaCutoff = Math.max(0, Math.min(254, Math.floor(config.alphaThreshold)))

  for (let gy = 0; gy < gridH; gy++) {
    const y0 = Math.floor((gy * height) / gridH)
    const y1 = Math.max(y0 + 1, Math.floor(((gy + 1) * height) / gridH))

    for (let gx = 0; gx < gridW; gx++) {
      const x0 = Math.floor((gx * width) / gridW)
      const x1 = Math.max(x0 + 1, Math.floor(((gx + 1) * width) / gridW))

      let sumR = 0
      let sumG = 0
      let sumB = 0
      let sumA = 0
      let totalAlpha = 0
      let count = 0

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const off = (y * width + x) * 4
          const a = data[off + 3]
          totalAlpha += a
          count++
          if (a >= 16) {
            sumR += data[off] * a
            sumG += data[off + 1] * a
            sumB += data[off + 2] * a
            sumA += a
          }
        }
      }

      const avgAlpha = count > 0 ? totalAlpha / count : 0
      const finalA =
        alphaCutoff > 0
          ? avgAlpha >= alphaCutoff
            ? 255
            : 0
          : Math.round(avgAlpha)

      if (finalA === 0 || sumA === 0) continue

      const finalR = quantize(Math.round(sumR / sumA))
      const finalG = quantize(Math.round(sumG / sumA))
      const finalB = quantize(Math.round(sumB / sumA))

      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const off = (y * width + x) * 4
          outData[off] = finalR
          outData[off + 1] = finalG
          outData[off + 2] = finalB
          outData[off + 3] = finalA
        }
      }
    }
  }

  return out
}
