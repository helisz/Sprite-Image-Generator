import { useMemo, useRef } from "react"
import { useSpriteStore } from "@/store/useSpriteStore"
import { processFrameBackground } from "@/core/backgroundRemover"
import { pixelateImageData } from "@/core/pixelator"
import { imageDataToCanvas } from "@/core/spriteComposer"
import type { FrameEditData } from "@/types/sprite"

interface CachedFrameEntry {
  imageData: ImageData
  editRef: FrameEditData | undefined
  pipelineKey: string
  canvas: HTMLCanvasElement
}

/**
 * Memoizes processed HTMLCanvasElements per frame (Background Removal + Shadow + Erode + Pixelate).
 * When brushing or clicking magic wand on a single frame, ONLY that frame's canvas
 * is recomputed while all other frames reuse their cached canvases instantly.
 */
export function useProcessedFrames() {
  const frames = useSpriteStore((s) => s.frames)
  const frameEdits = useSpriteStore((s) => s.frameEdits)

  const mode = useSpriteStore((s) => s.bg.mode)
  const targetColor = useSpriteStore((s) => s.bg.targetColor)
  const tolerance = useSpriteStore((s) => s.bg.tolerance)
  const edgeSmooth = useSpriteStore((s) => s.bg.edgeSmooth)
  const edgeErode = useSpriteStore((s) => s.bg.edgeErode)
  const shadowMode = useSpriteStore((s) => s.bg.shadowMode)
  const shadowSensitivity = useSpriteStore((s) => s.bg.shadowSensitivity)
  const removeInteriorHoles = useSpriteStore((s) => s.bg.removeInteriorHoles)
  const interiorHoleMinArea = useSpriteStore((s) => s.bg.interiorHoleMinArea)

  const pixelate = useSpriteStore((s) => s.pixelate)

  const cacheRef = useRef<Map<number, CachedFrameEntry>>(new Map())

  const allProcessed = useMemo(() => {
    const pipelineKey = [
      mode,
      targetColor,
      tolerance,
      edgeSmooth,
      edgeErode,
      shadowMode,
      shadowSensitivity,
      removeInteriorHoles,
      interiorHoleMinArea,
      pixelate.enabled,
      pixelate.mode,
      pixelate.pixelSize,
      pixelate.targetWidth,
      pixelate.alphaThreshold,
      pixelate.colorLevels,
    ].join("|")

    const bgConfig = {
      mode,
      targetColor,
      tolerance,
      edgeSmooth,
      edgeErode,
      shadowMode,
      shadowSensitivity,
      removeInteriorHoles,
      interiorHoleMinArea,
      fillType: "transparent" as const,
      customFillColor: "#000000",
    }

    const nextCache = new Map<number, CachedFrameEntry>()
    const result = frames.map((f) => {
      const editRef = frameEdits[f.index]
      const prev = cacheRef.current.get(f.index)
      if (
        prev &&
        prev.imageData === f.imageData &&
        prev.editRef === editRef &&
        prev.pipelineKey === pipelineKey
      ) {
        nextCache.set(f.index, prev)
        return prev.canvas
      }

      const bgProcessed = processFrameBackground(f.imageData, bgConfig, editRef)
      const finalData = pixelate.enabled
        ? pixelateImageData(bgProcessed, pixelate)
        : bgProcessed
      const canvas = imageDataToCanvas(finalData)
      nextCache.set(f.index, {
        imageData: f.imageData,
        editRef,
        pipelineKey,
        canvas,
      })
      return canvas
    })

    cacheRef.current = nextCache
    return result
  }, [
    frames,
    frameEdits,
    mode,
    targetColor,
    tolerance,
    edgeSmooth,
    edgeErode,
    shadowMode,
    shadowSensitivity,
    removeInteriorHoles,
    interiorHoleMinArea,
    pixelate,
  ])

  const selectedFrames = useMemo(
    () => frames.filter((f) => f.selected),
    [frames]
  )

  const selectedCanvases = useMemo(
    () =>
      frames
        .map((f, i) => (f.selected ? allProcessed[i] : null))
        .filter((c): c is HTMLCanvasElement => c !== null),
    [frames, allProcessed]
  )

  return { allProcessed, selectedFrames, selectedCanvases }
}
