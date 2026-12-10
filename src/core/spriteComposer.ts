import type {
  AnchorPosition,
  BackgroundConfig,
  FrameConfig,
  GifFrame,
  GridConfig,
} from "@/types/sprite"
import { resolveOutputFillColor } from "./backgroundRemover"

export interface SpriteSheetMetrics {
  cols: number
  rows: number
  totalWidth: number
  totalHeight: number
  frameCount: number
}

export function calculateSpriteMetrics(
  selectedCount: number,
  frame: FrameConfig,
  grid: GridConfig
): SpriteSheetMetrics {
  const safeCount = Math.max(0, selectedCount)
  const cols = Math.max(1, Math.floor(grid.cols))
  const rows = grid.autoRows
    ? Math.max(1, Math.ceil(Math.max(1, safeCount) / cols))
    : Math.max(1, Math.floor(grid.rows))

  const cellW = Math.max(1, Math.floor(frame.width))
  const cellH = Math.max(1, Math.floor(frame.height))
  const gapX = Math.max(0, Math.floor(grid.gapX))
  const gapY = Math.max(0, Math.floor(grid.gapY))
  const pad = Math.max(0, Math.floor(grid.padding))

  const totalWidth = pad * 2 + cols * cellW + Math.max(0, cols - 1) * gapX
  const totalHeight = pad * 2 + rows * cellH + Math.max(0, rows - 1) * gapY

  return {
    cols,
    rows,
    totalWidth,
    totalHeight,
    frameCount: Math.min(safeCount, cols * rows),
  }
}

function computeAnchorOffset(
  anchor: AnchorPosition,
  cellW: number,
  cellH: number,
  drawW: number,
  drawH: number
): { dx: number; dy: number } {
  let dx = (cellW - drawW) / 2
  let dy = (cellH - drawH) / 2

  if (anchor.includes("left")) dx = 0
  else if (anchor.includes("right")) dx = cellW - drawW

  if (anchor.startsWith("top")) dy = 0
  else if (anchor.startsWith("bottom")) dy = cellH - drawH

  return { dx, dy }
}

export interface FrameDrawRect {
  dx: number
  dy: number
  drawW: number
  drawH: number
}

/**
 * Computes the exact destination rectangle (relative to cell origin 0,0)
 * where a source frame of size (srcW, srcH) is drawn inside a cell.
 */
export function computeFrameDrawRect(
  srcW: number,
  srcH: number,
  frame: FrameConfig
): FrameDrawRect {
  const cellW = Math.max(1, Math.floor(frame.width))
  const cellH = Math.max(1, Math.floor(frame.height))
  const scaleFactor = Math.max(0.05, frame.scale / 100)

  let drawW = cellW
  let drawH = cellH

  if (frame.fitMode === "contain") {
    const ratio = Math.min(cellW / srcW, cellH / srcH)
    drawW = srcW * ratio * scaleFactor
    drawH = srcH * ratio * scaleFactor
  } else if (frame.fitMode === "cover") {
    const ratio = Math.max(cellW / srcW, cellH / srcH)
    drawW = srcW * ratio * scaleFactor
    drawH = srcH * ratio * scaleFactor
  } else {
    drawW = cellW * scaleFactor
    drawH = cellH * scaleFactor
  }

  const { dx, dy } = computeAnchorOffset(frame.anchor, cellW, cellH, drawW, drawH)
  return { dx, dy, drawW, drawH }
}

/**
 * Draws a single processed frame (as HTMLCanvasElement) into a cell rect
 * on the target context with fitMode, scale, anchor, and clipping.
 */
export function drawFrameIntoCell(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  cellX: number,
  cellY: number,
  frame: FrameConfig
) {
  const cellW = Math.max(1, Math.floor(frame.width))
  const cellH = Math.max(1, Math.floor(frame.height))
  const srcW = sourceCanvas.width
  const srcH = sourceCanvas.height
  const { dx, dy, drawW, drawH } = computeFrameDrawRect(srcW, srcH, frame)

  ctx.save()
  ctx.beginPath()
  ctx.rect(cellX, cellY, cellW, cellH)
  ctx.clip()

  ctx.imageSmoothingEnabled = !frame.pixelated
  if (!frame.pixelated) {
    ctx.imageSmoothingQuality = "high"
  }

  ctx.drawImage(
    sourceCanvas,
    0,
    0,
    srcW,
    srcH,
    cellX + dx,
    cellY + dy,
    drawW,
    drawH
  )
  ctx.restore()
}

/**
 * Renders the full sprite sheet onto the provided canvas element.
 */
export function renderSpriteSheet(
  canvas: HTMLCanvasElement,
  processedCanvases: HTMLCanvasElement[],
  bg: BackgroundConfig,
  frame: FrameConfig,
  grid: GridConfig,
  drawGridOverlay = false
): SpriteSheetMetrics {
  const metrics = calculateSpriteMetrics(processedCanvases.length, frame, grid)
  canvas.width = metrics.totalWidth
  canvas.height = metrics.totalHeight

  const ctx = canvas.getContext("2d")
  if (!ctx) return metrics

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Fill output background color if not transparent
  const fillColor = resolveOutputFillColor(bg)
  if (fillColor) {
    ctx.fillStyle = fillColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  const cellW = Math.max(1, Math.floor(frame.width))
  const cellH = Math.max(1, Math.floor(frame.height))
  const gapX = Math.max(0, Math.floor(grid.gapX))
  const gapY = Math.max(0, Math.floor(grid.gapY))
  const pad = Math.max(0, Math.floor(grid.padding))

  const maxSlots = metrics.cols * metrics.rows
  const count = Math.min(processedCanvases.length, maxSlots)

  for (let i = 0; i < count; i++) {
    const col = i % metrics.cols
    const row = Math.floor(i / metrics.cols)
    const cellX = pad + col * (cellW + gapX)
    const cellY = pad + row * (cellH + gapY)
    drawFrameIntoCell(ctx, processedCanvases[i], cellX, cellY, frame)
  }

  // Optional visual grid guide lines for preview only
  if (drawGridOverlay) {
    ctx.save()
    ctx.strokeStyle = "rgba(99, 102, 241, 0.55)"
    ctx.lineWidth = Math.max(1, Math.min(2, metrics.totalWidth / 1200))
    ctx.setLineDash([4, 3])
    for (let r = 0; r < metrics.rows; r++) {
      for (let c = 0; c < metrics.cols; c++) {
        const cellX = pad + c * (cellW + gapX)
        const cellY = pad + r * (cellH + gapY)
        ctx.strokeRect(cellX + 0.5, cellY + 0.5, cellW - 1, cellH - 1)
      }
    }
    ctx.restore()
  }

  return metrics
}

export function imageDataToCanvas(imageData: ImageData): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = imageData.width
  c.height = imageData.height
  const ctx = c.getContext("2d")
  if (ctx) {
    ctx.putImageData(imageData, 0, 0)
  }
  return c
}

function getBaseFileName(fileName: string): string {
  return fileName.replace(/\.gif$/i, "") || "sprite"
}

export async function exportSpriteSheetPng(
  processedCanvases: HTMLCanvasElement[],
  fileName: string,
  bg: BackgroundConfig,
  frame: FrameConfig,
  grid: GridConfig
): Promise<void> {
  const exportCanvas = document.createElement("canvas")
  const metrics = renderSpriteSheet(
    exportCanvas,
    processedCanvases,
    bg,
    frame,
    grid,
    false
  )

  const blob = await new Promise<Blob | null>((resolve) =>
    exportCanvas.toBlob(resolve, "image/png")
  )
  if (!blob) throw new Error("Failed to encode PNG")

  const base = getBaseFileName(fileName)
  const outName = `${base}_sprite_${metrics.cols}x${metrics.rows}_${frame.width}x${frame.height}.png`
  triggerDownload(blob, outName)
}

export function exportSpriteMetadataJson(
  selectedFrames: GifFrame[],
  fileName: string,
  bg: BackgroundConfig,
  frame: FrameConfig,
  grid: GridConfig
): void {
  const metrics = calculateSpriteMetrics(selectedFrames.length, frame, grid)
  const base = getBaseFileName(fileName)
  const imageName = `${base}_sprite_${metrics.cols}x${metrics.rows}_${frame.width}x${frame.height}.png`

  const cellW = Math.max(1, Math.floor(frame.width))
  const cellH = Math.max(1, Math.floor(frame.height))
  const gapX = Math.max(0, Math.floor(grid.gapX))
  const gapY = Math.max(0, Math.floor(grid.gapY))
  const pad = Math.max(0, Math.floor(grid.padding))

  const framesMeta = selectedFrames.slice(0, metrics.cols * metrics.rows).map((f, i) => {
    const col = i % metrics.cols
    const row = Math.floor(i / metrics.cols)
    return {
      index: i,
      sourceFrameIndex: f.index,
      x: pad + col * (cellW + gapX),
      y: pad + row * (cellH + gapY),
      w: cellW,
      h: cellH,
      duration: f.delay,
    }
  })

  const payload = {
    meta: {
      app: "Sprite Studio",
      image: imageName,
      size: { w: metrics.totalWidth, h: metrics.totalHeight },
      cellSize: { w: cellW, h: cellH },
      grid: {
        cols: metrics.cols,
        rows: metrics.rows,
        gapX,
        gapY,
        padding: pad,
      },
      background: resolveOutputFillColor(bg) ?? "transparent",
    },
    frames: framesMeta,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  })
  triggerDownload(blob, `${base}_sprite_${metrics.cols}x${metrics.rows}.json`)
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
