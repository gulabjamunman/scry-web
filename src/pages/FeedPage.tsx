import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { formatDistanceToNowStrict, parseISO } from "date-fns"
import { Search, X, Play, Youtube, ArrowRight, Loader2, Zap } from "lucide-react"
import { getFeed, searchStories, type Feed, type FeedStory } from "@/lib/feed"
import { getWatchVideos, fmtViews, type WatchVideo } from "@/lib/watch"
import { FACT_LABEL, factTag, quickFacts, swatch, type QuickFact } from "@/components/feed/bold"
import ShareButton from "@/components/feed/ShareButton"
import CatchUp from "@/components/feed/CatchUp"
import PageTop from "@/components/PageTop"
import { BeforeYouShare, CalledOutTally, Hook, ShotsFired } from "@/components/feed/Edge"

// The home page, built for reading fast: the biggest stories first, each cut
// down to a few checked facts, with unproven claims flagged, a one-minute
// catch-up, share cards, and YouTube coverage mixed into the feed.

const INK = "#0B0B0F"
const PANEL = "#15151C"

const ago = (iso?: string) => {
  if (!iso) return ""
  try {
    return formatDistanceToNowStrict(parseISO(iso))
      .replace(/ seconds?/, "s").replace(/ minutes?/, "m").replace(/ hours?/, "h").replace(/ days?/, "d") + " ago"
  } catch { return "" }
}
const plural = (n: number, w: string) => `${n} ${w}${n !== 1 ? "s" : ""}`

const SKIP = new Set(["the", "of", "and", "news", "&"])
function initials(name: string) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(w => w && !SKIP.has(w.toLowerCase()))
  if (!words.length) return name.slice(0, 2).toUpperCase()
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase()
  return words.slice(0, 3).map(w => w[0]).join("").toUpperCase()
}

function FactLine({ f, dark = true }: { f: QuickFact; dark?: boolean }) {
  const lab = f.status ? FACT_LABEL[f.status] : null
  return (
    <li className="flex gap-2.5">
      <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: lab?.bg ?? (dark ? "#ffffff66" : `${INK}66`) }} />
      <p className="text-[14px] leading-snug">
        {lab && (
          <span className="mr-1.5 inline-block -translate-y-px rounded px-1.5 py-px align-middle text-[10px] font-black uppercase tracking-wider"
            style={{ background: lab.bg, color: lab.fg }}>
            {factTag(f)}
          </span>
        )}
        {f.text}
      </p>
    </li>
  )
}

function Facts({ s, n = 3, dark = true }: { s: FeedStory; n?: number; dark?: boolean }) {
  const { facts, checked } = quickFacts(s, n)
  if (!facts.length) return null
  return (
    <div className="space-y-2">
      <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${dark ? "text-white/40" : "opacity-60"}`}>{checked ? "The facts" : "The gist"}</p>
      <ul className="space-y-2">{facts.map((f, i) => <FactLine key={i} f={f} dark={dark} />)}</ul>
    </div>
  )
}

/** How a few outlets headlined it: the quickest way to see the difference. */
function Headlines({ s, n = 3, dark = true }: { s: FeedStory; n?: number; dark?: boolean }) {
  const hs = (s.headlines || []).slice(0, n)
  if (hs.length < 2) return null
  return (
    <div className="space-y-2">
      <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${dark ? "text-white/40" : "opacity-60"}`}>How outlets are headlining it</p>
      <ul className="space-y-2">
        {hs.map(h => (
          <li key={h.outlet} className="text-[14px] leading-snug">
            <span className="mr-1.5 text-[10px] font-black uppercase tracking-wider text-white/50">{h.outlet}</span>
            <span className="font-semibold">“{h.headline}”</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function OutletStack({ s }: { s: FeedStory }) {
  const pubs = s.publishers || []
  const extra = s.publisher_count - Math.min(pubs.length, 4)
  return (
    <div className="flex items-center" title={pubs.join(", ")}>
      {pubs.slice(0, 4).map((p, i) => (
        <span key={p} className="-ml-1.5 first:ml-0 grid h-8 w-8 place-items-center rounded-full border-2 text-[8.5px] tracking-tight font-black text-white"
          style={{ borderColor: PANEL, background: ["#2A2A35", "#33333F", "#3C3C4A", "#454555"][i], zIndex: 10 - i }}>
          {initials(p)}
        </span>
      ))}
      {extra > 0 && (
        <span className="-ml-1.5 grid h-8 min-w-8 place-items-center rounded-full border-2 bg-white px-1 text-[10px] font-black text-black" style={{ borderColor: PANEL }}>
          +{extra}
        </span>
      )}
    </div>
  )
}

function Thumb({ v, className = "" }: { v: WatchVideo; className?: string }) {
  return (
    <div className={`relative aspect-video overflow-hidden bg-white/10 ${className}`}>
      <img src={`https://i.ytimg.com/vi/${v.video_id}/mqdefault.jpg`} alt="" loading="lazy"
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
      <span className="absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-black shadow-lg">
        <Play className="ml-0.5 h-4 w-4 fill-current" />
      </span>
    </div>
  )
}

/** The biggest story right now, as a full-colour block. */
function LeadStory({ s, videos }: { s: FeedStory; videos: WatchVideo[] }) {
  const sw = swatch(s.dominant_topic)
  const v = videos[0]
  return (
    <article className="relative overflow-hidden rounded-[28px] animate-fade-up" style={{ background: sw.bg, color: sw.fg }}>
      <div className="grid gap-6 p-6 sm:p-9 lg:grid-cols-[1.3fr_1fr] lg:gap-10">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-widest">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse motion-reduce:animate-none" />
              {s.lifecycle === "breaking" ? "Breaking" : "Biggest story"}
            </span>
            <span>{s.dominant_topic}</span>
            <span className="opacity-60">{ago(s.last_seen)}</span>
          </div>
          <Link to={`/cluster/${s.id}`} className="hover:underline decoration-4 underline-offset-4">
            <h2 className="text-4xl font-black leading-[0.98] tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl">{s.title}</h2>
          </Link>
          <Hook s={s} className="max-w-xl text-lg sm:text-xl" />
          <p className="text-sm font-bold opacity-75">{plural(s.publisher_count, "outlet")} · {plural(s.article_count, "report")}{videos.length ? ` · ${plural(videos.length, "video")}` : ""}</p>
          <div className="mt-auto flex flex-wrap gap-2">
            <Link to={`/cluster/${s.id}`} className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-black text-white transition-transform hover:translate-x-0.5">
              See every side <ArrowRight className="h-4 w-4" />
            </Link>
            <ShareButton s={s} className="border-2 border-black/80 px-5 py-2.5 text-sm" />
          </div>
        </div>
        <div className="flex flex-col gap-4 rounded-3xl p-5 text-white sm:p-6" style={{ background: INK }}>
          <Facts s={s} n={3} />
          {!s.facts?.length && <Headlines s={s} n={4} />}
          <ShotsFired s={s} max={3} />
          <BeforeYouShare s={s} />
          {s.next?.what && (
            <p className="rounded-2xl px-4 py-3 text-sm font-semibold" style={{ background: PANEL }}>
              <span className="mr-2 text-[10px] font-black uppercase tracking-widest" style={{ color: sw.bg }}>What's next</span>
              {s.next.what}{s.next.when ? `, ${s.next.when}` : ""}
            </p>
          )}
          {v && (
            <Link to={`/watch/${v.id}`} className="group mt-auto flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-white/5" style={{ background: PANEL }}>
              <Thumb v={v} className="w-28 shrink-0 rounded-xl" />
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#FF3D8B]">Watch</p>
                <p className="line-clamp-2 text-sm font-semibold leading-snug">{v.headline}</p>
                <p className="truncate text-[11px] text-white/50">{v.channel}</p>
              </div>
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

/** A story card: topic, headline, a few checked facts, share. */
function StoryCard({ s, videos, rank, delay = 0 }: { s: FeedStory; videos: WatchVideo[]; rank?: number; delay?: number }) {
  const sw = swatch(s.dominant_topic)
  const v = videos[0]
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl text-white ring-1 ring-white/[0.06] transition-all duration-300 hover:-translate-y-1 hover:ring-white/20 animate-fade-up"
      style={{ background: PANEL, animationDelay: `${delay}ms` }}>
      <Link to={`/cluster/${s.id}`} className="flex flex-col gap-3 p-5 pb-3">
        <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest">
          {rank != null && (
            <span className="grid h-6 min-w-6 place-items-center rounded-md px-1 text-xs" style={{ background: sw.bg, color: sw.fg }}>{rank}</span>
          )}
          {s.dominant_topic && <span style={{ color: sw.bg }}>{s.dominant_topic}</span>}
          {s.lifecycle === "breaking" && <span className="rounded bg-red-500 px-1.5 py-px text-white">Breaking</span>}
          {s.lifecycle === "developing" && <span className="text-white/50">Developing</span>}
          <span className="ml-auto font-bold normal-case tracking-normal text-white/40">{ago(s.last_seen)}</span>
        </div>
        <div className="flex gap-4">
          <h3 className="flex-1 text-[1.35rem] font-black leading-[1.08] tracking-[-0.02em] text-balance group-hover:underline decoration-2 underline-offset-4">{s.title}</h3>
          {v && <Thumb v={v} className="hidden w-28 shrink-0 self-start rounded-xl sm:block" />}
        </div>
      </Link>
      <div className="flex-1 space-y-3 px-5 pb-4 text-white/85">
        <Hook s={s} className="text-[15px] text-white" />
        <Facts s={s} n={3} />
        {!s.facts?.length && <Headlines s={s} n={3} />}
        <ShotsFired s={s} max={1} compact />
        <BeforeYouShare s={s} />
      </div>
      <div className="flex items-center gap-3 border-t border-white/[0.06] px-5 py-3">
        <OutletStack s={s} />
        <span className="hidden text-[11px] font-bold text-white/45 tabular-nums sm:inline">
          {plural(s.article_count, "report")}{videos.length ? ` · ${videos.length}▶` : ""}
        </span>
        <ShareButton s={s} label="" className="ml-auto h-9 w-9 justify-center bg-white/10 hover:bg-white/20" />
        <Link to={`/cluster/${s.id}`} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-black transition-transform hover:translate-x-0.5"
          style={{ background: sw.bg, color: sw.fg }}>
          Every side <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  )
}

/** A compact row for the long tail of stories. */
function StoryRow({ s, videos }: { s: FeedStory; videos: WatchVideo[] }) {
  const sw = swatch(s.dominant_topic)
  return (
    <Link to={`/cluster/${s.id}`} className="group flex items-start gap-3 border-b border-white/[0.06] py-3.5 text-white">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-extrabold leading-snug tracking-tight text-balance group-hover:underline">{s.title}</p>
        <p className="flex flex-wrap gap-x-2 text-[11px] font-bold text-white/45 tabular-nums">
          {s.dominant_topic && <span style={{ color: sw.bg }}>{s.dominant_topic}</span>}
          <span>{plural(s.publisher_count, "outlet")}</span>
          <span>{ago(s.last_seen)}</span>
          {videos.length > 0 && <span>{videos.length}▶</span>}
        </p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-white/30 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
    </Link>
  )
}

function VideoBand({ title, videos }: { title: string; videos: WatchVideo[] }) {
  if (!videos.length) return null
  return (
    <section className="-mx-4 overflow-hidden bg-[#FF3D8B] px-4 py-6 text-white sm:mx-0 sm:rounded-[28px] sm:px-7">
      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-3xl font-black tracking-[-0.03em]"><Youtube className="h-7 w-7" />{title}</h2>
        <Link to="/watch" className="shrink-0 rounded-full bg-black px-4 py-2 text-xs font-black">All videos</Link>
      </div>
      <div className="flex snap-x gap-4 overflow-x-auto pb-1">
        {videos.map(v => (
          <Link key={v.id} to={`/watch/${v.id}`} className="group w-64 shrink-0 snap-start">
            <div className="relative">
              <Thumb v={v} className="rounded-2xl ring-2 ring-black/10" />
              {v.views != null && <span className="absolute bottom-2 right-2 rounded-md bg-black px-1.5 py-0.5 text-[10px] font-black">{fmtViews(v.views)}</span>}
            </div>
            <p className="mt-2 line-clamp-2 text-sm font-extrabold leading-snug">{v.headline}</p>
            <p className="truncate text-[11px] font-bold text-white/75">{v.channel}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

function SectionHead({ title, accent, note }: { title: string; accent: string; note?: string }) {
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 className="text-3xl font-black tracking-[-0.03em] text-white sm:text-4xl">
        {title}<span style={{ color: accent }}>.</span>
      </h2>
      {note && <span className="hidden text-xs font-bold uppercase tracking-widest text-white/40 sm:inline">{note}</span>}
    </div>
  )
}

export default function FeedPage() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const [feed, setFeed] = useState<Feed | null>(null)
  const [videos, setVideos] = useState<WatchVideo[]>([])
  const [topic, setTopic] = useState("All")
  const [moreLimit, setMoreLimit] = useState(40)
  const [loadingMore, setLoadingMore] = useState(false)
  const [results, setResults] = useState<FeedStory[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [catchUp, setCatchUp] = useState(false)
  const timer = useRef<number>()

  useEffect(() => {
    getFeed(40).then(setFeed).catch(() => setFeed({ breaking: [], top: [], more: [] }))
    getWatchVideos(40).then(v => setVideos(v || []))
  }, [])

  // Search as the reader types, and keep the query in the address so it can be shared.
  useEffect(() => {
    window.clearTimeout(timer.current)
    const term = q.trim()
    if (term.length < 2) { setResults(null); setSearching(false); return }
    setSearching(true)
    timer.current = window.setTimeout(() => {
      setParams(term ? { q: term } : {}, { replace: true })
      searchStories(term).then(r => { setResults(r); setSearching(false) })
    }, 300)
    return () => window.clearTimeout(timer.current)
  }, [q, setParams])

  const byStory = useMemo(() => {
    const m: Record<string, WatchVideo[]> = {}
    videos.forEach(v => { if (v.story_id) (m[v.story_id] ??= []).push(v) })
    return m
  }, [videos])

  const all = useMemo(() => feed ? [...feed.breaking, ...feed.top, ...feed.more] : [], [feed])
  const topics = useMemo(() => {
    const counts: Record<string, number> = {}
    all.forEach(s => { if (s.dominant_topic) counts[s.dominant_topic] = (counts[s.dominant_topic] || 0) + 1 })
    return ["All", ...Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t]) => t)]
  }, [all])
  const outletCount = useMemo(() => new Set(all.flatMap(s => s.publishers || [])).size, [all])
  const inTopic = (s: FeedStory) => topic === "All" || s.dominant_topic === topic

  const shownIds = new Set(all.map(s => s.id))
  const looseVideos = videos.filter(v => !v.story_id || !shownIds.has(v.story_id))
  const term = q.trim().toLowerCase()
  const videoHits = term.length >= 2
    ? videos.filter(v => v.headline.toLowerCase().includes(term) || v.channel.toLowerCase().includes(term))
    : []

  // The lead is the first breaking story, or the top story when nothing is breaking.
  // A chosen topic steers the lead too, so the pills above it filter the whole page.
  const lead = feed
    ? (feed.breaking.find(inTopic) ?? feed.top.find(inTopic) ?? (topic === "All" ? undefined : all.find(inTopic)))
    : undefined
  const restBreaking = feed?.breaking.filter(s => s.id !== lead?.id && inTopic(s)) ?? []
  const top = feed?.top.filter(s => s.id !== lead?.id && inTopic(s)) ?? []
  const more = feed?.more.filter(s => s.id !== lead?.id && inTopic(s)) ?? []
  const headline = feed ? [...feed.breaking, ...feed.top] : []
  const catchUpStories = (headline.length ? headline : all).slice(0, 8)

  const loadMore = async () => {
    setLoadingMore(true)
    const next = moreLimit + 40
    const f = await getFeed(next)
    setFeed(f)
    setMoreLimit(next)
    setLoadingMore(false)
  }

  return (
    <div className="min-h-full text-white" style={{ background: INK }}>
      {catchUp && catchUpStories.length > 0 && <CatchUp stories={catchUpStories} onClose={() => setCatchUp(false)} />}

      {/* Ticker */}
      {term.length < 2 && headline.length > 2 && (
        <div className="overflow-hidden border-b border-black bg-[#C6FF3D] py-2 text-black">
          <div className="flex w-max animate-marquee gap-8 whitespace-nowrap text-xs font-black uppercase tracking-wider hover:[animation-play-state:paused] motion-reduce:animate-none">
            {[...headline.slice(0, 8), ...headline.slice(0, 8)].map((s, i) => (
              <Link key={`${s.id}-${i}`} to={`/cluster/${s.id}`} className="inline-flex items-center gap-3 hover:underline">
                <span>{s.lifecycle === "breaking" ? "● " : "✦ "}{s.title}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 lg:px-8 lg:py-10">

        <PageTop to="watch" />

        {/* Masthead */}
        <header className="-mt-4 space-y-6">
          <h1 className="text-[3.25rem] font-black leading-[0.9] tracking-[-0.045em] sm:text-7xl lg:text-8xl">
            The news.<br />
            <span className="text-[#C6FF3D]">No filler.</span>
          </h1>
          <p className="max-w-xl text-base font-medium text-white/70 sm:text-lg">
            What's confirmed, what's just a claim, and how every outlet is telling it.
            {feed && all.length > 0 && <span className="text-white"> {all.length} stories from {outletCount} outlets right now.</span>}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            {catchUpStories.length > 0 && (
              <button onClick={() => setCatchUp(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#C6FF3D] px-6 py-4 text-base font-black text-black transition-transform hover:-translate-y-0.5 active:scale-95">
                <Zap className="h-5 w-5 fill-current" /> Catch up in 60 sec
              </button>
            )}
            <div className="relative flex-1 sm:max-w-xl">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/40" />
              <input
                id="story-search"
                type="search"
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search a story, person, place"
                className="w-full rounded-2xl border-2 border-white/10 bg-white/[0.04] py-4 pl-12 pr-11 text-base font-semibold text-white outline-none transition-colors placeholder:text-white/35 focus:border-[#C6FF3D]"
                aria-label="Search stories"
              />
              {q && (
                <button onClick={() => { setQ(""); setParams({}, { replace: true }) }} aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-white/50 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-wider">
            {Object.values(FACT_LABEL).map(l => (
              <span key={l.label} className="rounded px-1.5 py-0.5" style={{ background: l.bg, color: l.fg }}>{l.label}</span>
            ))}
            <span className="py-0.5 text-white/40">How sure each fact is</span>
          </div>
        </header>

        {/* Search results replace the feed while searching */}
        {term.length >= 2 ? (
          <div className="space-y-6">
            <SectionHead accent="#3DE0FF" title={searching ? "Searching" : `${results?.length ?? 0} results for “${q.trim()}”`} />
            {searching && <Loader2 className="h-6 w-6 animate-spin text-white/50" />}
            {!searching && results?.length === 0 && (
              <p className="text-base font-semibold text-white/60">Nothing yet. Try a name, a place or fewer words.</p>
            )}
            {!searching && !!results?.length && (
              <div className="grid gap-4 md:grid-cols-2">
                {results.map((s, i) => <StoryCard key={s.id} s={s} videos={byStory[s.id] || []} delay={i * 40} />)}
              </div>
            )}
            <VideoBand title="Videos" videos={videoHits} />
          </div>
        ) : !feed ? (
          <div className="space-y-4">
            <div className="h-96 animate-pulse rounded-[28px] bg-white/5" />
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map(i => <div key={i} className="h-64 animate-pulse rounded-3xl bg-white/5" />)}
            </div>
          </div>
        ) : (
          <>
            {/* Topics */}
            {topics.length > 2 && (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                {topics.map(t => {
                  const on = t === topic
                  const sw = t === "All" ? { bg: "#FFFFFF", fg: INK } : swatch(t)
                  return (
                    <button key={t} onClick={() => setTopic(t)} aria-pressed={on}
                      className="shrink-0 rounded-full border-2 px-4 py-2 text-xs font-black uppercase tracking-wider transition-colors"
                      style={on ? { background: sw.bg, color: sw.fg, borderColor: sw.bg } : { borderColor: `${sw.bg}55`, color: sw.bg }}>
                      {t}
                    </button>
                  )
                })}
              </div>
            )}

            {lead && <LeadStory s={lead} videos={byStory[lead.id] || []} />}

            {restBreaking.length > 0 && (
              <section className="space-y-5">
                <SectionHead title="Also breaking" accent="#FF3D3D" />
                <div className="grid gap-4 md:grid-cols-2">
                  {restBreaking.map((s, i) => <StoryCard key={s.id} s={s} videos={byStory[s.id] || []} delay={i * 60} />)}
                </div>
              </section>
            )}

            {top.length > 0 && (
              <section className="space-y-5">
                <SectionHead title="Top stories" accent="#3DE0FF" note="Most widely covered" />
                <div className="grid gap-4 md:grid-cols-2">
                  {top.slice(0, 4).map((s, i) => <StoryCard key={s.id} s={s} rank={i + 1} videos={byStory[s.id] || []} delay={i * 60} />)}
                </div>
              </section>
            )}

            <VideoBand title="On YouTube now" videos={looseVideos.slice(0, 10)} />

            {top.length > 4 && (
              <div className="grid gap-4 md:grid-cols-2">
                {top.slice(4).map((s, i) => <StoryCard key={s.id} s={s} rank={i + 5} videos={byStory[s.id] || []} delay={i * 60} />)}
              </div>
            )}

            <CalledOutTally stories={all} />

            {more.length > 0 && (
              <section className="space-y-4">
                <SectionHead title="Everything else" accent="#FFD23D" note="Last 3 days" />
                <div className="grid gap-x-8 md:grid-cols-2">
                  {more.slice(0, 12).map(s => <StoryRow key={s.id} s={s} videos={byStory[s.id] || []} />)}
                </div>
                {more.length > 12 && <VideoBand title="More videos" videos={looseVideos.slice(10, 20)} />}
                {more.length > 12 && (
                  <div className="grid gap-x-8 md:grid-cols-2">
                    {more.slice(12).map(s => <StoryRow key={s.id} s={s} videos={byStory[s.id] || []} />)}
                  </div>
                )}
                <button onClick={loadMore} disabled={loadingMore}
                  className="mx-auto mt-4 flex items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-black text-black transition-transform active:scale-95 disabled:opacity-60">
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  {loadingMore ? "Loading" : "More stories"}
                </button>
              </section>
            )}
            {!lead && !top.length && !more.length && (
              <p className="text-base font-semibold text-white/60">No stories in the last 3 days{topic !== "All" ? ` on ${topic}` : ""}.</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
