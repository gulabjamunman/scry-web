import { useMemo, useState } from "react"
import { ChevronDown, Crosshair, Brain, Eye } from "lucide-react"
import type { FeedStory } from "@/lib/feed"
import { SHOT_LABEL } from "./bold"

// Scry's voice: the hook, the call-outs of bad reporting ("shots fired"),
// the "before you share" self-check, and a tally of who got called out.

export function Hook({ s, className = "" }: { s: FeedStory; className?: string }) {
  if (!s.hook) return null
  return <p className={`font-bold leading-snug ${className}`}>{s.hook}</p>
}

/** Call-outs of bad reporting, each with the receipt: the outlet's own words. */
export function ShotsFired({ s, max = 1, compact = false }: { s: FeedStory; max?: number; compact?: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  const shots = (s.shots || []).slice(0, max)
  if (!shots.length) return null
  return (
    <div className="space-y-2 rounded-2xl border-2 border-[#FF3D3D]/60 bg-[#FF3D3D]/[0.08] p-3.5">
      <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#FF6B6B]">
        <Crosshair className="h-3.5 w-3.5" /> Shots fired
      </p>
      {shots.map((sh, i) => (
        <div key={i} className="space-y-1.5">
          <p className={`font-semibold leading-snug text-white ${compact ? "text-[13px]" : "text-[14px]"}`}>{sh.line}</p>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase tracking-wider">
            <span className="rounded bg-[#FF3D3D] px-1.5 py-px text-white">{SHOT_LABEL[sh.kind] || sh.kind}</span>
            <span className="text-white/50">@ {sh.outlets.join(", ")}</span>
            {sh.evidence && (
              <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}
                className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-px text-white/60 hover:bg-white/10 hover:text-white">
                <Eye className="h-3 w-3" /> Receipts
              </button>
            )}
          </div>
          {open === i && (
            <blockquote className="border-l-2 border-[#FF3D3D] pl-2.5 text-[13px] italic text-white/75">
              “{sh.evidence}”
            </blockquote>
          )}
        </div>
      ))}
    </div>
  )
}

/** Questions to check yourself on before posting about the story. Tap to see each answer. */
export function BeforeYouShare({ s, startOpen = false }: { s: FeedStory; startOpen?: boolean }) {
  const qs = s.share_qs || []
  const [open, setOpen] = useState(startOpen)
  const [shown, setShown] = useState<Set<number>>(new Set())
  if (!qs.length) return null
  const flip = (i: number) => setShown(prev => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n })
  return (
    <div className="rounded-2xl bg-[#9B6BFF]/[0.12] ring-1 ring-[#9B6BFF]/40">
      <button onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full items-center gap-2 px-3.5 py-3 text-left">
        <Brain className="h-4 w-4 shrink-0 text-[#B79BFF]" />
        <span className="flex-1 text-[13px] font-extrabold text-white">
          Before you share: can you answer {qs.length === 1 ? "this" : `these ${qs.length}`}?
        </span>
        <ChevronDown className={`h-4 w-4 text-white/60 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ol className="space-y-2 px-3.5 pb-3.5">
          {qs.map((qa, i) => (
            <li key={i}>
              <button onClick={() => flip(i)} aria-expanded={shown.has(i)}
                className="w-full rounded-xl bg-black/30 p-3 text-left transition-colors hover:bg-black/40">
                <span className="flex gap-2 text-[14px] font-bold leading-snug text-white">
                  <span className="text-[#B79BFF]">{i + 1}.</span>{qa.q}
                </span>
                {shown.has(i)
                  ? <span className="mt-1.5 block pl-5 text-[13px] leading-snug text-white/80">{qa.a}</span>
                  : <span className="mt-1 block pl-5 text-[11px] font-bold uppercase tracking-wider text-white/40">Tap to check</span>}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

/** Which outlets got called out on this page, so anyone can see if the jabs lean one way. */
export function CalledOutTally({ stories }: { stories: FeedStory[] }) {
  const { rows, leans, total } = useMemo(() => {
    const by: Record<string, { n: number; kinds: Record<string, number> }> = {}
    const leanCount: Record<string, number> = {}
    let total = 0
    for (const s of stories) for (const sh of s.shots || []) {
      total++
      for (const o of sh.outlets) {
        const r = (by[o] ??= { n: 0, kinds: {} })
        r.n++
        r.kinds[sh.kind] = (r.kinds[sh.kind] || 0) + 1
      }
      for (const l of sh.leans) leanCount[l] = (leanCount[l] || 0) + 1
    }
    const rows = Object.entries(by).sort((a, b) => b[1].n - a[1].n).slice(0, 10)
    return { rows, leans: leanCount, total }
  }, [stories])
  if (!total) return null
  const max = rows[0]?.[1].n || 1
  return (
    <section className="space-y-4 rounded-[28px] p-5 sm:p-7" style={{ background: "#15151C" }}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.2em] text-[#FF6B6B]"><Crosshair className="h-4 w-4" /> Scoreboard</p>
          <h2 className="text-3xl font-black tracking-[-0.03em] text-white">Who got called out<span className="text-[#FF3D3D]">.</span></h2>
        </div>
        <p className="max-w-xs text-xs font-semibold text-white/50">
          {total} call-out{total !== 1 ? "s" : ""} on this page. Same rules for everyone, every one backed by the outlet's own words.
        </p>
      </div>
      <div className="space-y-2">
        {rows.map(([outlet, r]) => (
          <div key={outlet} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
            <span className="truncate font-bold text-white">{outlet}</span>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/5">
              <div className="h-full rounded-full bg-[#FF3D3D]" style={{ width: `${(r.n / max) * 100}%` }} />
            </div>
            <span className="text-xs font-bold tabular-nums text-white/60" title={Object.entries(r.kinds).map(([k, n]) => `${SHOT_LABEL[k] || k}: ${n}`).join(", ")}>{r.n}</span>
          </div>
        ))}
      </div>
      {Object.keys(leans).length > 0 && (
        <p className="text-xs font-semibold text-white/50">
          By the outlets' usual lean: {["left", "centre", "right"].filter(l => leans[l]).map(l => `${l} ${leans[l]}`).join(" · ")}.
        </p>
      )}
    </section>
  )
}
