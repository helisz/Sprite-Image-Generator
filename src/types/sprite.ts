export type Locale = "zh-CN" | "zh-TW" | "en"

export interface GifFrame {
  index: number
  width: number
  height: number
  delay: number // ms
  imageData: ImageData
  thumbnailUrl: string
  selected: boolean
}

export type BgRemoveMode = "none" | "floodFill" | "colorKey"
export type BgFillType = "transparent" | "white" | "green" | "custom"
export type ShadowMode = "none" | "remove" | "toAlpha"

export interface BackgroundConfig {
  mode: BgRemoveMode
  targetColor: string // hex, e.g. "#ffffff"
  tolerance: number // 0 - 100
  edgeSmooth: number // 0 - 10
  edgeErode: number // 0 - 5 px edge choke/erode
  shadowMode: ShadowMode
  shadowSensitivity: number // 0 - 100
  removeInteriorHoles: boolean // auto-remove enclosed background-colored holes
  interiorHoleMinArea: number // min pixel count for interior hole removal
  fillType: BgFillType
  customFillColor: string // hex
}

export type PixelateMode = "factor" | "resolution"

export interface PixelateConfig {
  enabled: boolean
  mode: PixelateMode
  pixelSize: number // 2 - 32 (used when mode === "factor")
  targetWidth: number // 8 - 256 (used when mode === "resolution")
  alphaThreshold: number // 0 - 254 (0 = keep soft alpha, >0 = crisp binary alpha)
  colorLevels: number // 0 = off, else levels per channel (e.g. 4, 6, 8, 12, 16)
}

export interface SeedPoint {
  x: number
  y: number
}

export interface FrameEditData {
  extraSeeds: SeedPoint[]
  /** 0 = untouched, 1 = force transparent (eraser), 2 = force keep original (restore) */
  manualMask: Uint8Array | null
}

export type SingleFrameTool = "pan" | "eyedropper" | "wand" | "eraser" | "restore"

export type FitMode = "contain" | "cover" | "stretch"
export type AspectPreset = "original" | "1:1" | "4:3" | "16:9" | "custom"
export type AnchorPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "center-left"
  | "center"
  | "center-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right"

export interface FrameConfig {
  width: number
  height: number
  lockAspectRatio: boolean
  aspectPreset: AspectPreset
  fitMode: FitMode
  scale: number // 10 - 300 (%)
  anchor: AnchorPosition
  pixelated: boolean
}

export interface GridConfig {
  cols: number
  rows: number
  autoRows: boolean // true: rows computed from cols; false: manual rows & cols
  gapX: number
  gapY: number
  padding: number
}

export interface SpriteConfigSnapshot {
  bg: BackgroundConfig
  pixelate: PixelateConfig
  frame: FrameConfig
  grid: GridConfig
}

export interface SpritePreset {
  id: string
  name: string
  description: string
  createdAt: number
  updatedAt: number
  config: SpriteConfigSnapshot
}

export type PreviewMode = "sheet" | "single" | "animation"
