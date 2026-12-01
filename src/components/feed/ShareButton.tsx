import { useState } from "react"
import { Share2, Loader2 } from "lucide-react"
import { toast } from "sonner"
import type { FeedStory } from "@/lib/feed"
import { shareStory } from "./bold"

/** Makes a share card for the story and opens the share sheet (or downloads it). */
export default function ShareButton({ s, className = "", label = "Share" }: { s: FeedStory; className?: string; label?: string }) {
  const [busy, setBusy] = useState(false)
  const go = async (e: React.MouseEvent) => {
    e.preventDefault(); e.stopPropagation()
    setBusy(true)
    const r = await shareStory(s)
    setBusy(false)
    if (r === "downloaded") toast.success("Share card saved and link copied")
    else if (r === "copied") toast.success("Link copied")
  }
  return (
    <button onClick={go} disabled={busy} aria-label={`Share: ${s.title}`}
      className={`inline-flex items-center gap-1.5 rounded-full font-bold transition-transform active:scale-95 disabled:opacity-70 ${className}`}>
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
      {label}
    </button>
  )
}
