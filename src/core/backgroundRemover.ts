import type { BackgroundConfig, FrameEditData } from "@/types/sprite"

export interface RGB {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "").trim()
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6)
  const num = parseInt(full, 16)
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  }
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0")
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

/**
 * Samples the 4 corners of an ImageData and returns the most frequent opaque color.
 */
export function detectCornerColor(imageData: ImageData): string {
  const { width, height, data } = imageData
  const coords: [number, number][] = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ]

  const counts = new Map<string, number>()
  for (const [x, y] of coords) {
    const idx = (y * width + x) * 4
    const a = data[idx + 3]
    if (a < 16) continue
    const hex = rgbToHex(data[idx], data[idx + 1], data[idx + 2])
    counts.set(hex, (counts.get(hex) ?? 0) + 1)
  }

  let bestHex = "#ffffff"
  let bestCount = 0
  for (const [hex, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count
      bestHex = hex
    }
  }
  return bestHex
}

/**
 * Euclidean RGB distance (max ~441.67).
 */
export function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2
  const dg = g1 - g2
  const db = b1 - b2
  return Math.sqrt(dr * dr + dg * dg + db * db)
}

/**
 * Checks whether pixel (x, y) in `imageData` matches `targetColor` within `tolerance` (0..100).
 */
export function doesPixelMatchBg(
  imageData: ImageData,
  x: number,
  y: number,
  targetHex: string,
  tolerance: number
): boolean {
  const { width, height, data } = imageData
  if (x < 0 || y < 0 || x >= width || y >= height) return false
  const off = (y * width + x) * 4
  if (data[off + 3] < 16) return false
  const target = hexToRgb(targetHex)
  const maxDist = (tolerance / 100) * 260
  return (
    colorDistance(
      data[off],
      data[off + 1],
      data[off + 2],
      target.r,
      target.g,
      target.b
    ) <= maxDist
  )
}

/**
 * Removes background from a single frame's ImageData according to BackgroundConfig
 * plus optional per-frame edits (extra magic wand seeds + manual eraser/restore mask).
 */
export function processFrameBackground(
  source: ImageData,
  bg: BackgroundConfig,
  edit?: FrameEditData
): ImageData {
  const { width, height } = source
  const out = new ImageData(new Uint8ClampedArray(source.data), width, height)
  const data = out.data

  const target = hexToRgb(bg.targetColor)
  // Map tolerance 0..100 -> distance 0..260
  const maxDist = (bg.tolerance / 100) * 260
  const featherBand = bg.edgeSmooth > 0 ? bg.edgeSmooth * 10 : 0
  const hasExtraSeeds = Boolean(edit && edit.extraSeeds.length > 0)

  if (bg.mode === "colorKey") {
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3]
      if (a === 0) continue
      const dist = colorDistance(
        data[i],
        data[i + 1],
        data[i + 2],
        target.r,
        target.g,
        target.b
      )
      if (dist <= maxDist) {
        data[i + 3] = 0
      } else if (featherBand > 0 && dist < maxDist + featherBand) {
        const ratio = (dist - maxDist) / featherBand
        data[i + 3] = Math.round(a * ratio)
      }
    }
  } else if (bg.mode === "floodFill" || hasExtraSeeds) {
    const totalPixels = width * height
    const visited = new Uint8Array(totalPixels)
    const removed = new Uint8Array(totalPixels)
    const queue = new Int32Array(totalPixels)
    let head = 0
    let tail = 0

    const isTargetMatch = (off: number, refR: number, refG: number, refB: number) => {
      const a = data[off + 3]
      return (
        a < 16 ||
        colorDistance(data[off], data[off + 1], data[off + 2], refR, refG, refB) <=
          maxDist
      )
    }

    const enqueueWithRef = (
      px: number,
      py: number,
      refR: number,
      refG: number,
      refB: number
    ) => {
      const pIdx = py * width + px
      if (visited[pIdx]) return
      const off = pIdx * 4
      if (isTargetMatch(off, refR, refG, refB)) {
        visited[pIdx] = 1
        removed[pIdx] = 1
        queue[tail++] = pIdx
      }
    }

    // 1. If floodFill mode, seed all 4 outer borders
    if (bg.mode === "floodFill") {
      for (let x = 0; x < width; x++) {
        enqueueWithRef(x, 0, target.r, target.g, target.b)
        enqueueWithRef(x, height - 1, target.r, target.g, target.b)
      }
      for (let y = 1; y < height - 1; y++) {
        enqueueWithRef(0, y, target.r, target.g, target.b)
        enqueueWithRef(width - 1, y, target.r, target.g, target.b)
      }

      while (head < tail) {
        const curr = queue[head++]
        const cx = curr % width
        const cy = (curr - cx) / width
        if (cx > 0) enqueueWithRef(cx - 1, cy, target.r, target.g, target.b)
        if (cx < width - 1) enqueueWithRef(cx + 1, cy, target.r, target.g, target.b)
        if (cy > 0) enqueueWithRef(cx, cy - 1, target.r, target.g, target.b)
        if (cy < height - 1) enqueueWithRef(cx, cy + 1, target.r, target.g, target.b)
      }
    }

    // 2. Process Magic Wand extra seed points (each flood-fills from its own clicked pixel color)
    if (edit && edit.extraSeeds.length > 0) {
      for (const seed of edit.extraSeeds) {
        if (seed.x < 0 || seed.y < 0 || seed.x >= width || seed.y >= height) continue
        const sIdx = seed.y * width + seed.x
        if (removed[sIdx]) continue
        const sOff = sIdx * 4
        if (data[sOff + 3] < 16) continue

        // Use the clicked pixel's own color as reference so any enclosed color patch can be removed cleanly
        const sr = data[sOff]
        const sg = data[sOff + 1]
        const sb = data[sOff + 2]

        const localVisited = new Uint8Array(totalPixels)
        let lHead = 0
        let lTail = 0
        localVisited[sIdx] = 1
        removed[sIdx] = 1
        visited[sIdx] = 1
        queue[lTail++] = sIdx

        const tryLocal = (px: number, py: number) => {
          const pIdx = py * width + px
          if (localVisited[pIdx] || removed[pIdx]) return
          const off = pIdx * 4
          if (isTargetMatch(off, sr, sg, sb)) {
            localVisited[pIdx] = 1
            removed[pIdx] = 1
            visited[pIdx] = 1
            queue[lTail++] = pIdx
          }
        }

        while (lHead < lTail) {
          const curr = queue[lHead++]
          const cx = curr % width
          const cy = (curr - cx) / width
          if (cx > 0) tryLocal(cx - 1, cy)
          if (cx < width - 1) tryLocal(cx + 1, cy)
          if (cy > 0) tryLocal(cx, cy - 1)
          if (cy < height - 1) tryLocal(cx, cy + 1)
        }
      }
    }

    // 3. Auto Interior Hole Removal (in floodFill mode)
    if (bg.mode === "floodFill" && bg.removeInteriorHoles) {
      const minArea = Math.max(1, Math.floor(bg.interiorHoleMinArea || 1))
      const holeVisited = new Uint8Array(totalPixels)

      for (let p = 0; p < totalPixels; p++) {
        if (removed[p] || holeVisited[p]) continue
        const off = p * 4
        if (data[off + 3] < 16) continue
        if (
          colorDistance(
            data[off],
            data[off + 1],
            data[off + 2],
            target.r,
            target.g,
            target.b
          ) > maxDist
        ) {
          continue
        }

        // BFS to collect this interior matching component
        let cHead = 0
        let cTail = 0
        holeVisited[p] = 1
        queue[cTail++] = p

        while (cHead < cTail) {
          const curr = queue[cHead++]
          const cx = curr % width
          const cy = (curr - cx) / width

          const checkNeighbor = (nx: number, ny: number) => {
            const nIdx = ny * width + nx
            if (removed[nIdx] || holeVisited[nIdx]) return
            const nOff = nIdx * 4
            if (
              data[nOff + 3] >= 16 &&
              colorDistance(
                data[nOff],
                data[nOff + 1],
                data[nOff + 2],
                target.r,
                target.g,
                target.b
              ) <= maxDist
            ) {
              holeVisited[nIdx] = 1
              queue[cTail++] = nIdx
            }
          }

          if (cx > 0) checkNeighbor(cx - 1, cy)
          if (cx < width - 1) checkNeighbor(cx + 1, cy)
          if (cy > 0) checkNeighbor(cx, cy - 1)
          if (cy < height - 1) checkNeighbor(cx, cy + 1)
        }

        if (cTail >= minArea) {
          for (let k = 0; k < cTail; k++) {
            removed[queue[k]] = 1
          }
        }
      }
    }

    // Zero out alpha of all removed pixels
    for (let p = 0; p < totalPixels; p++) {
      if (removed[p]) {
        data[p * 4 + 3] = 0
      }
    }

    // Edge smoothing / anti-alias feathering on boundary pixels adjacent to removed background
    if (bg.edgeSmooth > 0) {
      const passes = Math.min(3, Math.ceil(bg.edgeSmooth / 3))
      const softDist = maxDist + featherBand
      for (let pass = 0; pass < passes; pass++) {
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const p = y * width + x
            if (removed[p]) continue
            const off = p * 4
            if (data[off + 3] === 0) continue

            const adjRemoved =
              (x > 0 && removed[p - 1]) ||
              (x < width - 1 && removed[p + 1]) ||
              (y > 0 && removed[p - width]) ||
              (y < height - 1 && removed[p + width])

            if (adjRemoved) {
              const dist = colorDistance(
                data[off],
                data[off + 1],
                data[off + 2],
                target.r,
                target.g,
                target.b
              )
              if (dist < softDist) {
                const factor = Math.max(
                  0,
                  (dist - maxDist) / Math.max(1, featherBand)
                )
                data[off + 3] = Math.round(data[off + 3] * factor)
              } else {
                const soften = Math.max(0.55, 1 - bg.edgeSmooth * 0.04)
                data[off + 3] = Math.round(data[off + 3] * soften)
              }
            }
          }
        }
      }
    }
  }

  // 3.5. Gray shadow handling (remove completely OR convert to translucent black alpha)
  if (bg.shadowMode !== "none" && bg.shadowSensitivity > 0) {
    const totalPixels = width * height
    const maxChroma = 18 + bg.shadowSensitivity * 0.35
    const minLum = Math.max(40, 245 - bg.shadowSensitivity * 1.95)
    const targetLum = Math.max(
      200,
      0.299 * target.r + 0.587 * target.g + 0.114 * target.b
    )

    const isGrayShadow = (off: number): boolean => {
      const a = data[off + 3]
      if (a < 16) return false
      const r = data[off]
      const g = data[off + 1]
      const b = data[off + 2]
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      if (maxC - minC > maxChroma) return false
      const lum = 0.299 * r + 0.587 * g + 0.114 * b
      return lum >= minLum
    }

    const shadowVisited = new Uint8Array(totalPixels)
    const shadowQueue = new Int32Array(totalPixels)
    let sHead = 0
    let sTail = 0

    // Seed gray shadow pixels that touch transparent/removed areas or outer borders
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = y * width + x
        const off = p * 4
        if (data[off + 3] < 16) continue

        const touchesBg =
          x === 0 ||
          y === 0 ||
          x === width - 1 ||
          y === height - 1 ||
          data[(p - 1) * 4 + 3] < 16 ||
          data[(p + 1) * 4 + 3] < 16 ||
          data[(p - width) * 4 + 3] < 16 ||
          data[(p + width) * 4 + 3] < 16

        if (touchesBg && isGrayShadow(off)) {
          shadowVisited[p] = 1
          shadowQueue[sTail++] = p
        }
      }
    }

    // Expand through connected gray shadow region
    while (sHead < sTail) {
      const curr = shadowQueue[sHead++]
      const cx = curr % width
      const cy = (curr - cx) / width

      const tryShadowNeighbor = (nx: number, ny: number) => {
        const nIdx = ny * width + nx
        if (shadowVisited[nIdx]) return
        if (isGrayShadow(nIdx * 4)) {
          shadowVisited[nIdx] = 1
          shadowQueue[sTail++] = nIdx
        }
      }

      if (cx > 0) tryShadowNeighbor(cx - 1, cy)
      if (cx < width - 1) tryShadowNeighbor(cx + 1, cy)
      if (cy > 0) tryShadowNeighbor(cx, cy - 1)
      if (cy < height - 1) tryShadowNeighbor(cx, cy + 1)
    }

    // Apply shadow action
    for (let k = 0; k < sTail; k++) {
      const off = shadowQueue[k] * 4
      if (bg.shadowMode === "remove") {
        data[off + 3] = 0
      } else {
        // Convert light-bg gray shadow to true translucent black shadow
        const lum =
          0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2]
        const alphaRatio = Math.max(0, Math.min(1, 1 - lum / targetLum))
        data[off] = 0
        data[off + 1] = 0
        data[off + 2] = 0
        data[off + 3] = Math.round(data[off + 3] * alphaRatio)
      }
    }
  }

  // 3.6. Edge choke / erode (1..5px morphological erosion on alpha)
  if (bg.edgeErode > 0) {
    const passes = Math.min(5, Math.floor(bg.edgeErode))
    const totalPixels = width * height
    let alphaBuf = new Uint8Array(totalPixels)
    for (let p = 0; p < totalPixels; p++) {
      alphaBuf[p] = data[p * 4 + 3]
    }

    for (let pass = 0; pass < passes; pass++) {
      const nextAlpha = new Uint8Array(alphaBuf)
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const p = y * width + x
          if (alphaBuf[p] === 0) continue
          const adjZero =
            (x > 0 && alphaBuf[p - 1] === 0) ||
            (x < width - 1 && alphaBuf[p + 1] === 0) ||
            (y > 0 && alphaBuf[p - width] === 0) ||
            (y < height - 1 && alphaBuf[p + width] === 0)
          if (adjZero) {
            nextAlpha[p] = 0
          }
        }
      }
      alphaBuf = nextAlpha
    }

    for (let p = 0; p < totalPixels; p++) {
      data[p * 4 + 3] = alphaBuf[p]
    }
  }

  // 4. Apply manual brush mask (highest priority override)
  if (edit?.manualMask && edit.manualMask.length === width * height) {
    const mask = edit.manualMask
    const srcData = source.data
    for (let p = 0; p < mask.length; p++) {
      const m = mask[p]
      if (m === 0) continue
      const off = p * 4
      if (m === 1) {
        // Eraser: force transparent
        data[off + 3] = 0
      } else if (m === 2) {
        // Restore: copy original RGBA back
        data[off] = srcData[off]
        data[off + 1] = srcData[off + 1]
        data[off + 2] = srcData[off + 2]
        data[off + 3] = srcData[off + 3]
      }
    }
  }

  return out
}

export function resolveOutputFillColor(bg: BackgroundConfig): string | null {
  switch (bg.fillType) {
    case "transparent":
      return null
    case "white":
      return "#FFFFFF"
    case "green":
      return "#00FF00"
    case "custom":
      return bg.customFillColor || "#000000"
  }
}
