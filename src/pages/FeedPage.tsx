import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { formatDistanceToNow, parseISO } from "date-fns"
import { Search, X, PlayCircle, Youtube, ArrowRight, Loader2 } from "lucide-react"
import LifecycleBadge from "@/components/LifecycleBadge"
import { getFeed, searchStories, type Feed, type FeedStory } from "@/lib/feed"
import { getWatchVideos, fmtViews, type WatchVideo } from "@/lib/watch"

// The home page: breaking and major stories up front, everything else
// searchable, and YouTube coverage mixed into the feed rather than hidden
// in its own section.

const ago = (iso?: string) => {
  if (!iso) return ""
  try { return formatDistanceToNow(parseISO(iso), { addSuffix: true }) } catch { return "" }
}

function VideoThumb({ v, size = "md" }: { v: WatchVideo; size?: "sm" | "md" }) {
  return (
    <Link
      to={`/watch/${v.id}`}
      className={`group block shrink-0 overflow-hidden rounded-lg border bg-card hover:bg-muted/30 transition-colors ${size === "sm" ? "w-44" : "w-60"}`}
    >
      <div className="relative aspect-video bg-muted">
        <img src={`https://i.ytimg.com/vi/${v.video_id}/mqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <PlayCircle className="absolute inset-0 m-auto h-8 w-8 text-white/90 drop-shadow opacity-80 group-hover:opacity-100" />
      </div>
      <div className="space-y-0.5 p-2">
        <p className={`font-medium leading-snug line-clamp-2 ${size === "sm" ? "text-xs" : "text-sm"}`}>{v.headline}</p>
        <p className="text-[11px] text-muted-foreground truncate">
          {v.channel}{v.views != null ? ` · ${fmtViews(v.views)}` : ""}
        </p>
      </div>
    </Link>
  )
}

function StoryCard({ s, videos, big = false }: { s: FeedStory; videos: WatchVideo[]; big?: boolean }) {
  return (
    <article className="rounded-xl border bg-card shadow-sm transition-colors hover:border-primary/30">
      <Link to={`/cluster/${s.id}`} className="block space-y-2 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <LifecycleBadge lifecycle={s.lifecycle} />
          {s.dominant_topic && <span className="rounded-full border bg-background px-2 py-0.5">{s.dominant_topic}</span>}
          <span>{ago(s.last_seen)}</span>
        </div>
        <h3 className={`font-bold tracking-tight leading-snug text-balance ${big ? "text-xl sm:text-2xl" : "text-lg"}`}>{s.title}</h3>
        {(s.dek || s.summary) && (
          <p className={`text-sm leading-relaxed text-muted-foreground ${big ? "line-clamp-4" : "line-clamp-3"}`}>{s.dek || s.summary}</p>
        )}
        {s.next?.what && (
          <p className="text-sm"><span className="font-semibold">Next:</span> {s.next.what}{s.next.when ? `, ${s.next.when}` : ""}</p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground tabular-nums">
          <span>{s.publisher_count} outlet{s.publisher_count !== 1 ? "s" : ""}</span>
          <span>{s.article_count} report{s.article_count !== 1 ? "s" : ""}</span>
          {videos.length > 0 && <span className="inline-flex items-center gap-1"><Youtube className="h-3.5 w-3.5" />{videos.length} video{videos.length > 1 ? "s" : ""}</span>}
          <span className="ml-auto inline-flex items-center gap-1 font-medium text-primary">
            See how it's being reported <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </Link>
      {videos.length > 0 && (
        <div className="border-t px-4 py-3 sm:px-5">
          <p className="mb-2 text-xs font-medium text-muted-foreground">On YouTube</p>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {videos.slice(0, 4).map(v => <VideoThumb key={v.id} v={v} size="sm" />)}
          </div>
        </div>
      )}
    </article>
  )
}

function VideoRail({ title, videos }: { title: string; videos: WatchVideo[] }) {
  if (!videos.length) return null
  return (
    <section className="space-y-2.5 rounded-xl border bg-muted/30 p-4">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold"><Youtube className="h-4 w-4 text-primary" />{title}</h2>
        <Link to="/watch" className="text-xs text-primary hover:underline">All videos</Link>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {videos.map(v => <VideoThumb key={v.id} v={v} />)}
      </div>
    </section>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <h2 className="text-[11px] font-mono font-medium uppercase tracking-widest text-muted-foreground">{children}</h2>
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

  const all = feed ? [...feed.breaking, ...feed.top, ...feed.more] : []
  const topics = useMemo(() => {
    const counts: Record<string, number> = {}
    all.forEach(s => { if (s.dominant_topic) counts[s.dominant_topic] = (counts[s.dominant_topic] || 0) + 1 })
    return ["All", ...Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t]) => t)]
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed])
  const inTopic = (s: FeedStory) => topic === "All" || s.dominant_topic === topic

  const shownIds = new Set(all.map(s => s.id))
  const looseVideos = videos.filter(v => !v.story_id || !shownIds.has(v.story_id))
  const term = q.trim().toLowerCase()
  const videoHits = term.length >= 2
    ? videos.filter(v => v.headline.toLowerCase().includes(term) || v.channel.toLowerCase().includes(term))
    : []

  const top = feed?.top.filter(inTopic) ?? []
  const more = feed?.more.filter(inTopic) ?? []

  const loadMore = async () => {
    setLoadingMore(true)
    const next = moreLimit + 40
    const f = await getFeed(next)
    setFeed(f)
    setMoreLimit(next)
    setLoadingMore(false)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 lg:px-6 lg:py-8">

      {/* Search */}
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">What's in the news, and how each outlet is telling it.</p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="story-search"
            type="search"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search any story, person, place or issue"
            className="w-full rounded-xl border bg-card py-3 pl-10 pr-10 text-[15px] shadow-sm outline-none placeholder:text-muted-foreground focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
            aria-label="Search stories"
          />
          {q && (
            <button onClick={() => { setQ(""); setParams({}, { replace: true }) }} aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search results replace the feed while searching */}
      {term.length >= 2 ? (
        <div className="space-y-4">
          <Label>{searching ? "Searching…" : `${results?.length ?? 0} stories for “${q.trim()}”`}</Label>
          {searching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          {!searching && results?.length === 0 && (
            <p className="text-sm text-muted-foreground">No stories match. Try a name, place or a shorter phrase.</p>
          )}
          {!searching && (results || []).map(s => <StoryCard key={s.id} s={s} videos={byStory[s.id] || []} />)}
          <VideoRail title="Matching videos" videos={videoHits} />
        </div>
      ) : !feed ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <div key={i} className="h-36 animate-pulse rounded-xl border bg-muted/40" />)}
        </div>
      ) : (
        <>
          {/* Breaking */}
          {feed.breaking.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse motion-reduce:animate-none" />
                <Label>Breaking</Label>
              </div>
              <div className="space-y-3">
                {feed.breaking.map(s => <StoryCard key={s.id} s={s} videos={byStory[s.id] || []} big />)}
              </div>
            </section>
          )}

          {/* Topics */}
          {topics.length > 2 && (
            <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {topics.map(t => (
                <button key={t} onClick={() => setTopic(t)} aria-pressed={t === topic}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    t === topic ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground"}`}>
                  {t}
                </button>
              ))}
            </div>
          )}

          {/* Top stories, with a video rail after the third */}
          {top.length > 0 && (
            <section className="space-y-3">
              <Label>Top stories</Label>
              {top.map((s, i) => (
                <div key={s.id} className="space-y-3">
                  <StoryCard s={s} videos={byStory[s.id] || []} />
                  {i === 2 && <VideoRail title="On YouTube now" videos={looseVideos.slice(0, 8)} />}
                </div>
              ))}
            </section>
          )}
          {top.length <= 2 && <VideoRail title="On YouTube now" videos={looseVideos.slice(0, 8)} />}

          {/* Everything else */}
          {more.length > 0 && (
            <section className="space-y-3">
              <Label>More stories</Label>
              {more.map((s, i) => (
                <div key={s.id} className="space-y-3">
                  <StoryCard s={s} videos={byStory[s.id] || []} />
                  {i === 5 && <VideoRail title="More from YouTube" videos={looseVideos.slice(8, 16)} />}
                </div>
              ))}
              <button onClick={loadMore} disabled={loadingMore}
                className="w-full rounded-xl border bg-card py-2.5 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-60">
                {loadingMore ? "Loading…" : "Show more stories"}
              </button>
            </section>
          )}
          {!feed.breaking.length && !top.length && !more.length && (
            <p className="text-sm text-muted-foreground">No stories in the last three days{topic !== "All" ? ` on ${topic}` : ""}.</p>
          )}
        </>
      )}
    </div>
  )
}
