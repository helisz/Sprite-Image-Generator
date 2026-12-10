import React, { useCallback, useEffect, useRef, useState } from "react"
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  Grid3X3,
  Hand,
  Maximize2,
  Paintbrush,
  Pause,
  Pipette,
  Play,
  RotateCcw,
  Trash2,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useI18n } from "@/i18n/useI18n"
import { useSpriteStore } from "@/store/useSpriteStore"
import {
  computeFrameDrawRect,
  drawFrameIntoCell,
  renderSpriteSheet,
} from "@/core/spriteComposer"
import {
  doesPixelMatchBg,
  resolveOutputFillColor,
  rgbToHex,
} from "@/core/backgroundRemover"
import type { PreviewMode, SeedPoint, SingleFrameTool } from "@/types/sprite"

interface PreviewStageProps {
  allProcessed: HTMLCanvasElement[]
  selectedCanvases: HTMLCanvasElement[]
}

function interpolateLine(a: SeedPoint, b: SeedPoint): SeedPoint[] {
  const pts: SeedPoint[] = []
  const dx = b.x - a.x
  const dy = b.y - a.y
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))))
  for (let i = 0; i <= steps; i++) {
    pts.push({
      x: Math.round(a.x + (dx * i) / steps),
      y: Math.round(a.y + (dy * i) / steps),
    })
  }
  return pts
}

export function PreviewStage({
  allProcessed,
  selectedCanvases,
}: PreviewStageProps) {
  const { t } = useI18n()

  const frames = useSpriteStore((s) => s.frames)
  const bg = useSpriteStore((s) => s.bg)
  const pixelateEnabled = useSpriteStore((s) => s.pixelate.enabled)
  const frame = useSpriteStore((s) => s.frame)
  const grid = useSpriteStore((s) => s.grid)
  const previewMode = useSpriteStore((s) => s.previewMode)
  const activeFrameIndex = useSpriteStore((s) => s.activeFrameIndex)
  const showGridLines = useSpriteStore((s) => s.showGridLines)
  const activeTool = useSpriteStore((s) => s.activeTool)
  const wandApplyAllFrames = useSpriteStore((s) => s.wandApplyAllFrames)
  const brushApplyAllFrames = useSpriteStore((s) => s.brushApplyAllFrames)
  const brushSize = useSpriteStore((s) => s.brushSize)
  const frameEdits = useSpriteStore((s) => s.frameEdits)
  const editHistory = useSpriteStore((s) => s.editHistory)

  const setPreviewMode = useSpriteStore((s) => s.setPreviewMode)
  const setActiveFrameIndex = useSpriteStore((s) => s.setActiveFrameIndex)
  const setShowGridLines = useSpriteStore((s) => s.setShowGridLines)
  const setActiveTool = useSpriteStore((s) => s.setActiveTool)
  const setWandApplyAllFrames = useSpriteStore((s) => s.setWandApplyAllFrames)
  const setBrushApplyAllFrames = useSpriteStore((s) => s.setBrushApplyAllFrames)
  const setBrushSize = useSpriteStore((s) => s.setBrushSize)
  const updateBg = useSpriteStore((s) => s.updateBg)
  const pushEditHistory = useSpriteStore((s) => s.pushEditHistory)
  const addWandSeed = useSpriteStore((s) => s.addWandSeed)
  const applyBrushStroke = useSpriteStore((s) => s.applyBrushStroke)
  const undoFrameEdit = useSpriteStore((s) => s.undoFrameEdit)
  const resetFrameEdit = useSpriteStore((s) => s.resetFrameEdit)
  const resetAllFrameEdits = useSpriteStore((s) => s.resetAllFrameEdits)
  const showToast = useSpriteStore((s) => s.showToast)

  const sheetCanvasRef = useRef<HTMLCanvasElement>(null)
  const singleCanvasRef = useRef<HTMLCanvasElement>(null)
  const animCanvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)

  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 })

  // Brush drag state
  const isBrushingRef = useRef(false)
  const lastBrushPtRef = useRef<SeedPoint | null>(null)

  // Animation preview state
  const [isPlaying, setIsPlaying] = useState(true)
  const [useOriginalDelay, setUseOriginalDelay] = useState(true)
  const [customFps, setCustomFps] = useState(12)
  const [animIdx, setAnimIdx] = useState(0)

  // Keyboard shortcuts in Single Frame mode: Ctrl+Z (undo), ArrowLeft/Right (step frames)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault()
        undoFrameEdit()
        return
      }
      if (previewMode === "single" && frames.length > 1) {
        if (e.key === "ArrowLeft") {
          e.preventDefault()
          setActiveFrameIndex((activeFrameIndex - 1 + frames.length) % frames.length)
        } else if (e.key === "ArrowRight") {
          e.preventDefault()
          setActiveFrameIndex((activeFrameIndex + 1) % frames.length)
        }
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [previewMode, frames.length, activeFrameIndex, setActiveFrameIndex, undoFrameEdit])

  // Render Sprite Sheet preview
  useEffect(() => {
    if (previewMode !== "sheet") return
    const canvas = sheetCanvasRef.current
    if (!canvas) return
    if (selectedCanvases.length === 0) return

    renderSpriteSheet(canvas, selectedCanvases, bg, frame, grid, showGridLines)
  }, [previewMode, selectedCanvases, bg, frame, grid, showGridLines])

  // Render Single Frame preview
  useEffect(() => {
    if (previewMode !== "single") return
    const canvas = singleCanvasRef.current
    const src = allProcessed[activeFrameIndex]
    if (!canvas || !src) return

    canvas.width = Math.max(1, Math.floor(frame.width))
    canvas.height = Math.max(1, Math.floor(frame.height))
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const fillColor = resolveOutputFillColor(bg)
    if (fillColor) {
      ctx.fillStyle = fillColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    drawFrameIntoCell(ctx, src, 0, 0, frame)
  }, [previewMode, allProcessed, activeFrameIndex, bg, frame])

  // Animation loop
  useEffect(() => {
    if (previewMode !== "animation" || !isPlaying || selectedCanvases.length === 0)
      return

    const selectedMeta = frames.filter((f) => f.selected)
    const safeIdx = animIdx % selectedCanvases.length
    const delayMs = useOriginalDelay
      ? selectedMeta[safeIdx]?.delay ?? 100
      : Math.max(16, Math.round(1000 / Math.max(1, customFps)))

    const timer = setTimeout(() => {
      setAnimIdx((prev) => (prev + 1) % selectedCanvases.length)
    }, delayMs)

    return () => clearTimeout(timer)
  }, [
    previewMode,
    isPlaying,
    selectedCanvases.length,
    animIdx,
    useOriginalDelay,
    customFps,
    frames,
  ])

  // Draw current animation frame
  useEffect(() => {
    if (previewMode !== "animation") return
    const canvas = animCanvasRef.current
    if (!canvas || selectedCanvases.length === 0) return

    const safeIdx = animIdx % selectedCanvases.length
    const src = selectedCanvases[safeIdx]
    if (!src) return

    canvas.width = Math.max(1, Math.floor(frame.width))
    canvas.height = Math.max(1, Math.floor(frame.height))
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    const fillColor = resolveOutputFillColor(bg)
    if (fillColor) {
      ctx.fillStyle = fillColor
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    drawFrameIntoCell(ctx, src, 0, 0, frame)
  }, [previewMode, selectedCanvases, animIdx, bg, frame])

  const fitToStage = () => {
    const stage = stageRef.current
    const activeCanvas =
      previewMode === "sheet"
        ? sheetCanvasRef.current
        : previewMode === "single"
        ? singleCanvasRef.current
        : animCanvasRef.current

    if (!stage || !activeCanvas || activeCanvas.width === 0) {
      setZoom(1)
      setPan({ x: 0, y: 0 })
      return
    }
    const pad = 48
    const availW = Math.max(100, stage.clientWidth - pad)
    const availH = Math.max(100, stage.clientHeight - pad)
    const nextZoom = Math.min(
      4,
      Math.max(0.1, Math.min(availW / activeCanvas.width, availH / activeCanvas.height))
    )
    setZoom(Number(nextZoom.toFixed(2)))
    setPan({ x: 0, y: 0 })
  }

  useEffect(() => {
    const id = requestAnimationFrame(() => fitToStage())
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewMode, frames.length])

  /**
   * Maps a client pointer event on singleCanvas accurately to source GIF pixel coordinates.
   */
  const clientToSourcePixel = useCallback(
    (clientX: number, clientY: number): SeedPoint | null => {
      const rawFrame = frames[activeFrameIndex]
      const canvas = singleCanvasRef.current
      if (!rawFrame || !canvas) return null

      const rect = canvas.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null

      const cellX = ((clientX - rect.left) / rect.width) * canvas.width
      const cellY = ((clientY - rect.top) / rect.height) * canvas.height
      const drawRect = computeFrameDrawRect(rawFrame.width, rawFrame.height, frame)
      if (drawRect.drawW <= 0 || drawRect.drawH <= 0) return null

      const srcX = Math.floor(((cellX - drawRect.dx) / drawRect.drawW) * rawFrame.width)
      const srcY = Math.floor(((cellY - drawRect.dy) / drawRect.drawH) * rawFrame.height)

      if (srcX < 0 || srcY < 0 || srcX >= rawFrame.width || srcY >= rawFrame.height) {
        return null
      }
      return { x: srcX, y: srcY }
    },
    [frames, activeFrameIndex, frame]
  )

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 1.12 : 0.89
    setZoom((z) => Number(Math.min(12, Math.max(0.1, z * delta)).toFixed(2)))
  }

  const isSingleInteractiveTool =
    previewMode === "single" && activeTool !== "pan"

  const handleStagePointerDown = (e: React.PointerEvent) => {
    // Allow middle-mouse pan even while using an editing tool
    if (isSingleInteractiveTool && e.button !== 1) return
    setIsPanning(true)
    panStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const handleStagePointerMove = (e: React.PointerEvent) => {
    if (!isPanning) return
    setPan({
      x: panStartRef.current.panX + (e.clientX - panStartRef.current.x),
      y: panStartRef.current.panY + (e.clientY - panStartRef.current.y),
    })
  }

  const handleStagePointerUp = () => {
    setIsPanning(false)
  }

  const handleSinglePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || activeTool === "pan") return
    e.stopPropagation()

    const pt = clientToSourcePixel(e.clientX, e.clientY)
    if (!pt) return

    const rawFrame = frames[activeFrameIndex]
    if (!rawFrame) return

    if (activeTool === "eyedropper") {
      const idx = (pt.y * rawFrame.width + pt.x) * 4
      const { data } = rawFrame.imageData
      const hex = rgbToHex(data[idx], data[idx + 1], data[idx + 2])
      updateBg({
        targetColor: hex,
        mode: bg.mode === "none" ? "floodFill" : bg.mode,
      })
      setActiveTool("pan")
      return
    }

    if (activeTool === "wand") {
      if (wandApplyAllFrames) {
        const idx = (pt.y * rawFrame.width + pt.x) * 4
        const { data } = rawFrame.imageData
        const clickedHex = rgbToHex(data[idx], data[idx + 1], data[idx + 2])

        const matchingIndices = frames
          .filter(
            (f) =>
              f.index === activeFrameIndex ||
              doesPixelMatchBg(
                f.imageData,
                pt.x,
                pt.y,
                clickedHex,
                Math.max(12, bg.tolerance)
              )
          )
          .map((f) => f.index)

        addWandSeed(matchingIndices, pt)
        showToast(t("editAppliedAllToast", { count: matchingIndices.length }))
      } else {
        addWandSeed([activeFrameIndex], pt)
      }
      return
    }

    if (activeTool === "eraser" || activeTool === "restore") {
      pushEditHistory()
      isBrushingRef.current = true
      lastBrushPtRef.current = pt
      e.currentTarget.setPointerCapture(e.pointerId)
      const targetFrames = brushApplyAllFrames
        ? frames.map((f) => f.index)
        : [activeFrameIndex]
      applyBrushStroke(
        targetFrames,
        [pt],
        brushSize / 2,
        activeTool === "eraser" ? 1 : 2
      )
    }
  }

  const handleSinglePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isBrushingRef.current) return
    if (activeTool !== "eraser" && activeTool !== "restore") return
    const pt = clientToSourcePixel(e.clientX, e.clientY)
    if (!pt) return

    const prev = lastBrushPtRef.current ?? pt
    const points = interpolateLine(prev, pt)
    lastBrushPtRef.current = pt
    const targetFrames = brushApplyAllFrames
      ? frames.map((f) => f.index)
      : [activeFrameIndex]
    applyBrushStroke(
      targetFrames,
      points,
      brushSize / 2,
      activeTool === "eraser" ? 1 : 2
    )
  }

  const handleSinglePointerUp = () => {
    isBrushingRef.current = false
    lastBrushPtRef.current = null
  }

  const isTransparentFill = bg.fillType === "transparent"
  const hasCurrentFrameEdit = Boolean(frameEdits[activeFrameIndex])
  const hasAnyFrameEdit = Object.keys(frameEdits).length > 0

  const toolHint =
    activeTool === "eyedropper"
      ? t("eyedropperHint")
      : activeTool === "wand"
      ? t("wandHint")
      : activeTool === "eraser"
      ? t("eraserHint")
      : activeTool === "restore"
      ? t("restoreHint")
      : null

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#0c0c0f]">
      {/* Top Stage Toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-card/70 px-3">
        <Tabs
          value={previewMode}
          onValueChange={(v) => setPreviewMode(v as PreviewMode)}
        >
          <TabsList className="h-7">
            <TabsTrigger value="sheet" className="h-6 px-2.5 text-[11px]">
              {t("tabSheet")}
            </TabsTrigger>
            <TabsTrigger value="single" className="h-6 px-2.5 text-[11px]">
              {t("tabSingle")}
            </TabsTrigger>
            <TabsTrigger value="animation" className="h-6 px-2.5 text-[11px]">
              {t("tabAnimation")}
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          {previewMode === "sheet" && (
            <Button
              variant={showGridLines ? "secondary" : "ghost"}
              size="sm"
              className="h-7 gap-1.5 text-[11px]"
              onClick={() => setShowGridLines(!showGridLines)}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              {t("gridLines")}
            </Button>
          )}

          {previewMode === "single" && frames.length > 0 && (
            <div className="flex items-center rounded-md border border-border bg-background/60">
              <Button
                variant="ghost"
                size="icon-sm"
                className="h-6 w-6 rounded-none"
                onClick={() =>
                  setActiveFrameIndex(
                    (activeFrameIndex - 1 + frames.length) % frames.length
                  )
                }
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="min-w-[54px] text-center font-mono text-[11px] text-muted-foreground">
                #{String(activeFrameIndex + 1).padStart(2, "0")}/{frames.length}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="h-6 w-6 rounded-none"
                onClick={() =>
                  setActiveFrameIndex((activeFrameIndex + 1) % frames.length)
                }
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}

          <div className="flex items-center rounded-md border border-border bg-background/60">
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-6 w-6 rounded-none"
              onClick={() =>
                setZoom((z) => Number(Math.max(0.1, z / 1.25).toFixed(2)))
              }
            >
              <ZoomOut className="h-3 w-3" />
            </Button>
            <span className="min-w-[44px] text-center font-mono text-[11px] text-muted-foreground">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              className="h-6 w-6 rounded-none"
              onClick={() =>
                setZoom((z) => Number(Math.min(12, z * 1.25).toFixed(2)))
              }
            >
              <ZoomIn className="h-3 w-3" />
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1 text-[11px]"
            onClick={fitToStage}
          >
            <Maximize2 className="h-3 w-3" />
            {t("fitView")}
          </Button>
        </div>
      </div>

      {/* Single-Frame Precision Editing Toolbar */}
      {previewMode === "single" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/40 px-3 py-1.5">
          {/* Tools */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: "pan", label: t("toolPan"), icon: Hand },
                { id: "eyedropper", label: t("toolEyedropper"), icon: Pipette },
                { id: "wand", label: t("toolWand"), icon: Wand2 },
                { id: "eraser", label: t("toolEraser"), icon: Eraser },
                { id: "restore", label: t("toolRestore"), icon: Paintbrush },
              ] as {
                id: SingleFrameTool
                label: string
                icon: React.ComponentType<{ className?: string }>
              }[]
            ).map((tool) => {
              const Icon = tool.icon
              const active = activeTool === tool.id
              return (
                <Button
                  key={tool.id}
                  variant={active ? "default" : "secondary"}
                  size="sm"
                  className="h-7 gap-1 px-2 text-[11px]"
                  onClick={() => setActiveTool(tool.id)}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tool.label}
                </Button>
              )
            })}

            {/* Contextual Tool Options */}
            {activeTool === "wand" && (
              <div className="ml-2 flex items-center gap-1.5 rounded-md border border-border bg-background/50 px-2 py-1 text-[11px] text-muted-foreground">
                <Switch
                  checked={wandApplyAllFrames}
                  onCheckedChange={setWandApplyAllFrames}
                />
                <span>{t("wandApplyAllFrames")}</span>
              </div>
            )}

            {(activeTool === "eraser" || activeTool === "restore") && (
              <>
                <div className="ml-2 flex items-center gap-2 rounded-md border border-border bg-background/50 px-2.5 py-1 text-[11px] text-muted-foreground">
                  <span>
                    {t("brushSize")}: {brushSize}px
                  </span>
                  <Slider
                    className="w-20"
                    min={1}
                    max={40}
                    step={1}
                    value={[brushSize]}
                    onValueChange={([v]) => setBrushSize(v)}
                  />
                </div>
                <div className="flex items-center gap-1.5 rounded-md border border-border bg-background/50 px-2 py-1 text-[11px] text-muted-foreground">
                  <Switch
                    checked={brushApplyAllFrames}
                    onCheckedChange={setBrushApplyAllFrames}
                  />
                  <span>{t("wandApplyAllFrames")}</span>
                </div>
              </>
            )}
          </div>

          {/* Undo & Reset actions */}
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-[11px]"
              disabled={editHistory.length === 0}
              onClick={undoFrameEdit}
              title="Ctrl+Z"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {t("undoEdit")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-[11px]"
              disabled={!hasCurrentFrameEdit}
              onClick={() => resetFrameEdit(activeFrameIndex)}
            >
              <RotateCcw className="h-3 w-3" />
              {t("resetFrameEdit")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-[11px] text-muted-foreground hover:text-destructive"
              disabled={!hasAnyFrameEdit}
              onClick={resetAllFrameEdits}
            >
              <Trash2 className="h-3 w-3" />
              {t("resetAllEdits")}
            </Button>
          </div>
        </div>
      )}

      {/* Contextual Tool Hint Banner */}
      {previewMode === "single" && toolHint && (
        <div className="flex items-center justify-center gap-2 border-b border-primary/25 bg-primary/10 py-1 text-[11px] text-primary-foreground/90">
          <span>{toolHint}</span>
        </div>
      )}

      {/* Main Canvas Viewport */}
      <div
        ref={stageRef}
        onWheel={handleWheel}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        className={`relative flex flex-1 items-center justify-center overflow-hidden select-none ${
          isSingleInteractiveTool
            ? "cursor-crosshair"
            : isPanning
            ? "cursor-grabbing"
            : "cursor-grab"
        }`}
      >
        {selectedCanvases.length === 0 && previewMode !== "single" ? (
          <div className="rounded-lg border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
            {t("noFramesSelected")}
          </div>
        ) : (
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "center center",
            }}
            className={`shadow-2xl ring-1 ring-white/10 ${
              isTransparentFill ? "bg-checkerboard" : ""
            }`}
          >
            {previewMode === "sheet" && (
              <canvas
                ref={sheetCanvasRef}
                className="block"
                style={{
                  imageRendering:
                    frame.pixelated || pixelateEnabled ? "pixelated" : "auto",
                }}
              />
            )}
            {previewMode === "single" && (
              <canvas
                ref={singleCanvasRef}
                onPointerDown={handleSinglePointerDown}
                onPointerMove={handleSinglePointerMove}
                onPointerUp={handleSinglePointerUp}
                onPointerCancel={handleSinglePointerUp}
                className="block"
                style={{
                  imageRendering:
                    frame.pixelated || pixelateEnabled ? "pixelated" : "auto",
                }}
              />
            )}
            {previewMode === "animation" && (
              <canvas
                ref={animCanvasRef}
                className="block"
                style={{
                  imageRendering:
                    frame.pixelated || pixelateEnabled ? "pixelated" : "auto",
                }}
              />
            )}
          </div>
        )}

        {/* Floating Animation Controls */}
        {previewMode === "animation" && selectedCanvases.length > 0 && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-border bg-card/95 px-3.5 py-2 shadow-xl backdrop-blur"
          >
            <Button
              size="sm"
              variant="secondary"
              className="h-7 gap-1.5"
              onClick={() => setIsPlaying(!isPlaying)}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  {t("pause")}
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {t("play")}
                </>
              )}
            </Button>

            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Switch
                checked={useOriginalDelay}
                onCheckedChange={setUseOriginalDelay}
              />
              <span>{t("useOriginalDelay")}</span>
            </div>

            {!useOriginalDelay && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">
                  {t("fpsLabel")}: {customFps}
                </span>
                <Slider
                  className="w-24"
                  min={1}
                  max={60}
                  step={1}
                  value={[customFps]}
                  onValueChange={([v]) => setCustomFps(v)}
                />
              </div>
            )}

            <span className="font-mono text-[11px] text-muted-foreground">
              #{(animIdx % selectedCanvases.length) + 1}/{selectedCanvases.length}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
