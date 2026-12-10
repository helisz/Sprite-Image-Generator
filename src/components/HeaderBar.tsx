import { useRef, useState } from "react"
import {
  AlertTriangle,
  Download,
  FileJson,
  Globe,
  Layers,
  Upload,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { LOCALE_LABELS } from "@/i18n/translations"
import { useI18n } from "@/i18n/useI18n"
import { useSpriteStore } from "@/store/useSpriteStore"
import { decodeGifFile } from "@/core/gifDecoder"
import {
  calculateSpriteMetrics,
  exportSpriteMetadataJson,
  exportSpriteSheetPng,
} from "@/core/spriteComposer"
import type { GifFrame, Locale } from "@/types/sprite"

interface HeaderBarProps {
  selectedFrames: GifFrame[]
  selectedCanvases: HTMLCanvasElement[]
}

export function HeaderBar({
  selectedFrames,
  selectedCanvases,
}: HeaderBarProps) {
  const { t, locale, setLocale } = useI18n()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isExporting, setIsExporting] = useState(false)

  const fileName = useSpriteStore((s) => s.fileName)
  const frames = useSpriteStore((s) => s.frames)
  const bg = useSpriteStore((s) => s.bg)
  const frame = useSpriteStore((s) => s.frame)
  const grid = useSpriteStore((s) => s.grid)
  const setDecoding = useSpriteStore((s) => s.setDecoding)
  const loadGifResult = useSpriteStore((s) => s.loadGifResult)

  const hasGif = frames.length > 0
  const metrics = calculateSpriteMetrics(selectedFrames.length, frame, grid)
  const isLargeCanvas = metrics.totalWidth > 8192 || metrics.totalHeight > 8192

  const handleReupload = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".gif") && file.type !== "image/gif") {
      setDecoding(false, t("uploadErrorType"))
      return
    }
    setDecoding(true, null)
    try {
      const result = await decodeGifFile(file)
      loadGifResult(
        file.name,
        result.width,
        result.height,
        result.frames,
        result.detectedBgColor
      )
    } catch (err) {
      console.error(err)
      setDecoding(false, t("uploadErrorParse"))
    }
  }

  const handleExportPng = async () => {
    if (selectedCanvases.length === 0) return
    setIsExporting(true)
    try {
      await exportSpriteSheetPng(selectedCanvases, fileName, bg, frame, grid)
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportJson = () => {
    if (selectedFrames.length === 0) return
    exportSpriteMetadataJson(selectedFrames, fileName, bg, frame, grid)
  }

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-4">
      {/* Left: Brand & File Info */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Layers className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-foreground">
              {t("appName")}
            </div>
            <div className="text-[10px] text-muted-foreground hidden sm:block">
              {t("appSubtitle")}
            </div>
          </div>
        </div>

        {hasGif && (
          <>
            <div className="h-5 w-[1px] bg-border" />
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="max-w-[180px] truncate text-xs font-medium text-foreground"
                title={fileName}
              >
                {fileName}
              </span>
              <Badge variant="secondary" className="font-mono">
                {selectedFrames.length}/{frames.length} {t("framesUnit")}
              </Badge>
              <Badge variant="outline" className="font-mono text-muted-foreground">
                {metrics.totalWidth} × {metrics.totalHeight} px
              </Badge>
              {isLargeCanvas && (
                <Badge variant="warning" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  <span className="hidden lg:inline">{t("canvasWarning")}</span>
                </Badge>
              )}
            </div>
          </>
        )}
      </div>

      {/* Right: Actions + Icon-only Language Switcher at far right */}
      <div className="flex items-center gap-2">
        {hasGif && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".gif,image/gif"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleReupload(f)
                e.target.value = ""
              }}
            />
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t("reupload")}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              className="h-8"
              disabled={selectedFrames.length === 0}
              onClick={handleExportJson}
            >
              <FileJson className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t("exportJson")}</span>
            </Button>

            <Button
              size="sm"
              className="h-8"
              disabled={selectedCanvases.length === 0 || isExporting}
              onClick={handleExportPng}
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting ? t("exporting") : t("exportPng")}
            </Button>
          </>
        )}

        {/* Icon-only Language Switcher (far right) */}
        <Select value={locale} onValueChange={(v) => setLocale(v as Locale)}>
          <SelectTrigger
            hideChevron
            title={LOCALE_LABELS[locale]}
            aria-label={LOCALE_LABELS[locale]}
            className="h-8 w-8 justify-center border-transparent bg-transparent px-0 text-muted-foreground shadow-none hover:bg-accent hover:text-foreground"
          >
            <Globe className="h-4 w-4" />
          </SelectTrigger>
          <SelectContent align="end">
            {(Object.keys(LOCALE_LABELS) as Locale[]).map((loc) => (
              <SelectItem key={loc} value={loc}>
                {LOCALE_LABELS[loc]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </header>
  )
}
