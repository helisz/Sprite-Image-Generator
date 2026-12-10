import { useState } from "react"
import { Check, CheckSquare, Film, RotateCcw, Shuffle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useI18n } from "@/i18n/useI18n"
import { useSpriteStore } from "@/store/useSpriteStore"

export function FrameStrip() {
  const { t } = useI18n()
  const [sampleStep, setSampleStep] = useState(2)

  const frames = useSpriteStore((s) => s.frames)
  const frameEdits = useSpriteStore((s) => s.frameEdits)
  const activeFrameIndex = useSpriteStore((s) => s.activeFrameIndex)
  const previewMode = useSpriteStore((s) => s.previewMode)

  const toggleFrame = useSpriteStore((s) => s.toggleFrame)
  const selectAllFrames = useSpriteStore((s) => s.selectAllFrames)
  const invertFrameSelection = useSpriteStore((s) => s.invertFrameSelection)
  const sampleFrames = useSpriteStore((s) => s.sampleFrames)
  const setActiveFrameIndex = useSpriteStore((s) => s.setActiveFrameIndex)
  const setPreviewMode = useSpriteStore((s) => s.setPreviewMode)

  const selectedCount = frames.filter((f) => f.selected).length

  return (
    <div className="flex h-36 shrink-0 flex-col border-t border-border bg-card">
      {/* Toolbar */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-border/70 px-3">
        <div className="flex items-center gap-2">
          <Film className="h-3.5 w-3.5 text-primary" />
          <span className="text-xs font-medium text-foreground">
            {t("frameSequence")}
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
            {t("selectedSummary", {
              selected: selectedCount,
              total: frames.length,
            })}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={selectAllFrames}
          >
            <CheckSquare className="h-3 w-3" />
            {t("selectAll")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-[11px]"
            onClick={invertFrameSelection}
          >
            <Shuffle className="h-3 w-3" />
            {t("invertSelection")}
          </Button>

          <div className="mx-1 h-3.5 w-[1px] bg-border" />

          <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
            <span>{t("sampleEvery")}</span>
            <Input
              type="number"
              min={1}
              max={Math.max(2, frames.length)}
              value={sampleStep}
              onChange={(e) =>
                setSampleStep(Math.max(1, parseInt(e.target.value || "1", 10)))
              }
              className="h-6 w-11 px-1.5 text-center font-mono text-[11px]"
            />
            <span>{t("sampleUnit")}</span>
            <Button
              variant="secondary"
              size="sm"
              className="h-6 px-2 text-[11px]"
              onClick={() => sampleFrames(sampleStep)}
            >
              {t("applySample")}
            </Button>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px]"
            onClick={selectAllFrames}
            title={t("resetSelection")}
          >
            <RotateCcw className="h-3 w-3" />
          </Button>
        </div>
      </div>

      {/* Horizontal Filmstrip */}
      <div className="flex flex-1 items-center gap-2 overflow-x-auto px-3 py-2">
        {frames.map((f) => {
          const isActive =
            previewMode === "single" && activeFrameIndex === f.index
          const hasEdit = Boolean(frameEdits[f.index])
          return (
            <div
              key={f.index}
              onClick={() => setActiveFrameIndex(f.index)}
              onDoubleClick={() => {
                setActiveFrameIndex(f.index)
                setPreviewMode("single")
              }}
              className={`group relative flex h-[86px] w-[76px] shrink-0 cursor-pointer flex-col overflow-hidden rounded-md border transition-all ${
                isActive
                  ? "border-primary ring-1 ring-primary"
                  : f.selected
                  ? "border-border/90 bg-muted/40 hover:border-primary/60"
                  : "border-border/40 bg-background/40 opacity-45 hover:opacity-80"
              }`}
            >
              {/* Manual edit indicator dot */}
              {hasEdit && (
                <span
                  className="absolute top-1.5 left-1.5 z-10 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-zinc-950"
                  title="Edited"
                />
              )}
              {/* Checkbox toggle */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  toggleFrame(f.index)
                }}
                className={`absolute top-1 right-1 z-10 flex h-4 w-4 items-center justify-center rounded border transition-colors cursor-pointer ${
                  f.selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-zinc-500 bg-zinc-900/80 text-transparent hover:border-zinc-300"
                }`}
              >
                <Check className="h-2.5 w-2.5 stroke-[3]" />
              </button>

              {/* Thumbnail */}
              <div className="bg-checkerboard flex flex-1 items-center justify-center overflow-hidden p-1">
                {f.thumbnailUrl && (
                  <img
                    src={f.thumbnailUrl}
                    alt={`Frame ${f.index + 1}`}
                    draggable={false}
                    className="max-h-full max-w-full object-contain"
                  />
                )}
              </div>

              {/* Footer info */}
              <div className="flex h-5 items-center justify-between bg-zinc-950/90 px-1.5 font-mono text-[10px] text-muted-foreground">
                <span>#{String(f.index + 1).padStart(2, "0")}</span>
                <span>{f.delay}ms</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
