import { create } from "zustand"
import type {
  BackgroundConfig,
  FrameConfig,
  FrameEditData,
  GifFrame,
  GridConfig,
  Locale,
  PixelateConfig,
  PreviewMode,
  SeedPoint,
  SingleFrameTool,
  SpritePreset,
} from "@/types/sprite"

const PRESETS_STORAGE_KEY = "sprite-studio-presets-v1"
const LOCALE_STORAGE_KEY = "sprite-studio-locale-v1"
const MAX_UNDO_STEPS = 30

function loadPresetsFromStorage(): SpritePreset[] {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function savePresetsToStorage(presets: SpritePreset[]) {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets))
  } catch {
    // ignore storage quota errors
  }
}

function loadLocaleFromStorage(): Locale {
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY)
    if (raw === "zh-CN" || raw === "zh-TW" || raw === "en") return raw
  } catch {
    // ignore
  }
  return "zh-CN"
}

function cloneFrameEdits(
  edits: Record<number, FrameEditData>
): Record<number, FrameEditData> {
  const copy: Record<number, FrameEditData> = {}
  for (const [k, v] of Object.entries(edits)) {
    copy[Number(k)] = {
      extraSeeds: v.extraSeeds.map((s) => ({ ...s })),
      manualMask: v.manualMask ? new Uint8Array(v.manualMask) : null,
    }
  }
  return copy
}

const DEFAULT_BG: BackgroundConfig = {
  mode: "none",
  targetColor: "#ffffff",
  tolerance: 24,
  edgeSmooth: 1,
  edgeErode: 0,
  shadowMode: "none",
  shadowSensitivity: 35,
  removeInteriorHoles: false,
  interiorHoleMinArea: 12,
  fillType: "transparent",
  customFillColor: "#000000",
}

const DEFAULT_PIXELATE: PixelateConfig = {
  enabled: false,
  mode: "factor",
  pixelSize: 4,
  targetWidth: 64,
  alphaThreshold: 128,
  colorLevels: 0,
}

const DEFAULT_FRAME: FrameConfig = {
  width: 128,
  height: 128,
  lockAspectRatio: true,
  aspectPreset: "original",
  fitMode: "contain",
  scale: 100,
  anchor: "center",
  pixelated: false,
}

const DEFAULT_GRID: GridConfig = {
  cols: 4,
  rows: 1,
  autoRows: true,
  gapX: 0,
  gapY: 0,
  padding: 0,
}

interface SpriteState {
  // Locale
  locale: Locale
  setLocale: (locale: Locale) => void

  // Source GIF data
  fileName: string
  sourceWidth: number
  sourceHeight: number
  frames: GifFrame[]
  isDecoding: boolean
  decodeError: string | null

  // UI view state
  previewMode: PreviewMode
  activeFrameIndex: number
  showGridLines: boolean
  activeTool: SingleFrameTool
  wandApplyAllFrames: boolean
  brushApplyAllFrames: boolean
  brushSize: number
  toastMessage: string | null

  // Per-frame non-destructive edits & undo stack
  frameEdits: Record<number, FrameEditData>
  editHistory: Record<number, FrameEditData>[]

  // Configs
  bg: BackgroundConfig
  pixelate: PixelateConfig
  frame: FrameConfig
  grid: GridConfig

  // Presets & notes
  presets: SpritePreset[]
  activePresetId: string | null
  draftPresetName: string
  draftPresetDescription: string

  // Actions
  setDecoding: (loading: boolean, error?: string | null) => void
  loadGifResult: (
    fileName: string,
    width: number,
    height: number,
    frames: GifFrame[],
    detectedBgColor: string
  ) => void
  clearGif: () => void

  // Frame selection actions
  toggleFrame: (index: number) => void
  selectAllFrames: () => void
  invertFrameSelection: () => void
  sampleFrames: (step: number) => void
  setActiveFrameIndex: (index: number) => void

  // Preview & editing tool actions
  setPreviewMode: (mode: PreviewMode) => void
  setShowGridLines: (show: boolean) => void
  setActiveTool: (tool: SingleFrameTool) => void
  setEyedropperActive: (active: boolean) => void
  setWandApplyAllFrames: (v: boolean) => void
  setBrushApplyAllFrames: (v: boolean) => void
  setBrushSize: (size: number) => void
  showToast: (msg: string) => void

  // Frame edit actions
  pushEditHistory: () => void
  addWandSeed: (frameIndices: number[], seed: SeedPoint) => void
  applyBrushStroke: (
    frameIndices: number[],
    points: SeedPoint[],
    radius: number,
    maskValue: 1 | 2
  ) => void
  undoFrameEdit: () => void
  resetFrameEdit: (frameIndex: number) => void
  resetAllFrameEdits: () => void

  // Config updates
  updateBg: (patch: Partial<BackgroundConfig>) => void
  updatePixelate: (patch: Partial<PixelateConfig>) => void
  updateFrame: (patch: Partial<FrameConfig>) => void
  updateGrid: (patch: Partial<GridConfig>) => void

  // Preset actions
  setDraftPresetName: (name: string) => void
  setDraftPresetDescription: (desc: string) => void
  saveNewPreset: (name: string, description: string) => SpritePreset
  updatePreset: (id: string, name: string, description: string) => void
  deletePreset: (id: string) => void
  applyPreset: (id: string) => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null

export const useSpriteStore = create<SpriteState>((set, get) => ({
  locale: loadLocaleFromStorage(),
  setLocale: (locale) => {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale)
    } catch {
      // ignore
    }
    set({ locale })
  },

  fileName: "",
  sourceWidth: 0,
  sourceHeight: 0,
  frames: [],
  isDecoding: false,
  decodeError: null,

  previewMode: "sheet",
  activeFrameIndex: 0,
  showGridLines: true,
  activeTool: "pan",
  wandApplyAllFrames: false,
  brushApplyAllFrames: false,
  brushSize: 8,
  toastMessage: null,

  frameEdits: {},
  editHistory: [],

  bg: { ...DEFAULT_BG },
  pixelate: { ...DEFAULT_PIXELATE },
  frame: { ...DEFAULT_FRAME },
  grid: { ...DEFAULT_GRID },

  presets: loadPresetsFromStorage(),
  activePresetId: null,
  draftPresetName: "",
  draftPresetDescription: "",

  setDecoding: (isDecoding, decodeError = null) =>
    set({ isDecoding, decodeError }),

  loadGifResult: (fileName, width, height, frames, detectedBgColor) => {
    get().frames.forEach((f) => URL.revokeObjectURL(f.thumbnailUrl))

    const count = Math.max(1, frames.length)
    const defaultCols = Math.min(count, Math.max(1, Math.ceil(Math.sqrt(count))))
    const defaultRows = Math.max(1, Math.ceil(count / defaultCols))

    set({
      fileName,
      sourceWidth: width,
      sourceHeight: height,
      frames,
      isDecoding: false,
      decodeError: null,
      activeFrameIndex: 0,
      previewMode: "sheet",
      activeTool: "pan",
      frameEdits: {},
      editHistory: [],
      bg: {
        ...get().bg,
        targetColor: detectedBgColor,
      },
      frame: {
        ...get().frame,
        width,
        height,
        aspectPreset: "original",
      },
      grid: {
        ...get().grid,
        cols: defaultCols,
        rows: defaultRows,
        autoRows: true,
      },
    })
  },

  clearGif: () => {
    get().frames.forEach((f) => URL.revokeObjectURL(f.thumbnailUrl))
    set({
      fileName: "",
      sourceWidth: 0,
      sourceHeight: 0,
      frames: [],
      decodeError: null,
      activeFrameIndex: 0,
      frameEdits: {},
      editHistory: [],
    })
  },

  toggleFrame: (index) =>
    set((state) => {
      const nextFrames = state.frames.map((f) =>
        f.index === index ? { ...f, selected: !f.selected } : f
      )
      const selectedCount = Math.max(
        1,
        nextFrames.filter((f) => f.selected).length
      )
      const rows = state.grid.autoRows
        ? Math.max(1, Math.ceil(selectedCount / Math.max(1, state.grid.cols)))
        : state.grid.rows
      return {
        frames: nextFrames,
        grid: { ...state.grid, rows },
      }
    }),

  selectAllFrames: () =>
    set((state) => {
      const nextFrames = state.frames.map((f) => ({ ...f, selected: true }))
      const selectedCount = Math.max(1, nextFrames.length)
      const rows = state.grid.autoRows
        ? Math.max(1, Math.ceil(selectedCount / Math.max(1, state.grid.cols)))
        : state.grid.rows
      return {
        frames: nextFrames,
        grid: { ...state.grid, rows },
      }
    }),

  invertFrameSelection: () =>
    set((state) => {
      const nextFrames = state.frames.map((f) => ({
        ...f,
        selected: !f.selected,
      }))
      const selectedCount = Math.max(
        1,
        nextFrames.filter((f) => f.selected).length
      )
      const rows = state.grid.autoRows
        ? Math.max(1, Math.ceil(selectedCount / Math.max(1, state.grid.cols)))
        : state.grid.rows
      return {
        frames: nextFrames,
        grid: { ...state.grid, rows },
      }
    }),

  sampleFrames: (step) =>
    set((state) => {
      const safeStep = Math.max(1, Math.floor(step))
      const nextFrames = state.frames.map((f, i) => ({
        ...f,
        selected: i % safeStep === 0,
      }))
      const selectedCount = Math.max(
        1,
        nextFrames.filter((f) => f.selected).length
      )
      const rows = state.grid.autoRows
        ? Math.max(1, Math.ceil(selectedCount / Math.max(1, state.grid.cols)))
        : state.grid.rows
      return {
        frames: nextFrames,
        grid: { ...state.grid, rows },
      }
    }),

  setActiveFrameIndex: (activeFrameIndex) => set({ activeFrameIndex }),

  setPreviewMode: (previewMode) => set({ previewMode }),
  setShowGridLines: (showGridLines) => set({ showGridLines }),
  setActiveTool: (activeTool) =>
    set((state) => ({
      activeTool,
      previewMode: activeTool !== "pan" ? "single" : state.previewMode,
    })),
  setEyedropperActive: (active) =>
    set((state) => ({
      activeTool: active ? "eyedropper" : "pan",
      previewMode: active ? "single" : state.previewMode,
    })),
  setWandApplyAllFrames: (wandApplyAllFrames) => set({ wandApplyAllFrames }),
  setBrushApplyAllFrames: (brushApplyAllFrames) => set({ brushApplyAllFrames }),
  setBrushSize: (brushSize) => set({ brushSize }),

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toastMessage: msg })
    toastTimer = setTimeout(() => {
      set({ toastMessage: null })
    }, 2400)
  },

  pushEditHistory: () =>
    set((state) => ({
      editHistory: [
        ...state.editHistory.slice(-(MAX_UNDO_STEPS - 1)),
        cloneFrameEdits(state.frameEdits),
      ],
    })),

  addWandSeed: (frameIndices, seed) =>
    set((state) => {
      const history = [
        ...state.editHistory.slice(-(MAX_UNDO_STEPS - 1)),
        cloneFrameEdits(state.frameEdits),
      ]
      const nextEdits = { ...state.frameEdits }

      for (const idx of frameIndices) {
        const existing = nextEdits[idx]
        const prevSeeds = existing ? existing.extraSeeds : []
        const alreadyHas = prevSeeds.some(
          (s) => s.x === seed.x && s.y === seed.y
        )
        if (!alreadyHas) {
          nextEdits[idx] = {
            extraSeeds: [...prevSeeds, seed],
            manualMask: existing?.manualMask ?? null,
          }
        }
      }

      return {
        frameEdits: nextEdits,
        editHistory: history,
      }
    }),

  applyBrushStroke: (frameIndices, points, radius, maskValue) =>
    set((state) => {
      const w = state.sourceWidth
      const h = state.sourceHeight
      if (w <= 0 || h <= 0 || points.length === 0 || frameIndices.length === 0) {
        return state
      }

      const r = Math.max(0.5, radius)
      const rSq = r * r
      const rCeil = Math.ceil(r)

      // Compute painted pixel offsets once
      const paintedOffsets: number[] = []
      const seen = new Uint8Array(w * h)
      for (const pt of points) {
        const minX = Math.max(0, Math.floor(pt.x - rCeil))
        const maxX = Math.min(w - 1, Math.ceil(pt.x + rCeil))
        const minY = Math.max(0, Math.floor(pt.y - rCeil))
        const maxY = Math.min(h - 1, Math.ceil(pt.y + rCeil))

        for (let y = minY; y <= maxY; y++) {
          const dy = y - pt.y
          for (let x = minX; x <= maxX; x++) {
            const dx = x - pt.x
            if (dx * dx + dy * dy <= rSq) {
              const idx = y * w + x
              if (!seen[idx]) {
                seen[idx] = 1
                paintedOffsets.push(idx)
              }
            }
          }
        }
      }

      if (paintedOffsets.length === 0) return state

      const nextEdits = { ...state.frameEdits }
      for (const frameIndex of frameIndices) {
        const existing = nextEdits[frameIndex]
        const mask = existing?.manualMask
          ? new Uint8Array(existing.manualMask)
          : new Uint8Array(w * h)

        for (let i = 0; i < paintedOffsets.length; i++) {
          mask[paintedOffsets[i]] = maskValue
        }

        nextEdits[frameIndex] = {
          extraSeeds: existing?.extraSeeds ?? [],
          manualMask: mask,
        }
      }

      return { frameEdits: nextEdits }
    }),

  undoFrameEdit: () =>
    set((state) => {
      if (state.editHistory.length === 0) return state
      const prev = state.editHistory[state.editHistory.length - 1]
      return {
        frameEdits: prev,
        editHistory: state.editHistory.slice(0, -1),
      }
    }),

  resetFrameEdit: (frameIndex) =>
    set((state) => {
      if (!state.frameEdits[frameIndex]) return state
      const history = [
        ...state.editHistory.slice(-(MAX_UNDO_STEPS - 1)),
        cloneFrameEdits(state.frameEdits),
      ]
      const nextEdits = { ...state.frameEdits }
      delete nextEdits[frameIndex]
      return { frameEdits: nextEdits, editHistory: history }
    }),

  resetAllFrameEdits: () =>
    set((state) => {
      if (Object.keys(state.frameEdits).length === 0) return state
      const history = [
        ...state.editHistory.slice(-(MAX_UNDO_STEPS - 1)),
        cloneFrameEdits(state.frameEdits),
      ]
      return { frameEdits: {}, editHistory: history }
    }),

  updateBg: (patch) =>
    set((state) => ({
      bg: { ...state.bg, ...patch },
    })),

  updatePixelate: (patch) =>
    set((state) => ({
      pixelate: { ...state.pixelate, ...patch },
    })),

  updateFrame: (patch) =>
    set((state) => ({
      frame: { ...state.frame, ...patch },
    })),

  updateGrid: (patch) =>
    set((state) => {
      const next = { ...state.grid, ...patch }
      const selectedCount = Math.max(
        1,
        state.frames.filter((f) => f.selected).length
      )
      if (next.autoRows) {
        next.rows = Math.max(1, Math.ceil(selectedCount / Math.max(1, next.cols)))
      }
      return { grid: next }
    }),

  setDraftPresetName: (draftPresetName) => set({ draftPresetName }),
  setDraftPresetDescription: (draftPresetDescription) =>
    set({ draftPresetDescription }),

  saveNewPreset: (name, description) => {
    const state = get()
    const now = Date.now()
    const newPreset: SpritePreset = {
      id: `preset_${now}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim() || `Preset ${state.presets.length + 1}`,
      description: description.trim(),
      createdAt: now,
      updatedAt: now,
      config: {
        bg: { ...state.bg },
        pixelate: { ...state.pixelate },
        frame: { ...state.frame },
        grid: { ...state.grid },
      },
    }
    const nextPresets = [newPreset, ...state.presets]
    savePresetsToStorage(nextPresets)
    set({
      presets: nextPresets,
      activePresetId: newPreset.id,
      draftPresetName: newPreset.name,
      draftPresetDescription: newPreset.description,
    })
    return newPreset
  },

  updatePreset: (id, name, description) => {
    const state = get()
    const now = Date.now()
    const nextPresets = state.presets.map((p) =>
      p.id === id
        ? {
            ...p,
            name: name.trim() || p.name,
            description: description.trim(),
            updatedAt: now,
            config: {
              bg: { ...state.bg },
              pixelate: { ...state.pixelate },
              frame: { ...state.frame },
              grid: { ...state.grid },
            },
          }
        : p
    )
    savePresetsToStorage(nextPresets)
    set({ presets: nextPresets })
  },

  deletePreset: (id) => {
    const state = get()
    const nextPresets = state.presets.filter((p) => p.id !== id)
    savePresetsToStorage(nextPresets)
    set({
      presets: nextPresets,
      activePresetId: state.activePresetId === id ? null : state.activePresetId,
    })
  },

  applyPreset: (id) => {
    const state = get()
    const preset = state.presets.find((p) => p.id === id)
    if (!preset) return

    const selectedCount = Math.max(
      1,
      state.frames.filter((f) => f.selected).length
    )
    const nextGrid = { ...preset.config.grid }
    if (nextGrid.autoRows && state.frames.length > 0) {
      nextGrid.rows = Math.max(
        1,
        Math.ceil(selectedCount / Math.max(1, nextGrid.cols))
      )
    }

    set({
      bg: { ...DEFAULT_BG, ...preset.config.bg },
      pixelate: { ...DEFAULT_PIXELATE, ...(preset.config.pixelate ?? {}) },
      frame: { ...DEFAULT_FRAME, ...preset.config.frame },
      grid: nextGrid,
      activePresetId: preset.id,
      draftPresetName: preset.name,
      draftPresetDescription: preset.description,
    })
  },
}))
