import { TooltipProvider } from "@/components/ui/tooltip"
import { HeaderBar } from "@/components/HeaderBar"
import { UploadDropzone } from "@/components/UploadDropzone"
import { PreviewStage } from "@/components/PreviewStage"
import { FrameStrip } from "@/components/FrameStrip"
import { InspectorPanel } from "@/components/InspectorPanel"
import { useProcessedFrames } from "@/hooks/useProcessedFrames"
import { useSpriteStore } from "@/store/useSpriteStore"

export function App() {
  const frames = useSpriteStore((s) => s.frames)
  const toastMessage = useSpriteStore((s) => s.toastMessage)
  const { allProcessed, selectedFrames, selectedCanvases } =
    useProcessedFrames()

  const hasGif = frames.length > 0

  return (
    <TooltipProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground">
        <HeaderBar
          selectedFrames={selectedFrames}
          selectedCanvases={selectedCanvases}
        />

        {!hasGif ? (
          <UploadDropzone />
        ) : (
          <main className="flex flex-1 overflow-hidden">
            {/* Left/Center: Preview Stage + Bottom Frame Strip */}
            <div className="flex flex-1 flex-col overflow-hidden">
              <PreviewStage
                allProcessed={allProcessed}
                selectedCanvases={selectedCanvases}
              />
              <FrameStrip />
            </div>

            {/* Right: Inspector Sidebar */}
            <InspectorPanel />
          </main>
        )}

        {/* Lightweight Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-primary/40 bg-card/95 px-4 py-2 text-xs font-medium text-foreground shadow-xl backdrop-blur">
            {toastMessage}
          </div>
        )}
      </div>
    </TooltipProvider>
  )
}

export default App
