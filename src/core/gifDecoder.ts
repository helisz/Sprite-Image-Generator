import { decompressFrames, parseGIF } from "gifuct-js"
import type { GifFrame } from "@/types/sprite"
import { detectCornerColor } from "./backgroundRemover"

export interface DecodedGifResult {
  width: number
  height: number
  frames: GifFrame[]
  detectedBgColor: string
}

/**
 * Decodes a GIF File into full RGBA composited frames, properly respecting
 * GIF disposal methods (0/1: keep, 2: restore to background, 3: restore to previous).
 */
export async function decodeGifFile(file: File): Promise<DecodedGifResult> {
  const buffer = await file.arrayBuffer()
  const gif = parseGIF(buffer)
  const parsedFrames = decompressFrames(gif, true)

  if (!parsedFrames || parsedFrames.length === 0) {
    throw new Error("No frames found in GIF")
  }

  const width = gif.lsd.width || parsedFrames[0].dims.width
  const height = gif.lsd.height || parsedFrames[0].dims.height

  // Main compositing canvas
  const compCanvas = document.createElement("canvas")
  compCanvas.width = width
  compCanvas.height = height
  const compCtx = compCanvas.getContext("2d", { willReadFrequently: true })
  if (!compCtx) throw new Error("Failed to create 2D canvas context")

  // Temporary patch canvas
  const patchCanvas = document.createElement("canvas")
  const patchCtx = patchCanvas.getContext("2d")
  if (!patchCtx) throw new Error("Failed to create patch canvas context")

  // Thumbnail canvas (max 96px)
  const thumbCanvas = document.createElement("canvas")
  const thumbMax = 96
  const thumbScale = Math.min(1, thumbMax / Math.max(width, height))
  thumbCanvas.width = Math.max(1, Math.round(width * thumbScale))
  thumbCanvas.height = Math.max(1, Math.round(height * thumbScale))
  const thumbCtx = thumbCanvas.getContext("2d")

  const frames: GifFrame[] = []
  let previousSnapshot: ImageData | null = null

  for (let i = 0; i < parsedFrames.length; i++) {
    const pf = parsedFrames[i]
    const { dims, patch, disposalType, delay } = pf

    // Save snapshot before drawing if disposalType === 3 (restore to previous)
    if (disposalType === 3) {
      previousSnapshot = compCtx.getImageData(0, 0, width, height)
    }

    // Draw current frame patch onto patchCanvas
    patchCanvas.width = dims.width
    patchCanvas.height = dims.height
    const patchImageData = patchCtx.createImageData(dims.width, dims.height)
    patchImageData.data.set(patch)
    patchCtx.putImageData(patchImageData, 0, 0)

    // Composite patch onto main canvas
    compCtx.drawImage(patchCanvas, dims.left, dims.top)

    // Capture full frame RGBA data
    const fullImageData = compCtx.getImageData(0, 0, width, height)

    // Generate thumbnail blob URL
    let thumbnailUrl = ""
    if (thumbCtx) {
      thumbCtx.clearRect(0, 0, thumbCanvas.width, thumbCanvas.height)
      thumbCtx.drawImage(
        compCanvas,
        0,
        0,
        thumbCanvas.width,
        thumbCanvas.height
      )
      const blob = await new Promise<Blob | null>((resolve) =>
        thumbCanvas.toBlob(resolve, "image/png")
      )
      if (blob) {
        thumbnailUrl = URL.createObjectURL(blob)
      }
    }

    frames.push({
      index: i,
      width,
      height,
      delay: Math.max(20, delay || 100),
      imageData: fullImageData,
      thumbnailUrl,
      selected: true,
    })

    // Apply disposal method for the NEXT frame
    if (disposalType === 2) {
      compCtx.clearRect(dims.left, dims.top, dims.width, dims.height)
    } else if (disposalType === 3 && previousSnapshot) {
      compCtx.putImageData(previousSnapshot, 0, 0)
    }
  }

  const detectedBgColor = detectCornerColor(frames[0].imageData)

  return {
    width,
    height,
    frames,
    detectedBgColor,
  }
}
