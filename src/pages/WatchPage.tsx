import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { formatDistanceToNow, parseISO } from "date-fns"
import { PlayCircle, Youtube } from "lucide-react"
import PageTop from "@/components/PageTop"
import {
  getWatchVideos, leanVerdict, toneVerdict, titleVerdict, fmtViews,
  TONE_CLASSES, type WatchVideo, type Verdict,
} from "@/lib/watch"

function Chip({ v }: { v: Verdict }) {
  return <span className={`text-[11px] px-1.5 py-0.5 rounded border font-medium whitespace-nowrap ${TONE_CLASSES[v.tone]}`}>{v.label}</span>
}

function VideoCard({ v }: { v: WatchVideo }) {
  const navigate = useNavigate()
  const age = v.published ? formatDistanceToNow(parseISO(v.published), { addSuffix: true }) : ""
  return (
    <button
      onClick={() => navigate(`/watch/${v.id}`)}
      className="text-left rounded-3xl bg-card ring-1 ring-white/[0.06] overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:ring-white/20 group"
    >
      <div className="relative aspect-video bg-muted">
        <img
          src={`https://i.ytimg.com/vi/${v.video_id}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/20 transition-colors">
          <PlayCircle className="h-10 w-10 text-white/90 drop-shadow opacity-80 group-hover:opacity-100" />
        </div>
        {v.isShort && (
          <span className="absolute top-2 left-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/70 text-white">Short</span>
        )}
      </div>
      <div className="p-4 space-y-2.5">
        <p className="text-[15px] font-extrabold leading-snug tracking-tight line-clamp-2">{v.headline}</p>
        <p className="text-[11px] text-muted-foreground">
          {v.channel}{v.views != null ? ` · ${fmtViews(v.views)}` : ""}{age ? ` · ${age}` : ""}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <Chip v={leanVerdict(v.framing)} />
          <Chip v={toneVerdict(v.intensity, v.sensationalism)} />
          <Chip v={titleVerdict(v.title_match)} />
        </div>
      </div>
    </button>
  )
}

export default function WatchPage() {
  const [videos, setVideos]   = useState<WatchVideo[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [channel, setChannel] = useState("All")

  useEffect(() => {
    getWatchVideos().then(setVideos).finally(() => setLoading(false))
  }, [])

  const channels = useMemo(
    () => ["All", ...Array.from(new Set((videos || []).map(v => v.channel))).sort()],
    [videos],
  )
  const shown = (videos || []).filter(v => channel === "All" || v.channel === channel)

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 lg:px-8 lg:py-8 space-y-8">
      <PageTop to="stories" />
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-x-pink"><Youtube className="h-4 w-4" /> Watch</p>
        <h1 className="text-[3rem] font-black leading-[0.9] tracking-[-0.045em] sm:text-7xl">
          YouTube news.<br /><span className="text-x-pink">Checked.</span>
        </h1>
        <p className="max-w-xl text-base font-medium text-muted-foreground sm:text-lg">
          Which way each video leans, how heated it gets, and whether the title matches what's actually said.
        </p>
      </div>

      {channels.length > 2 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {channels.map(c => (
            <button
              key={c}
              onClick={() => setChannel(c)}
              className={`shrink-0 rounded-full border-2 px-4 py-2 text-xs font-black uppercase tracking-wider whitespace-nowrap transition-colors ${
                channel === c
                  ? "border-x-pink bg-x-pink text-white"
                  : "border-white/10 text-muted-foreground hover:text-foreground"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-16 text-sm text-muted-foreground gap-2">
          <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          Loading videos…
        </div>
      )}

      {!loading && shown.length === 0 && (
        <p className="text-sm text-muted-foreground py-16 text-center">
          No analysed videos yet. They appear here once they've been scored.
        </p>
      )}

      {!loading && shown.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(v => <VideoCard key={v.id} v={v} />)}
        </div>
      )}
    </div>
  )
}
