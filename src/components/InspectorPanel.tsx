import {
  Bookmark,
  Check,
  Eraser,
  Frame,
  Grid,
  Link2,
  Link2Off,
  Pipette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useI18n } from "@/i18n/useI18n"
import { useSpriteStore } from "@/store/useSpriteStore"
import { detectCornerColor } from "@/core/backgroundRemover"
import { calculateSpriteMetrics } from "@/core/spriteComposer"
import type {
  AnchorPosition,
  AspectPreset,
  BgFillType,
  BgRemoveMode,
  FitMode,
  PixelateMode,
  ShadowMode,
} from "@/types/sprite"

const ANCHOR_OPTIONS: AnchorPosition[] = [
  "top-left",
  "top-center",
  "top-right",
  "center-left",
  "center",
  "center-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
]

export function InspectorPanel() {
  const { t } = useI18n()

  const frames = useSpriteStore((s) => s.frames)
  const sourceWidth = useSpriteStore((s) => s.sourceWidth)
  const sourceHeight = useSpriteStore((s) => s.sourceHeight)
  const bg = useSpriteStore((s) => s.bg)
  const pixelate = useSpriteStore((s) => s.pixelate)
  const frame = useSpriteStore((s) => s.frame)
  const grid = useSpriteStore((s) => s.grid)
  const eyedropperActive = useSpriteStore((s) => s.activeTool === "eyedropper")

  const presets = useSpriteStore((s) => s.presets)
  const activePresetId = useSpriteStore((s) => s.activePresetId)
  const draftPresetName = useSpriteStore((s) => s.draftPresetName)
  const draftPresetDescription = useSpriteStore((s) => s.draftPresetDescription)

  const updateBg = useSpriteStore((s) => s.updateBg)
  const updatePixelate = useSpriteStore((s) => s.updatePixelate)
  const updateFrame = useSpriteStore((s) => s.updateFrame)
  const updateGrid = useSpriteStore((s) => s.updateGrid)
  const setEyedropperActive = useSpriteStore((s) => s.setEyedropperActive)
  const setDraftPresetName = useSpriteStore((s) => s.setDraftPresetName)
  const setDraftPresetDescription = useSpriteStore(
    (s) => s.setDraftPresetDescription
  )
  const saveNewPreset = useSpriteStore((s) => s.saveNewPreset)
  const updatePreset = useSpriteStore((s) => s.updatePreset)
  const deletePreset = useSpriteStore((s) => s.deletePreset)
  const applyPreset = useSpriteStore((s) => s.applyPreset)
  const showToast = useSpriteStore((s) => s.showToast)

  const selectedCount = Math.max(1, frames.filter((f) => f.selected).length)
  const metrics = calculateSpriteMetrics(selectedCount, frame, grid)

  const handleAutoSampleCorners = () => {
    if (frames.length === 0) return
    const hex = detectCornerColor(frames[0].imageData)
    updateBg({
      targetColor: hex,
      mode: bg.mode === "none" ? "floodFill" : bg.mode,
    })
  }

  const handleWidthChange = (nextW: number) => {
    const safeW = Math.max(1, Math.min(4096, Math.floor(nextW || 1)))
    if (frame.lockAspectRatio && frame.width > 0) {
      const ratio = frame.height / frame.width
      const nextH = Math.max(1, Math.min(4096, Math.round(safeW * ratio)))
      updateFrame({ width: safeW, height: nextH })
    } else {
      updateFrame({ width: safeW, aspectPreset: "custom" })
    }
  }

  const handleHeightChange = (nextH: number) => {
    const safeH = Math.max(1, Math.min(4096, Math.floor(nextH || 1)))
    if (frame.lockAspectRatio && frame.height > 0) {
      const ratio = frame.width / frame.height
      const nextW = Math.max(1, Math.min(4096, Math.round(safeH * ratio)))
      updateFrame({ width: nextW, height: safeH })
    } else {
      updateFrame({ height: safeH, aspectPreset: "custom" })
    }
  }

  const handleAspectPreset = (preset: AspectPreset) => {
    if (preset === "original" && sourceWidth > 0 && sourceHeight > 0) {
      const ratio = sourceHeight / sourceWidth
      updateFrame({
        aspectPreset: preset,
        lockAspectRatio: true,
        height: Math.max(1, Math.round(frame.width * ratio)),
      })
    } else if (preset === "1:1") {
      updateFrame({
        aspectPreset: preset,
        lockAspectRatio: true,
        height: frame.width,
      })
    } else if (preset === "4:3") {
      updateFrame({
        aspectPreset: preset,
        lockAspectRatio: true,
        height: Math.max(1, Math.round((frame.width * 3) / 4)),
      })
    } else if (preset === "16:9") {
      updateFrame({
        aspectPreset: preset,
        lockAspectRatio: true,
        height: Math.max(1, Math.round((frame.width * 9) / 16)),
      })
    } else {
      updateFrame({ aspectPreset: "custom", lockAspectRatio: false })
    }
  }

  const handleSaveNewPreset = () => {
    saveNewPreset(draftPresetName, draftPresetDescription)
    showToast(t("presetSavedToast"))
  }

  const handleUpdateCurrentPreset = () => {
    if (!activePresetId) return
    updatePreset(activePresetId, draftPresetName, draftPresetDescription)
    showToast(t("presetUpdatedToast"))
  }

  const handleApplyPreset = (id: string) => {
    applyPreset(id)
    showToast(t("presetApplied"))
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l border-border bg-card">
      <Tabs defaultValue="bg" className="flex flex-1 flex-col overflow-hidden">
        <div className="border-b border-border px-2.5 py-2">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="bg" className="gap-1 px-1 text-[11px]">
              <Eraser className="h-3 w-3" />
              {t("inspectorBg")}
            </TabsTrigger>
            <TabsTrigger value="frame" className="gap-1 px-1 text-[11px]">
              <Frame className="h-3 w-3" />
              {t("inspectorFrame")}
            </TabsTrigger>
            <TabsTrigger value="grid" className="gap-1 px-1 text-[11px]">
              <Grid className="h-3 w-3" />
              {t("inspectorGrid")}
            </TabsTrigger>
            <TabsTrigger value="presets" className="gap-1 px-1 text-[11px]">
              <Bookmark className="h-3 w-3" />
              {t("inspectorPresets")}
            </TabsTrigger>
          </TabsList>
        </div>

        {/* 1. BACKGROUND TAB */}
        <TabsContent
          value="bg"
          className="mt-0 flex-1 space-y-4 overflow-y-auto p-3.5"
        >
          <div className="space-y-2">
            <Label>{t("bgRemoveMode")}</Label>
            <Select
              value={bg.mode}
              onValueChange={(v) => updateBg({ mode: v as BgRemoveMode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("bgModeNone")}</SelectItem>
                <SelectItem value="floodFill">{t("bgModeFlood")}</SelectItem>
                <SelectItem value="colorKey">{t("bgModeColorKey")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {bg.mode !== "none" && (
            <>
              <div className="space-y-2">
                <Label>{t("bgTargetColor")}</Label>
                <div className="flex items-center gap-2">
                  <div className="relative flex h-8 w-10 shrink-0 overflow-hidden rounded-md border border-border">
                    <input
                      type="color"
                      value={bg.targetColor}
                      onChange={(e) => updateBg({ targetColor: e.target.value })}
                      className="h-10 w-12 -translate-x-1 -translate-y-1 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </div>
                  <Input
                    value={bg.targetColor}
                    onChange={(e) => updateBg({ targetColor: e.target.value })}
                    className="font-mono uppercase"
                  />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleAutoSampleCorners}
                  >
                    <Sparkles className="h-3 w-3" />
                    {t("bgAutoSample")}
                  </Button>
                  <Button
                    variant={eyedropperActive ? "default" : "secondary"}
                    size="sm"
                    onClick={() => setEyedropperActive(!eyedropperActive)}
                  >
                    <Pipette className="h-3 w-3" />
                    {t("bgPickFromCanvas")}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t("bgTolerance")}</Label>
                  <span className="font-mono text-xs text-foreground">
                    {bg.tolerance}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={100}
                  step={1}
                  value={[bg.tolerance]}
                  onValueChange={([v]) => updateBg({ tolerance: v })}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t("bgEdgeSmooth")}</Label>
                  <span className="font-mono text-xs text-foreground">
                    {bg.edgeSmooth}
                  </span>
                </div>
                <Slider
                  min={0}
                  max={10}
                  step={1}
                  value={[bg.edgeSmooth]}
                  onValueChange={([v]) => updateBg({ edgeSmooth: v })}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>{t("bgEdgeErode")}</Label>
                  <span className="font-mono text-xs text-foreground">
                    {bg.edgeErode}px
                  </span>
                </div>
                <Slider
                  min={0}
                  max={5}
                  step={1}
                  value={[bg.edgeErode]}
                  onValueChange={([v]) => updateBg({ edgeErode: v })}
                />
              </div>

              {/* Shadow Handling */}
              <div className="space-y-2.5 rounded-lg border border-border/80 bg-background/40 p-2.5">
                <div className="space-y-1">
                  <Label className="text-foreground">{t("bgShadowMode")}</Label>
                  <p className="text-[10px] leading-snug text-muted-foreground">
                    {t("bgShadowHint")}
                  </p>
                </div>
                <Select
                  value={bg.shadowMode}
                  onValueChange={(v) => updateBg({ shadowMode: v as ShadowMode })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t("bgShadowNone")}</SelectItem>
                    <SelectItem value="remove">{t("bgShadowRemove")}</SelectItem>
                    <SelectItem value="toAlpha">{t("bgShadowToAlpha")}</SelectItem>
                  </SelectContent>
                </Select>

                {bg.shadowMode !== "none" && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px]">
                        {t("bgShadowSensitivity")}
                      </Label>
                      <span className="font-mono text-[11px] text-foreground">
                        {bg.shadowSensitivity}
                      </span>
                    </div>
                    <Slider
                      min={1}
                      max={100}
                      step={1}
                      value={[bg.shadowSensitivity]}
                      onValueChange={([v]) =>
                        updateBg({ shadowSensitivity: v })
                      }
                    />
                  </div>
                )}
              </div>

              {bg.mode === "floodFill" && (
                <div className="space-y-2.5 rounded-lg border border-border/80 bg-background/40 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <Label className="text-foreground">
                        {t("bgInteriorHoles")}
                      </Label>
                      <p className="text-[10px] leading-snug text-muted-foreground">
                        {t("bgInteriorHolesHint")}
                      </p>
                    </div>
                    <Switch
                      checked={bg.removeInteriorHoles}
                      onCheckedChange={(v) =>
                        updateBg({ removeInteriorHoles: v })
                      }
                    />
                  </div>

                  {bg.removeInteriorHoles && (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-[11px]">
                          {t("bgInteriorMinArea")}
                        </Label>
                        <span className="font-mono text-[11px] text-foreground">
                          {bg.interiorHoleMinArea}
                        </span>
                      </div>
                      <Slider
                        min={1}
                        max={200}
                        step={1}
                        value={[bg.interiorHoleMinArea]}
                        onValueChange={([v]) =>
                          updateBg({ interiorHoleMinArea: v })
                        }
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <Separator />

          {/* Output Background Fill */}
          <div className="space-y-2.5">
            <Label>{t("bgOutputFill")}</Label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    type: "transparent",
                    label: t("bgFillTransparent"),
                    swatchClass: "bg-checkerboard",
                  },
                  {
                    type: "white",
                    label: t("bgFillWhite"),
                    swatchClass: "bg-white",
                  },
                  {
                    type: "green",
                    label: t("bgFillGreen"),
                    swatchClass: "bg-[#00FF00]",
                  },
                  {
                    type: "custom",
                    label: t("bgFillCustom"),
                    swatchClass: "",
                  },
                ] as {
                  type: BgFillType
                  label: string
                  swatchClass: string
                }[]
              ).map((item) => {
                const active = bg.fillType === item.type
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => updateBg({ fillType: item.type })}
                    className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                      active
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-background/40 text-muted-foreground hover:border-zinc-600 hover:text-foreground"
                    }`}
                  >
                    <span
                      className={`h-4 w-4 shrink-0 rounded-sm border border-white/20 ${item.swatchClass}`}
                      style={
                        item.type === "custom"
                          ? { backgroundColor: bg.customFillColor }
                          : undefined
                      }
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                )
              })}
            </div>

            {bg.fillType === "custom" && (
              <div className="flex items-center gap-2 pt-1">
                <div className="relative flex h-8 w-10 shrink-0 overflow-hidden rounded-md border border-border">
                  <input
                    type="color"
                    value={bg.customFillColor}
                    onChange={(e) =>
                      updateBg({ customFillColor: e.target.value })
                    }
                    className="h-10 w-12 -translate-x-1 -translate-y-1 cursor-pointer border-0 bg-transparent p-0"
                  />
                </div>
                <Input
                  value={bg.customFillColor}
                  onChange={(e) =>
                    updateBg({ customFillColor: e.target.value })
                  }
                  className="font-mono uppercase"
                />
              </div>
            )}
          </div>
        </TabsContent>

        {/* 2. FRAME TAB */}
        <TabsContent
          value="frame"
          className="mt-0 flex-1 space-y-4 overflow-y-auto p-3.5"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t("frameDimensions")}</Label>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-1.5 text-[11px] text-muted-foreground"
                onClick={() =>
                  sourceWidth > 0 &&
                  updateFrame({
                    width: sourceWidth,
                    height: sourceHeight,
                    aspectPreset: "original",
                    scale: 100,
                  })
                }
              >
                <RotateCcw className="h-3 w-3" />
                {t("resetFrameSize")}
              </Button>
            </div>

            <div className="flex items-end gap-1.5">
              <div className="flex-1 space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("width")}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={4096}
                  value={frame.width}
                  onChange={(e) => handleWidthChange(Number(e.target.value))}
                  className="font-mono"
                />
              </div>

              <Button
                variant={frame.lockAspectRatio ? "secondary" : "ghost"}
                size="icon"
                className="shrink-0"
                title={t("lockRatio")}
                onClick={() =>
                  updateFrame({ lockAspectRatio: !frame.lockAspectRatio })
                }
              >
                {frame.lockAspectRatio ? (
                  <Link2 className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <Link2Off className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </Button>

              <div className="flex-1 space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("height")}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={4096}
                  value={frame.height}
                  onChange={(e) => handleHeightChange(Number(e.target.value))}
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          {/* Aspect Ratio Presets */}
          <div className="space-y-2">
            <Label>{t("aspectPreset")}</Label>
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: "original", label: t("aspectOriginal") },
                  { id: "1:1", label: "1:1" },
                  { id: "4:3", label: "4:3" },
                  { id: "16:9", label: "16:9" },
                  { id: "custom", label: t("aspectCustom") },
                ] as { id: AspectPreset; label: string }[]
              ).map((p) => (
                <Button
                  key={p.id}
                  variant={frame.aspectPreset === p.id ? "default" : "secondary"}
                  size="sm"
                  className="h-7 px-1 text-[10px]"
                  onClick={() => handleAspectPreset(p.id)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          <Separator />

          {/* Fit Mode & Scale */}
          <div className="space-y-2">
            <Label>{t("fitMode")}</Label>
            <Select
              value={frame.fitMode}
              onValueChange={(v) => updateFrame({ fitMode: v as FitMode })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="contain">{t("fitContain")}</SelectItem>
                <SelectItem value="cover">{t("fitCover")}</SelectItem>
                <SelectItem value="stretch">{t("fitStretch")}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t("scale")}</Label>
              <span className="font-mono text-xs text-foreground">
                {frame.scale}%
              </span>
            </div>
            <Slider
              min={10}
              max={300}
              step={1}
              value={[frame.scale]}
              onValueChange={([v]) => updateFrame({ scale: v })}
            />
          </div>

          {/* 9-point Anchor */}
          <div className="space-y-2">
            <Label>{t("anchor")}</Label>
            <div className="grid w-28 grid-cols-3 gap-1 rounded-md border border-border bg-background/50 p-1.5">
              {ANCHOR_OPTIONS.map((pos) => {
                const active = frame.anchor === pos
                return (
                  <button
                    key={pos}
                    type="button"
                    title={pos}
                    onClick={() => updateFrame({ anchor: pos })}
                    className={`flex h-7 w-7 items-center justify-center rounded transition-colors cursor-pointer ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/60 hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        active ? "bg-white" : "bg-zinc-400"
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          {/* Pixelated toggle */}
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <Label className="text-foreground">{t("pixelated")}</Label>
              <p className="text-[11px] text-muted-foreground">
                {t("pixelatedHint")}
              </p>
            </div>
            <Switch
              checked={frame.pixelated}
              onCheckedChange={(v) => updateFrame({ pixelated: v })}
            />
          </div>

          <Separator />

          {/* Pixelation Filter */}
          <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-foreground font-semibold">
                {t("pixelateSection")}
              </Label>
              <Switch
                checked={pixelate.enabled}
                onCheckedChange={(v) => {
                  updatePixelate({ enabled: v })
                  if (v) updateFrame({ pixelated: true })
                }}
              />
            </div>

            {pixelate.enabled && (
              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <Label className="text-[11px]">{t("pixelateMode")}</Label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "factor", label: t("pixelateByFactor") },
                        { id: "resolution", label: t("pixelateByResolution") },
                      ] as { id: PixelateMode; label: string }[]
                    ).map((m) => (
                      <Button
                        key={m.id}
                        size="sm"
                        variant={pixelate.mode === m.id ? "default" : "secondary"}
                        className="h-7 text-[11px]"
                        onClick={() => updatePixelate({ mode: m.id })}
                      >
                        {m.label}
                      </Button>
                    ))}
                  </div>
                </div>

                {pixelate.mode === "factor" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px]">
                        {t("pixelateFactorLabel")}
                      </Label>
                      <span className="font-mono text-xs text-foreground">
                        {pixelate.pixelSize}×
                        {sourceWidth > 0 && (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            ({Math.max(1, Math.round(sourceWidth / pixelate.pixelSize))}×
                            {Math.max(1, Math.round(sourceHeight / pixelate.pixelSize))})
                          </span>
                        )}
                      </span>
                    </div>
                    <Slider
                      min={2}
                      max={32}
                      step={1}
                      value={[pixelate.pixelSize]}
                      onValueChange={([v]) => updatePixelate({ pixelSize: v })}
                    />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-[11px]">
                        {t("pixelateTargetWidth")}
                      </Label>
                      <span className="font-mono text-xs text-foreground">
                        {pixelate.targetWidth}px
                        {sourceWidth > 0 && (
                          <span className="ml-1 text-[10px] text-muted-foreground">
                            (×
                            {Math.max(
                              1,
                              Math.round((pixelate.targetWidth / sourceWidth) * sourceHeight)
                            )}
                            )
                          </span>
                        )}
                      </span>
                    </div>
                    <Slider
                      min={8}
                      max={Math.max(16, Math.min(256, sourceWidth || 256))}
                      step={1}
                      value={[pixelate.targetWidth]}
                      onValueChange={([v]) => updatePixelate({ targetWidth: v })}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-[11px]">
                      {t("pixelateAlphaThreshold")}
                    </Label>
                    <span className="font-mono text-[11px] text-foreground">
                      {pixelate.alphaThreshold}
                    </span>
                  </div>
                  <Slider
                    min={0}
                    max={250}
                    step={2}
                    value={[pixelate.alphaThreshold]}
                    onValueChange={([v]) =>
                      updatePixelate({ alphaThreshold: v })
                    }
                  />
                  <p className="text-[10px] leading-snug text-muted-foreground">
                    {t("pixelateAlphaHint")}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-[11px]">
                    {t("pixelateColorLevels")}
                  </Label>
                  <Select
                    value={String(pixelate.colorLevels)}
                    onValueChange={(v) =>
                      updatePixelate({ colorLevels: Number(v) })
                    }
                  >
                    <SelectTrigger className="h-7 text-[11px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">{t("pixelateColorOff")}</SelectItem>
                      {[4, 6, 8, 12, 16].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {t("pixelateColorStep", { n })}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* 3. GRID TAB */}
        <TabsContent
          value="grid"
          className="mt-0 flex-1 space-y-4 overflow-y-auto p-3.5"
        >
          <div className="space-y-3">
            <Label>{t("gridLayout")}</Label>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("columns")}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={512}
                  value={grid.cols}
                  onChange={(e) =>
                    updateGrid({
                      cols: Math.max(1, parseInt(e.target.value || "1", 10)),
                    })
                  }
                  className="font-mono"
                />
              </div>

              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("rows")}
                </span>
                <Input
                  type="number"
                  min={1}
                  max={512}
                  disabled={grid.autoRows}
                  value={metrics.rows}
                  onChange={(e) =>
                    updateGrid({
                      rows: Math.max(1, parseInt(e.target.value || "1", 10)),
                    })
                  }
                  className="font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                {t("autoCalcRows")}
              </span>
              <Switch
                checked={grid.autoRows}
                onCheckedChange={(v) => updateGrid({ autoRows: v })}
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-muted-foreground">
                {t("quickLayout")}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateGrid({ cols: selectedCount, autoRows: true })
                  }
                >
                  {t("layoutSingleRow")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => updateGrid({ cols: 1, autoRows: true })}
                >
                  {t("layoutSingleCol")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    updateGrid({
                      cols: Math.max(1, Math.ceil(Math.sqrt(selectedCount))),
                      autoRows: true,
                    })
                  }
                >
                  {t("layoutSquare")}
                </Button>
              </div>
            </div>
          </div>

          <Separator />

          {/* Spacing & Padding */}
          <div className="space-y-3">
            <Label>{t("spacing")}</Label>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("gapX")}
                </span>
                <Input
                  type="number"
                  min={0}
                  max={256}
                  value={grid.gapX}
                  onChange={(e) =>
                    updateGrid({
                      gapX: Math.max(0, parseInt(e.target.value || "0", 10)),
                    })
                  }
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] text-muted-foreground">
                  {t("gapY")}
                </span>
                <Input
                  type="number"
                  min={0}
                  max={256}
                  value={grid.gapY}
                  onChange={(e) =>
                    updateGrid({
                      gapY: Math.max(0, parseInt(e.target.value || "0", 10)),
                    })
                  }
                  className="font-mono"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-muted-foreground">
                {t("padding")}
              </span>
              <Input
                type="number"
                min={0}
                max={256}
                value={grid.padding}
                onChange={(e) =>
                  updateGrid({
                    padding: Math.max(0, parseInt(e.target.value || "0", 10)),
                  })
                }
                className="font-mono"
              />
            </div>
          </div>

          <Separator />

          {/* Output Summary */}
          <div className="rounded-lg border border-border bg-background/60 p-3">
            <div className="text-[11px] text-muted-foreground">
              {t("outputSize")}
            </div>
            <div className="mt-1 font-mono text-base font-semibold text-foreground">
              {metrics.totalWidth} × {metrics.totalHeight} px
            </div>
            <div className="mt-1 font-mono text-[11px] text-muted-foreground">
              {metrics.cols} × {metrics.rows} ({frame.width}×{frame.height}px)
            </div>
          </div>
        </TabsContent>

        {/* 4. PRESETS & DESCRIPTION TAB */}
        <TabsContent
          value="presets"
          className="mt-0 flex-1 space-y-4 overflow-y-auto p-3.5"
        >
          {/* Save Current Configuration Form */}
          <div className="space-y-2.5 rounded-lg border border-border bg-background/40 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">
                {t("presetSaveTitle")}
              </span>
              {activePresetId && (
                <Badge variant="default" className="text-[10px]">
                  {t("presetActiveBadge")}
                </Badge>
              )}
            </div>

            <div className="space-y-1">
              <Label>{t("presetNameLabel")}</Label>
              <Input
                placeholder={t("presetNamePlaceholder")}
                value={draftPresetName}
                onChange={(e) => setDraftPresetName(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label>{t("presetDescLabel")}</Label>
              <Textarea
                rows={3}
                placeholder={t("presetDescPlaceholder")}
                value={draftPresetDescription}
                onChange={(e) => setDraftPresetDescription(e.target.value)}
              />
            </div>

            <div className="flex gap-1.5 pt-1">
              <Button
                size="sm"
                className="flex-1"
                onClick={handleSaveNewPreset}
              >
                <Save className="h-3.5 w-3.5" />
                {t("presetSaveNew")}
              </Button>
              {activePresetId && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleUpdateCurrentPreset}
                >
                  {t("presetUpdateCurrent")}
                </Button>
              )}
            </div>
          </div>

          <Separator />

          {/* Saved Presets List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>{t("presetSavedList")}</Label>
              <span className="font-mono text-[11px] text-muted-foreground">
                {presets.length}
              </span>
            </div>

            {presets.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs leading-relaxed text-muted-foreground">
                {t("presetEmpty")}
              </p>
            ) : (
              <div className="space-y-2">
                {presets.map((preset) => {
                  const isActive = preset.id === activePresetId
                  return (
                    <div
                      key={preset.id}
                      className={`rounded-lg border p-2.5 transition-colors ${
                        isActive
                          ? "border-primary/70 bg-primary/10"
                          : "border-border bg-background/50 hover:border-zinc-600"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-medium text-foreground">
                              {preset.name}
                            </span>
                            {isActive && (
                              <Check className="h-3 w-3 shrink-0 text-primary" />
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1 font-mono text-[10px] text-muted-foreground">
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {preset.config.frame.width}×
                              {preset.config.frame.height}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {preset.config.grid.cols}C
                              {preset.config.grid.autoRows
                                ? " Auto"
                                : `×${preset.config.grid.rows}R`}
                            </span>
                            <span className="rounded bg-muted px-1.5 py-0.5">
                              {preset.config.bg.fillType}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            size="sm"
                            variant={isActive ? "secondary" : "default"}
                            className="h-6 px-2 text-[11px]"
                            onClick={() => handleApplyPreset(preset.id)}
                          >
                            {t("presetApply")}
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive"
                            title={t("presetDelete")}
                            onClick={() => deletePreset(preset.id)}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      {preset.description && (
                        <p className="mt-2 whitespace-pre-wrap rounded bg-muted/40 px-2 py-1.5 text-[11px] leading-relaxed text-muted-foreground">
                          {preset.description}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </aside>
  )
}
