import { Link } from "react-router-dom"
import { ArrowLeft, Youtube, Layers } from "lucide-react"

/** In-page navigation: the wordmark, an optional way back, and a jump to the other section. */
export default function PageTop({ back, to }: { back?: { href: string; label: string }; to?: "watch" | "stories" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-4">
        <Link to="/" className="flex items-center gap-1.5 text-xl font-black tracking-[-0.04em] text-white" aria-label="Scry home">
          SCRY<span className="h-2 w-2 rounded-full bg-primary" />
        </Link>
        {back && (
          <Link to={back.href} className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />{back.label}
          </Link>
        )}
      </div>
      {to === "watch" && (
        <Link to="/watch" className="inline-flex items-center gap-1.5 rounded-full bg-x-pink px-4 py-2 text-xs font-black uppercase tracking-wider text-white">
          <Youtube className="h-4 w-4" /> Watch
        </Link>
      )}
      {to === "stories" && (
        <Link to="/" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-black uppercase tracking-wider text-primary-foreground">
          <Layers className="h-4 w-4" /> Stories
        </Link>
      )}
    </div>
  )
}
