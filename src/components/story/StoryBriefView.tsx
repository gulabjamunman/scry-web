import { createContext, useContext, useMemo, useRef, useState } from "react"
import { format, parseISO, formatDistanceToNow } from "date-fns"
import { ChevronLeft, ChevronRight, ExternalLink, EyeOff, Eye, Info } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { ClusterArticle, ClusterIdentity } from "@/lib/api"
import type { StoryBrief, Position, FactStatus, Certainty, ArticleType, Lean } from "@/lib/storyBrief"

// Neutrality rules for this page (see scry-pipeline manual/story_brief.py):
// positions use shapes in one colour, never green/red; headline and view order
// shuffles per visit; certainty and claim status are always labelled.

type Sources = Record<string, ClusterArticle>
const SourcesCtx = createContext<Sources>({})

const fmtTime = (s?: string) => {
  if (!s) return ""
  try { return format(parseISO(s), "d MMM, HH:mm") } catch { return "" }
}

const SHORT: Record<string, string> = {
  "Times of India": "TOI", "Hindustan Times": "HT", "India Today": "India Today", "India TV News": "India TV",
  "Indian Express": "IE", "National Herald": "Nat. Herald", "Swarajya Mag": "Swarajya",
}
const short = (p: string) => SHORT[p] ?? p

function shuffle<T>(a: T[]): T[] {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

// ─── Small building blocks ───────────────────────────────────────────────────

function Cite({ id }: { id: string }) {
  const a = useContext(SourcesCtx)[id]
  if (!a) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="ml-1 inline-flex align-[2px] items-center rounded bg-muted px-1.5 py-0.5 font-mono text-[10.5px] leading-none text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
          aria-label={`Source: ${a.publisher_name}`}
        >
          {short(a.publisher_name)}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 text-sm space-y-1.5" align="start">
        <p className="text-xs text-muted-foreground">{a.publisher_name} · {fmtTime(a.publication_datetime)}</p>
        <p className="leading-snug">{a.headline}</p>
        {a.url && (
          <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            Read at {a.publisher_name} <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </PopoverContent>
    </Popover>
  )
}

function Cites({ ids }: { ids: string[] }) {
  // One chip per outlet keeps sentences readable; the first article per outlet is shown.
  const src = useContext(SourcesCtx)
  const seen = new Set<string>()
  const keep = ids.filter(id => {
    const p = src[id]?.publisher_name
    if (!p || seen.has(p)) return false
    seen.add(p)
    return true
  })
  return <>{keep.slice(0, 4).map(id => <Cite key={id} id={id} />)}</>
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded border bg-background px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wide text-muted-foreground">
      {children}
    </span>
  )
}

function Section({ id, title, sub, children }: { id: string; title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-32 space-y-4 pt-10">
      <div>
        <h2 className="text-3xl font-black tracking-[-0.03em]">{title}<span className="text-x-lime">.</span></h2>
        {sub && <p className="mt-1 text-sm font-semibold text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
        on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  )
}

const POS_LABEL: Record<Position, string> = {
  supports: "Supports", conditional: "Supports with conditions", opposes: "Opposes",
  undecided: "Undecided", neutral: "No position",
}

function Glyph({ p }: { p: Position }) {
  const base = "inline-block h-3 w-3 shrink-0 rounded-full border-2 border-primary"
  if (p === "supports") return <span className={`${base} bg-primary`} />
  if (p === "conditional") return <span className={base} style={{ background: "linear-gradient(90deg, hsl(var(--primary)) 50%, transparent 50%)" }} />
  if (p === "undecided") return <span className={`${base} border-dashed`} />
  if (p === "neutral") return <span className={`${base} border-muted-foreground`} />
  return <span className={base} />
}

const FACT_LABEL: Record<FactStatus, string> = {
  widely_reported: "Confirmed", official: "Official", single_source: "One source",
  unconfirmed: "Unverified", allegation: "Claim, not proven",
}
const FACT_STYLE: Record<FactStatus, string> = {
  widely_reported: "bg-x-lime text-black border-transparent font-black",
  official: "bg-x-cyan text-black border-transparent font-black",
  single_source: "bg-x-yellow text-black border-transparent font-black",
  unconfirmed: "bg-x-orange text-black border-transparent font-black",
  allegation: "bg-x-pink text-white border-transparent font-black",
}
const CERTAINTY_LABEL: Record<Certainty, string> = {
  in_document: "In the document", projection: "Projection", argued: "Argument",
}
const TYPE_LABEL: Record<ArticleType, string> = {
  report: "Report", live: "Live", analysis: "Analysis", opinion: "Opinion", explainer: "Explainer", video: "Video",
}

// ─── Sections ────────────────────────────────────────────────────────────────

function Header({ brief, identity, articles, generatedAt }: {
  brief: StoryBrief; identity: ClusterIdentity; articles: ClusterArticle[]; generatedAt: string | null
}) {
  const types = Object.values(brief.articles || {}).map(a => a.type)
  const n = (t: ArticleType) => types.filter(x => x === t).length
  const outlets = [...new Set(articles.map(a => a.publisher_name).filter(Boolean))]
  const lean = (l: Lean) => outlets.filter(o => brief.leans?.[o] === l).length
  const known = lean("left") + lean("centre") + lean("right")
  const pct = (v: number) => `${(v / Math.max(known, 1)) * 100}%`

  return (
    <div className="rounded-2xl bg-card ring-1 ring-white/[0.06] shadow-sm p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {identity.dominant_topic && <span className="rounded-full border bg-background px-2 py-0.5">{identity.dominant_topic}</span>}
        {brief.status === "ongoing" ? (
          <span className="flex items-center gap-1.5 font-medium text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse motion-reduce:animate-none" /> Ongoing
          </span>
        ) : <span>Concluded</span>}
        {identity.first_seen && <span>since {format(parseISO(identity.first_seen), "d MMM")}</span>}
        {generatedAt && <span>· updated {formatDistanceToNow(parseISO(generatedAt), { addSuffix: true })}</span>}
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">{brief.title}</h1>
      <p className="text-base leading-relaxed max-w-prose">{brief.dek}</p>
      {brief.next && (
        <div className="flex items-start gap-2.5 rounded-lg bg-primary px-4 py-2.5 text-sm text-primary-foreground">
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary-foreground animate-pulse motion-reduce:animate-none" />
          <span><b>Next:</b> {brief.next.what}{brief.next.when ? `, ${brief.next.when}` : ""}</span>
        </div>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground tabular-nums">
        <span><b className="text-foreground">{articles.length}</b> reports</span>
        <span><b className="text-foreground">{outlets.length}</b> outlets</span>
        {n("video") > 0 && <span><b className="text-foreground">{n("video")}</b> video{n("video") > 1 ? "s" : ""}</span>}
        {n("explainer") > 0 && <span><b className="text-foreground">{n("explainer")}</b> explainers</span>}
        {n("opinion") + n("analysis") > 0 && <span><b className="text-foreground">{n("opinion") + n("analysis")}</b> opinion and analysis</span>}
      </div>
      {known >= 3 && (
        <div className="space-y-1">
          <div className="flex h-2 overflow-hidden rounded-full bg-muted" role="img"
            aria-label={`Outlets covering this: ${lean("left")} usually lean left, ${lean("centre")} centre, ${lean("right")} usually lean right`}>
            <span style={{ width: pct(lean("left")) }} className="bg-primary/35" />
            <span style={{ width: pct(lean("centre")) }} className="bg-muted-foreground/20" />
            <span style={{ width: pct(lean("right")) }} className="bg-primary/80" />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>Outlets that usually lean left: {lean("left")}</span>
            <span>Centre: {lean("centre")}</span>
            <span>Usually lean right: {lean("right")}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function ShortVersion({ brief }: { brief: StoryBrief }) {
  const ref = useRef<HTMLDivElement>(null)
  const [idx, setIdx] = useState(0)
  const go = (i: number) => {
    const el = ref.current
    if (!el) return
    const k = Math.max(0, Math.min(brief.cards.length - 1, i))
    const card = el.children[k] as HTMLElement
    el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" })
    setIdx(k)
  }
  const onScroll = () => {
    const el = ref.current
    if (!el) return
    let best = 0
    Array.from(el.children).forEach((c, i) => {
      const d = Math.abs((c as HTMLElement).offsetLeft - el.offsetLeft - el.scrollLeft)
      const bd = Math.abs((el.children[best] as HTMLElement).offsetLeft - el.offsetLeft - el.scrollLeft)
      if (d < bd) best = i
    })
    setIdx(best)
  }
  return (
    <Section id="short" title="The story in 2 minutes" sub="Swipe or use the arrows. Tap a source to see the report.">
      <div
        ref={ref}
        onScroll={onScroll}
        tabIndex={0}
        onKeyDown={e => {
          if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1) }
          if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1) }
        }}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 focus-visible:outline-none"
        aria-label="Story cards"
      >
        {brief.cards.map((c, i) => (
          <article key={i} className="snap-start shrink-0 basis-[86%] sm:basis-[62%] min-w-0 rounded-2xl bg-card ring-1 ring-white/[0.06] p-4 sm:p-5 shadow-sm">
            <p className="font-mono text-[11px] text-muted-foreground">{i + 1} of {brief.cards.length}</p>
            <h3 className="mt-1 mb-2 text-lg font-semibold">{c.heading}</h3>
            <div className="space-y-2 text-[15px] leading-relaxed">
              {c.sentences.map((s, j) => <p key={j}>{s.text}<Cites ids={s.citations} /></p>)}
            </div>
          </article>
        ))}
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <button onClick={() => go(idx - 1)} aria-label="Previous card" className="rounded-md border bg-card p-1.5 hover:text-foreground"><ChevronLeft className="h-4 w-4" /></button>
        <button onClick={() => go(idx + 1)} aria-label="Next card" className="rounded-md border bg-card p-1.5 hover:text-foreground"><ChevronRight className="h-4 w-4" /></button>
        <span className="tabular-nums">{idx + 1} / {brief.cards.length}</span>
      </div>
    </Section>
  )
}

function Facts({ brief }: { brief: StoryBrief }) {
  if (!brief.facts?.length) return null
  return (
    <Section id="facts" title="What's established, and what's claimed" sub="Sorted by how well each statement is supported, not by who said it.">
      <div className="space-y-2">
        {brief.facts.map((f, i) => (
          <div key={i} className="flex gap-3 rounded-lg border bg-card p-3.5">
            <span className={`h-fit shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[10.5px] uppercase tracking-wide ${FACT_STYLE[f.status]}`}>
              {FACT_LABEL[f.status]}
            </span>
            <div className="min-w-0 space-y-0.5">
              <p className="text-[15px] leading-snug">{f.text}<Cites ids={f.citations} /></p>
              {f.who_says && <p className="text-xs text-muted-foreground">Claimed by: {f.who_says}</p>}
            </div>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Explainer({ brief }: { brief: StoryBrief }) {
  if (!brief.explainer?.length) return null
  return (
    <Section id="explain" title="Explainer" sub="The background you need.">
      <div className="space-y-2">
        {brief.explainer.map((q, i) => (
          <details key={i} open={i === 0} className="group rounded-lg border bg-card">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
              {q.q}
              <span className="font-mono text-muted-foreground group-open:hidden">+</span>
              <span className="hidden font-mono text-muted-foreground group-open:inline">–</span>
            </summary>
            <p className="px-4 pb-3 text-[15px] leading-relaxed">{q.a}<Cites ids={q.citations} /></p>
          </details>
        ))}
      </div>
      {brief.glossary?.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <span>Terms:</span>
          {brief.glossary.map(g => (
            <Popover key={g.term}>
              <PopoverTrigger asChild>
                <button className="rounded border-b border-dotted border-primary px-0.5 text-foreground">{g.term}</button>
              </PopoverTrigger>
              <PopoverContent className="w-72 text-sm">{g.definition}</PopoverContent>
            </Popover>
          ))}
        </div>
      )}
    </Section>
  )
}

function Timeline({ brief }: { brief: StoryBrief }) {
  const src = useContext(SourcesCtx)
  const [f, setF] = useState<"all" | "event" | "position">("all")
  const [open, setOpen] = useState<Record<number, boolean>>({})
  if (!brief.timeline?.length) return null
  const shown = brief.timeline.map((e, i) => ({ e, i })).filter(({ e }) =>
    f === "all" || e.kind === f || (f === "event" && e.kind === "scheduled"))
  return (
    <Section id="timeline" title="Timeline" sub="Tap an entry to see who reported it.">
      <div className="flex flex-wrap gap-1.5">
        <Pill on={f === "all"} onClick={() => setF("all")}>Everything</Pill>
        <Pill on={f === "event"} onClick={() => setF("event")}>Events</Pill>
        <Pill on={f === "position"} onClick={() => setF("position")}>Position changes</Pill>
      </div>
      <ol className="ml-2 border-l-2 border-border">
        {shown.map(({ e, i }) => {
          const reps = e.citations.map(id => src[id]).filter(Boolean)
          return (
            <li key={i} className="relative pb-4 pl-5">
              <span className={`absolute -left-[7px] top-1.5 h-3 w-3 rounded-full border-2 border-primary ${
                e.kind === "event" ? "bg-primary" : e.kind === "scheduled" ? "border-dashed bg-background" : "bg-background"}`} />
              <p className="font-mono text-xs text-muted-foreground">
                {e.when}{e.kind === "scheduled" ? " · scheduled" : e.kind === "position" ? " · position" : ""}
              </p>
              <p className="text-[15px]">{e.text}</p>
              {reps.length > 0 && (
                <button onClick={() => setOpen(o => ({ ...o, [i]: !o[i] }))} className="text-xs text-primary hover:underline">
                  {open[i] ? "Hide reports" : `${reps.length} report${reps.length > 1 ? "s" : ""}`}
                </button>
              )}
              {open[i] && (
                <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                  {reps.map(a => (
                    <li key={a.id}>
                      <span className="text-foreground">{a.publisher_name}</span> · {fmtTime(a.publication_datetime)} ·{" "}
                      {a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{a.headline}</a> : a.headline}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
    </Section>
  )
}

function Actors({ brief }: { brief: StoryBrief }) {
  const src = useContext(SourcesCtx)
  const [moved, setMoved] = useState(false)
  if (!brief.actors?.length) return null
  const order: Position[] = ["supports", "conditional", "opposes", "undecided", "neutral"]
  const list = brief.actors
    .filter(a => !moved || a.history.length >= 2)
    .sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position) || a.name.localeCompare(b.name))
  const anyMoved = brief.actors.some(a => a.history.length >= 2)
  return (
    <Section id="actors" title="Who stands where" sub="Each side's position in its own words. Grouped by position, alphabetical within a group.">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {order.filter(p => brief.actors.some(a => a.position === p)).map(p => (
          <span key={p} className="inline-flex items-center gap-1.5"><Glyph p={p} />{POS_LABEL[p]}</span>
        ))}
      </div>
      {anyMoved && (
        <div className="flex gap-1.5">
          <Pill on={!moved} onClick={() => setMoved(false)}>All</Pill>
          <Pill on={moved} onClick={() => setMoved(true)}>Changed position</Pill>
        </div>
      )}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {list.map(a => {
          const qa = a.quote?.citation ? src[a.quote.citation] : null
          return (
            <div key={a.name} className="flex min-w-0 flex-col gap-2 rounded-2xl bg-card ring-1 ring-white/[0.06] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{a.role}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs"><Glyph p={a.position} />{a.position_label || POS_LABEL[a.position]}</span>
              </div>
              {a.quote && (
                <blockquote className="border-l-2 pl-3 text-sm">
                  {a.quote.paraphrase ? a.quote.text : <>“{a.quote.text}”</>}
                  <footer className="mt-0.5 text-xs text-muted-foreground">
                    {a.quote.speaker && !a.quote.paraphrase ? `${a.quote.speaker}, ` : ""}
                    {qa ? `via ${qa.publisher_name}, ${fmtTime(qa.publication_datetime).split(",")[0]}` : ""}
                    {a.quote.paraphrase ? " (summary, no direct quote)" : ""}
                    {a.quote.citation && <Cite id={a.quote.citation} />}
                  </footer>
                </blockquote>
              )}
              {a.history.length >= 2 && (
                <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                  <span>Position:</span>
                  {a.history.map((h, i) => (
                    <span key={i} className="inline-flex items-center gap-1">
                      {i > 0 && <span aria-hidden>→</span>}
                      <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5" title={POS_LABEL[h.position]}>
                        <Glyph p={h.position} />{h.when}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </Section>
  )
}

function HowItWasTold({ brief }: { brief: StoryBrief }) {
  const src = useContext(SourcesCtx)
  const [cur, setCur] = useState(0)
  const [blind, setBlind] = useState(false)
  const shuffled = useMemo(() => (brief.told || []).map(e => shuffle(e.reports)), [brief.told])
  if (!brief.told?.length) return null
  const ev = brief.told[Math.min(cur, brief.told.length - 1)]
  const rows = (shuffled[cur] || []).filter(r => src[r.id])
  const tally: Record<string, number> = {}
  ev.reports.forEach(r => { tally[r.angle] = (tally[r.angle] || 0) + 1 })
  const max = Math.max(1, ...Object.values(tally))
  return (
    <Section id="told" title="How it was told" sub="The same moment, as different outlets headlined it. Try reading with outlet names hidden first.">
      <div className="flex flex-wrap gap-1.5">
        {brief.told.map((e, i) => <Pill key={i} on={i === cur} onClick={() => setCur(i)}>{e.event}</Pill>)}
      </div>
      <button onClick={() => setBlind(b => !b)} aria-pressed={blind}
        className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground">
        {blind ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        {blind ? "Show outlet names" : "Hide outlet names"}
      </button>
      <div className="space-y-2">
        {rows.map(r => {
          const a = src[r.id]
          return (
            <div key={r.id} className="grid grid-cols-1 gap-x-3 gap-y-1 rounded-lg border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <p className="font-semibold leading-snug">
                {a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{a.headline}</a> : a.headline}
              </p>
              <span className="order-last sm:order-none sm:row-span-2"><Tag>{r.angle}</Tag></span>
              <p className="text-xs text-muted-foreground">
                <span className={blind ? "select-none blur-[5px]" : ""}>{a.publisher_name}</span> · {fmtTime(a.publication_datetime)}
              </p>
            </div>
          )
        })}
      </div>
      <div className="space-y-1.5 rounded-lg border bg-card p-3">
        <p className="text-xs font-semibold">What headlines emphasised</p>
        {Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_1.5rem] items-center gap-2 text-xs">
            <span className="truncate">{k}</span>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(v / max) * 100}%` }} /></div>
            <span className="text-right font-mono text-muted-foreground">{v}</span>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Order shuffles on each visit. Labels describe what a headline emphasises, not whether it is accurate.</p>
    </Section>
  )
}

function Views({ brief }: { brief: StoryBrief }) {
  const views = useMemo(() => shuffle(brief.views || []), [brief.views])
  if (!views.length) return null
  return (
    <Section id="args" title="The arguments" sub="Each view in the form its own supporters would accept as fair. Kept to similar length. Order shuffles on each visit.">
      <div className={`grid gap-2.5 ${views.length >= 3 ? "md:grid-cols-3" : "sm:grid-cols-2"}`}>
        {views.map((v, i) => (
          <div key={i} className="min-w-0 rounded-2xl bg-card ring-1 ring-white/[0.06] p-4">
            <h3 className="font-semibold">{v.label}</h3>
            <p className="mb-2 text-xs text-muted-foreground">Held by: {v.held_by}</p>
            <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
              {v.points.map((p, j) => <li key={j}>{p.text}<Cites ids={p.citations} /></li>)}
            </ul>
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              {v.points.reduce((n, p) => n + p.text.split(/\s+/).length, 0)} words
            </p>
          </div>
        ))}
      </div>
    </Section>
  )
}

function Implications({ brief }: { brief: StoryBrief }) {
  const src = useContext(SourcesCtx)
  const lenses = [...new Set((brief.implications || []).map(m => m.lens))]
  if (brief.figures?.length) lenses.push("Numbers")
  const [lens, setLens] = useState(lenses[0])
  if (!lenses.length) return null
  const cur = lenses.includes(lens) ? lens : lenses[0]
  return (
    <Section id="means" title="What it could mean" sub="Each item says whether it is in the document itself, a projection, or one side's argument.">
      <div role="tablist" className="flex flex-wrap gap-1 border-b">
        {lenses.map(l => (
          <button key={l} role="tab" aria-selected={l === cur} onClick={() => setLens(l)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${l === cur ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
      {cur === "Numbers" ? (
        <div className="space-y-2">
          {brief.figures.map((f, i) => {
            const b = parseFloat(f.before || ""), a = parseFloat(f.after || "")
            const max = Math.max(b || 0, a || 0, 1)
            const art = src[f.citation]
            return (
              <div key={i} className="rounded-lg border bg-card p-3.5">
                <p className="text-sm font-semibold">{f.label}</p>
                <div className="mt-2 space-y-1 text-xs">
                  {[["Now", f.before, b], ["Proposed", f.after, a]].filter(x => x[1]).map(([lbl, raw, v]) => (
                    <div key={lbl as string} className="grid grid-cols-[4.5rem_minmax(0,1fr)_3rem] items-center gap-2">
                      <span className="text-muted-foreground">{lbl as string}</span>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div className={`h-full rounded-full ${lbl === "Now" ? "bg-primary/40" : "bg-primary"}`} style={{ width: `${((v as number) / max) * 100}%` }} />
                      </div>
                      <span className="text-right font-mono tabular-nums">{raw as string}{f.unit ? ` ${f.unit}` : ""}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">As reported by {art?.publisher_name ?? "the cited report"}<Cite id={f.citation} /></p>
              </div>
            )
          })}
          <p className="text-xs text-muted-foreground">Only numbers that appear in reports are shown. Scry does not calculate its own.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {brief.implications.filter(m => m.lens === cur).map((m, i) => (
            <div key={i} className="space-y-1 rounded-lg border bg-card p-3.5">
              <Tag>{CERTAINTY_LABEL[m.certainty]}</Tag>
              <p className="text-[15px] leading-snug">{m.text}<Cites ids={m.citations} /></p>
              {m.who && <p className="text-xs text-muted-foreground">{m.certainty === "argued" ? "Argued by" : "According to"}: {m.who}</p>}
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

function Unknowns({ brief }: { brief: StoryBrief }) {
  if (!brief.unknowns?.length && !brief.watch?.length) return null
  return (
    <Section id="unknown" title="Not yet known">
      <div className="grid gap-2.5 sm:grid-cols-2">
        {brief.unknowns?.length > 0 && (
          <div className="rounded-2xl bg-card ring-1 ring-white/[0.06] p-4">
            <h3 className="mb-1.5 text-sm font-semibold">Open questions</h3>
            <ul className="list-disc space-y-1 pl-4 text-sm">{brief.unknowns.map((u, i) => <li key={i}>{u}</li>)}</ul>
          </div>
        )}
        {brief.watch?.length > 0 && (
          <div className="rounded-2xl bg-card ring-1 ring-white/[0.06] p-4">
            <h3 className="mb-1.5 text-sm font-semibold">What to watch</h3>
            <ul className="space-y-1 text-sm">
              {brief.watch.map((w, i) => <li key={i}><span className="font-mono text-xs text-muted-foreground">{w.when}</span> · {w.what}</li>)}
            </ul>
          </div>
        )}
      </div>
    </Section>
  )
}

function Coverage({ brief, articles, silent }: { brief: StoryBrief; articles: ClusterArticle[]; silent: string[] }) {
  const parts = brief.coverage_parts || []
  if (parts.length < 2) return null
  const counts: Record<string, Record<string, number>> = {}
  articles.forEach(a => {
    const part = brief.articles?.[a.id]?.part
    if (!part || !a.publisher_name) return
    counts[a.publisher_name] ??= {}
    counts[a.publisher_name][part] = (counts[a.publisher_name][part] || 0) + 1
  })
  const outlets = Object.keys(counts).sort((a, b) =>
    Object.values(counts[b]).reduce((s, v) => s + v, 0) - Object.values(counts[a]).reduce((s, v) => s + v, 0))
  const max = Math.max(1, ...outlets.flatMap(o => Object.values(counts[o])))
  return (
    <Section id="coverage" title="Who covered what" sub="Reports per outlet on each part of the story.">
      <div className="overflow-x-auto rounded-2xl bg-card ring-1 ring-white/[0.06]">
        <table className="w-full min-w-[520px] text-xs tabular-nums">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th className="px-3 py-2 text-left font-medium">Outlet</th>
              {parts.map(p => <th key={p} className="px-2 py-2 text-center font-medium">{p}</th>)}
            </tr>
          </thead>
          <tbody>
            {outlets.map(o => (
              <tr key={o} className="border-b last:border-0">
                <td className="px-3 py-1.5">{o}</td>
                {parts.map(p => {
                  const v = counts[o][p] || 0
                  return (
                    <td key={p} className="px-2 py-1.5 text-center">
                      {v ? (
                        <span className="inline-block min-w-[1.6rem] rounded px-1 py-0.5 font-mono"
                          style={{ background: `hsl(var(--primary) / ${0.1 + (v / max) * 0.55})`, color: v / max > 0.5 ? "hsl(var(--primary-foreground))" : undefined }}>
                          {v}
                        </span>
                      ) : <span className="text-muted-foreground">·</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {silent.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Not covered by: {silent.join(", ")} (among outlets Scry tracks). Scry does not guess why.
        </p>
      )}
    </Section>
  )
}

function AllSources({ brief, articles }: { brief: StoryBrief; articles: ClusterArticle[] }) {
  const [ty, setTy] = useState<ArticleType | "all">("all")
  const [all, setAll] = useState(false)
  const typeOf = (id: string): ArticleType => brief.articles?.[id]?.type ?? "report"
  const present = (["report", "live", "analysis", "opinion", "explainer", "video"] as ArticleType[])
    .filter(t => articles.some(a => typeOf(a.id) === t))
  const list = articles.slice().reverse().filter(a => ty === "all" || typeOf(a.id) === ty)
  const shown = all ? list : list.slice(0, 15)
  return (
    <Section id="sources" title="All sources">
      <div className="flex flex-wrap gap-1.5">
        <Pill on={ty === "all"} onClick={() => setTy("all")}>All {articles.length}</Pill>
        {present.map(t => <Pill key={t} on={ty === t} onClick={() => setTy(t)}>{TYPE_LABEL[t]}</Pill>)}
      </div>
      <div className="divide-y rounded-2xl bg-card ring-1 ring-white/[0.06]">
        {shown.map(a => (
          <div key={a.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 px-3 py-2.5">
            <div className="space-y-1">
              <Tag>{TYPE_LABEL[typeOf(a.id)]}</Tag>
              <p className="font-mono text-[11px] text-muted-foreground">{fmtTime(a.publication_datetime)}</p>
            </div>
            <div className="min-w-0">
              <p className="text-sm leading-snug">
                {a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{a.headline}</a> : a.headline}
              </p>
              <p className="text-xs text-muted-foreground">{a.publisher_name}</p>
            </div>
          </div>
        ))}
      </div>
      {list.length > 15 && (
        <button onClick={() => setAll(v => !v)} className="text-sm text-primary hover:underline">
          {all ? "Show fewer" : `Show all ${list.length}`}
        </button>
      )}
    </Section>
  )
}

function HowMade({ brief, generatedAt }: { brief: StoryBrief; generatedAt: string | null }) {
  return (
    <div className="mt-6 flex gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="space-y-1.5">
        <p className="font-semibold">How this page was made</p>
        <p className="text-muted-foreground">
          Written by AI from {brief.source_count} reports{brief.text_count ? ` (the full text of ${brief.text_count})` : ""}
          {generatedAt ? `, ${format(parseISO(generatedAt), "d MMM, HH:mm")}` : ""}. Before publishing, automatic checks make sure that:
        </p>
        <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
          <li>every sentence cites at least one report;</li>
          <li>every quote matches the article word for word;</li>
          <li>words like "slams" or "betrayal" only appear inside quotes;</li>
          <li>the arguments for each side are of similar length.</li>
        </ul>
      </div>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

const NAV = [
  ["short", "2-minute version"], ["facts", "Established"], ["explain", "Explainer"], ["timeline", "Timeline"],
  ["actors", "Who stands where"], ["told", "How it was told"], ["args", "Arguments"], ["means", "What it could mean"],
  ["unknown", "Not yet known"], ["coverage", "Coverage"], ["sources", "Sources"],
] as const

export default function StoryBriefView({ brief, identity, articles, generatedAt, showHeader = true }: {
  brief: StoryBrief; identity: ClusterIdentity; articles: ClusterArticle[]; generatedAt: string | null; showHeader?: boolean
}) {
  const sources = useMemo(() => Object.fromEntries(articles.map(a => [a.id, a])), [articles])
  const has: Record<string, boolean> = {
    short: brief.cards?.length > 0, facts: brief.facts?.length > 0, explain: brief.explainer?.length > 0,
    timeline: brief.timeline?.length > 0, actors: brief.actors?.length > 0, told: brief.told?.length > 0,
    args: brief.views?.length > 0, means: brief.implications?.length > 0 || brief.figures?.length > 0,
    unknown: brief.unknowns?.length > 0 || brief.watch?.length > 0, coverage: brief.coverage_parts?.length >= 2, sources: true,
  }
  return (
    <SourcesCtx.Provider value={sources}>
      <div className="space-y-2">
        {showHeader && <Header brief={brief} identity={identity} articles={articles} generatedAt={generatedAt} />}
        <nav aria-label="Sections"
          className="sticky top-0 z-10 -mx-4 flex gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-background/90 px-4 py-2.5 backdrop-blur-md [scrollbar-width:none] lg:-mx-6 lg:px-6">
          {NAV.filter(([id]) => has[id]).map(([id, label]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full bg-card px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-muted-foreground hover:bg-primary hover:text-primary-foreground">
              {label}
            </a>
          ))}
        </nav>
        <ShortVersion brief={brief} />
        <Facts brief={brief} />
        <Explainer brief={brief} />
        <Timeline brief={brief} />
        <Actors brief={brief} />
        <HowItWasTold brief={brief} />
        <Views brief={brief} />
        <Implications brief={brief} />
        <Unknowns brief={brief} />
        <Coverage brief={brief} articles={articles} silent={identity.publishers_silent || []} />
        <AllSources brief={brief} articles={articles} />
        <HowMade brief={brief} generatedAt={generatedAt} />
      </div>
    </SourcesCtx.Provider>
  )
}
