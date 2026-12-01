import { useMemo, useState } from "react"
import { format, parseISO } from "date-fns"
import { ExternalLink, ChevronDown, Copy, Zap, VolumeX, Play } from "lucide-react"
import type { ClusterArticle } from "@/lib/api"
import type { Lean } from "@/lib/storyBrief"

// How every outlet told the story, from the articles alone (no analysis needed):
// each outlet's headlines in time order, who reported first, wire copy, the same
// wording appearing at several outlets, and who hasn't covered it.

const fmt = (s?: string) => { try { return s ? format(parseISO(s), "d MMM, HH:mm") : "" } catch { return "" } }
const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 7).join(" ")
const isVideo = (a: ClusterArticle) => /youtube\.com|youtu\.be/.test(a.url || "")
const LEAN_TEXT: Record<Lean, string> = { left: "usually leans left", centre: "usually centre", right: "usually leans right" }

export default function OutletLineup({ articles, silent, leans }: {
  articles: ClusterArticle[]; silent: string[]; leans?: Record<string, Lean>
}) {
  const [open, setOpen] = useState<Set<string>>(new Set())
  const [showAll, setShowAll] = useState(false)

  const { groups, echoes, wire, firstTime } = useMemo(() => {
    const sorted = [...articles].filter(a => a.headline).sort((a, b) => (a.publication_datetime || "").localeCompare(b.publication_datetime || ""))
    const by = new Map<string, ClusterArticle[]>()
    for (const a of sorted) { const k = a.publisher_name || "Unknown"; by.set(k, [...(by.get(k) || []), a]) }
    const groups = [...by.entries()].map(([outlet, arts]) => ({ outlet, arts }))
    // The same opening words at 3+ outlets usually means one shared source.
    const same = new Map<string, Set<string>>()
    const sample = new Map<string, string>()
    for (const a of sorted) {
      const k = norm(a.headline)
      if (k.split(" ").length < 5) continue
      same.set(k, (same.get(k) || new Set()).add(a.publisher_name))
      if (!sample.has(k)) sample.set(k, a.headline)
    }
    const echoes = [...same.entries()].filter(([, o]) => o.size >= 3).map(([k, o]) => ({ headline: sample.get(k)!, outlets: [...o] }))
    const wire = sorted.filter(a => a.likely_syndicated || a.wire_source)
    return { groups, echoes, wire, firstTime: sorted[0]?.publication_datetime }
  }, [articles])

  const toggle = (o: string) => setOpen(prev => { const n = new Set(prev); if (n.has(o)) n.delete(o); else n.add(o); return n })
  const shown = showAll ? groups : groups.slice(0, 12)

  return (
    <section id="outlets" className="scroll-mt-20 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-black tracking-[-0.03em] sm:text-4xl">How every outlet told it<span className="text-x-lime">.</span></h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Same story, {groups.length} outlets, {articles.length} headlines. Ordered by who reported it first; each shows their latest headline.
          </p>
        </div>
      </div>

      {(echoes.length > 0 || wire.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {echoes.slice(0, 2).map((e, i) => (
            <div key={i} className="rounded-2xl border-2 border-x-yellow/50 bg-x-yellow/[0.07] p-4">
              <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-x-yellow"><Copy className="h-3.5 w-3.5" /> Same words, {e.outlets.length} outlets</p>
              <p className="font-bold leading-snug">“{e.headline}”</p>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">{e.outlets.join(", ")}</p>
            </div>
          ))}
          {wire.length > 0 && (
            <div className="rounded-2xl border-2 border-x-cyan/40 bg-x-cyan/[0.06] p-4">
              <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-x-cyan">Wire copy</p>
              <p className="font-bold leading-snug">
                {wire.length} of {articles.length} reports look like agency copy
                {(() => { const w = [...new Set(wire.map(a => a.wire_source).filter(Boolean))]; return w.length ? ` (${w.join(", ")})` : "" })()}, not original reporting.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2.5">
        {shown.map(({ outlet, arts }, gi) => {
          const first = arts[0]
          const latest = arts[arts.length - 1]
          const isFirst = first.publication_datetime === firstTime
          const expanded = open.has(outlet)
          return (
            <article key={outlet} className="rounded-2xl bg-card ring-1 ring-white/[0.06]">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-5 sm:p-5">
                <div className="flex shrink-0 items-center gap-2 sm:w-44 sm:flex-col sm:items-start sm:gap-1">
                  <span className="font-black leading-tight">{outlet}</span>
                  <span className="text-[11px] font-bold text-muted-foreground">
                    {arts.length} report{arts.length !== 1 ? "s" : ""}{leans?.[outlet] ? ` · ${LEAN_TEXT[leans[outlet]]}` : ""}
                  </span>
                  <span className="text-[11px] font-semibold text-muted-foreground/70">from {fmt(first.publication_datetime)}</span>
                  {isFirst && gi === 0 && (
                    <span className="inline-flex items-center gap-1 rounded bg-x-lime px-1.5 py-px text-[10px] font-black uppercase tracking-wider text-black"><Zap className="h-3 w-3" /> First</span>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <a href={latest.url || undefined} target="_blank" rel="noopener noreferrer"
                    className="group inline text-lg font-extrabold leading-snug tracking-tight hover:underline sm:text-xl">
                    {isVideo(latest) && <Play className="mr-1 inline h-4 w-4 -translate-y-0.5 fill-current text-x-pink" />}
                    {latest.headline}
                    {latest.url && <ExternalLink className="ml-1.5 inline h-3.5 w-3.5 -translate-y-0.5 opacity-40 group-hover:opacity-100" />}
                  </a>
                  <p className="text-xs font-semibold text-muted-foreground">
                    {fmt(latest.publication_datetime)}{(latest.likely_syndicated || latest.wire_source) ? ` · wire copy${latest.wire_source ? ` (${latest.wire_source})` : ""}` : ""}
                  </p>
                  {arts.length > 1 && (
                    <button onClick={() => toggle(outlet)} aria-expanded={expanded}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-x-lime">
                      {expanded ? "Hide" : `See how their headlines changed (${arts.length})`}
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} />
                    </button>
                  )}
                  {expanded && (
                    <ol className="mt-2 space-y-2 border-l-2 border-white/10 pl-4">
                      {arts.map(a => (
                        <li key={a.id}>
                          <p className="text-[11px] font-bold text-muted-foreground">{fmt(a.publication_datetime)}</p>
                          <a href={a.url || undefined} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold leading-snug hover:underline">{a.headline}</a>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </article>
          )
        })}
      </div>
      {groups.length > 12 && (
        <button onClick={() => setShowAll(!showAll)} className="mx-auto block rounded-full bg-white px-6 py-2.5 text-sm font-black text-black">
          {showAll ? "Show fewer" : `Show all ${groups.length} outlets`}
        </button>
      )}

      {silent.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl bg-card p-4 ring-1 ring-white/[0.06]">
          <VolumeX className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground">Not covering it (that we've seen)</p>
            <p className="font-bold">{silent.join(", ")}</p>
          </div>
        </div>
      )}
    </section>
  )
}
