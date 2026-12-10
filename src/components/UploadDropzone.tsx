import React, { useCallback, useRef, useState } from "react"
import { Bookmark, FileImage, Loader2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n/useI18n"
import { useSpriteStore } from "@/store/useSpriteStore"
import { decodeGifFile } from "@/core/gifDecoder"

export function UploadDropzone() {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  const isDecoding = useSpriteStore((s) => s.isDecoding)
  const decodeError = useSpriteStore((s) => s.decodeError)
  const presets = useSpriteStore((s) => s.presets)
  const setDecoding = useSpriteStore((s) => s.setDecoding)
  const loadGifResult = useSpriteStore((s) => s.loadGifResult)

  const handleFile = useCallback(
    async (file: File) => {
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
    },
    [loadGifResult, setDecoding, t]
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files?.[0]
      if (file) void handleFile(file)
    },
    [handleFile]
  )

  return (
    <div className="flex flex-1 items-center justify-center p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        onClick={() => !isDecoding && inputRef.current?.click()}
        className={`group relative flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition-all duration-200 ${
          isDragging
            ? "border-primary bg-primary/10 scale-[1.01]"
            : "border-border bg-card/60 hover:border-primary/60 hover:bg-card"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".gif,image/gif"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void handleFile(file)
            e.target.value = ""
          }}
        />

        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30 transition-transform group-hover:scale-105">
          {isDecoding ? (
            <Loader2 className="h-8 w-8 animate-spin" />
          ) : (
            <FileImage className="h-8 w-8" />
          )}
        </div>

        <h2 className="text-base font-semibold text-foreground">
          {isDecoding ? t("decoding") : t("uploadTitle")}
        </h2>
        <p className="mt-2 max-w-md text-xs leading-relaxed text-muted-foreground">
          {t("uploadDesc")}
        </p>

        {!isDecoding && (
          <Button
            type="button"
            size="lg"
            className="mt-6 gap-2"
            onClick={(e) => {
              e.stopPropagation()
              inputRef.current?.click()
            }}
          >
            <Upload className="h-4 w-4" />
            {t("uploadButton")}
          </Button>
        )}

        {decodeError && (
          <p className="mt-4 rounded-md border border-destructive/40 bg-destructive/15 px-3 py-1.5 text-xs text-red-300">
            {decodeError}
          </p>
        )}

        {presets.length > 0 && (
          <div className="mt-6 flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] text-muted-foreground">
            <Bookmark className="h-3 w-3 text-primary" />
            <span>{t("savedPresetsHint", { count: presets.length })}</span>
          </div>
        )}
      </div>
    </div>
  )
}
