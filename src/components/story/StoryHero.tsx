import { format, formatDistanceToNow, parseISO } from "date-fns"
import { ArrowDown } from "lucide-react"
import type { ClusterArticle, ClusterIdentity } from "@/lib/api"
import type { StoryBrief } from "@/lib/storyBrief"
import type { FeedStory } from "@/lib/feed"
import { swatch, quickFacts, FACT_LABEL, factTag } from "@/components/feed/bold"
import ShareButton from "@/components/feed/ShareButton"
import { BeforeYouShare, ShotsFired } from "@/components/feed/Edge"

/** The story as the feed knows it, so share cards and call-outs work the same here. */
export function asFeedStory(identity: ClusterIdentity, articles: ClusterArticle[], brief: StoryBrief | null): FeedStory {
  const outlets = [...new Set(articles.map(a => a.publisher_name).filter(Boolean))]
  return {
    id: identity.id, title: brief?.title || identity.title, summary: identity.summary,
    dominant_topic: identity.dominant_topic, first_seen: identity.first_seen, last_seen: identity.last_seen,
    article_count: articles.length || identity.article_count, publisher_count: outlets.length || identity.publisher_count,
    silent_count: identity.silent_count, publishers: outlets, publishers_silent: identity.publishers_silent || [],
    avg_framing_direction: null, avg_intensity: null, avg_language_intensity: null, avg_fact_ratio: null,
    narrative_arc: null, is_active: identity.is_active,
    dek: brief?.dek ?? null, next: brief?.next ?? null,
    facts: brief?.facts?.map(f => ({ text: f.text, status: f.status, who_says: f.who_says })) ?? [],
    hook: brief?.hook ?? null, shots: brief?.shots_fired ?? [],
    share_qs: brief?.before_you_share?.map(q => ({ q: q.q, a: q.a })) ?? [],
  } as FeedStory
}

const when = (s?: string) => { try { return s ? format(parseISO(s), "d MMM, HH:mm") : "" } catch { return "" } }

/** Plain counts from the articles, for stories without a written breakdown yet. */
function AtAGlance({ articles, silent }: { articles: ClusterArticle[]; silent: string[] }) {
  const sorted = [...articles].sort((a, b) => (a.publication_datetime || "").localeCompare(b.publication_datetime || ""))
  if (!sorted.length) return null
  const counts: Record<string, number> = {}
  sorted.forEach(a => { counts[a.publisher_name] = (counts[a.publisher_name] || 0) + 1 })
  const [most, mostN] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]
  const first = sorted[0], last = sorted[sorted.length - 1]
  const wire = sorted.filter(a => a.likely_syndicated || a.wire_source).length
  const rows: [string, string][] = [
    ["First to report", `${first.publisher_name}, ${when(first.publication_datetime)}`],
    ["Latest", `${last.publisher_name}, ${when(last.publication_datetime)}`],
    ["Most coverage", `${most} (${mostN} reports)`],
  ]
  if (wire) rows.push(["Wire copy", `${wire} of ${sorted.length} reports`])
  if (silent.length) rows.push(["Not covering it", `${silent.length} outlets we track`])
  return (
    <div className="space-y-2.5">
      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">At a glance</p>
      <dl className="space-y-2">
        {rows.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-[#15151C] px-3.5 py-2.5">
            <dt className="text-[10px] font-black uppercase tracking-wider text-white/45">{k}</dt>
            <dd className="text-[15px] font-bold">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export default function StoryHero({ identity, articles, brief, generatedAt }: {
  identity: ClusterIdentity; articles: ClusterArticle[]; brief: StoryBrief | null; generatedAt: string | null
}) {
  const s = asFeedStory(identity, articles, brief)
  const sw = swatch(identity.dominant_topic)
  const { facts, checked } = quickFacts(s, 4)
  const videos = articles.filter(a => /youtube\.com|youtu\.be/.test(a.url || "")).length

  return (
    <header className="overflow-hidden rounded-[28px]" style={{ background: sw.bg, color: sw.fg }}>
      <div className="grid gap-6 p-6 sm:p-9 lg:grid-cols-[1.2fr_1fr] lg:gap-10">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-black uppercase tracking-widest">
            {brief?.status !== "concluded" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black px-3 py-1 text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse motion-reduce:animate-none" /> Ongoing
              </span>
            )}
            {identity.dominant_topic && <span>{identity.dominant_topic}</span>}
            {identity.first_seen && <span className="opacity-60">since {format(parseISO(identity.first_seen), "d MMM")}</span>}
          </div>
          <h1 className={`font-black leading-[0.98] tracking-[-0.035em] text-balance ${s.title.length > 70 ? "text-3xl sm:text-4xl lg:text-5xl" : "text-4xl sm:text-5xl lg:text-6xl"}`}>{s.title}</h1>
          {s.hook && <p className="max-w-xl text-lg font-bold leading-snug sm:text-xl">{s.hook}</p>}
          {(s.dek || s.summary) && <p className="max-w-xl text-[15px] font-medium leading-relaxed opacity-80">{s.dek || s.summary}</p>}
          <p className="text-sm font-black opacity-80 tabular-nums">
            {s.publisher_count} outlets · {s.article_count} reports{videos ? ` · ${videos} videos` : ""}
            {generatedAt && <span className="font-bold opacity-70"> · breakdown updated {formatDistanceToNow(parseISO(generatedAt), { addSuffix: true })}</span>}
          </p>
          <div className="mt-auto flex flex-wrap gap-2">
            <a href="#outlets" className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-3 text-sm font-black text-white">
              How every outlet told it <ArrowDown className="h-4 w-4" />
            </a>
            <ShareButton s={s} className="border-2 border-black/80 px-5 py-2.5 text-sm" />
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-3xl bg-[#0B0B0F] p-5 text-white sm:p-6">
          {facts.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">{checked ? "The facts" : "The gist"}</p>
              <ul className="space-y-2.5">
                {facts.map((f, i) => {
                  const lab = f.status ? FACT_LABEL[f.status] : null
                  return (
                    <li key={i} className="text-[14px] leading-snug">
                      {lab && (
                        <span className="mr-1.5 inline-block -translate-y-px rounded px-1.5 py-px align-middle text-[10px] font-black uppercase tracking-wider"
                          style={{ background: lab.bg, color: lab.fg }}>{factTag(f)}</span>
                      )}
                      {f.text}
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          <ShotsFired s={s} max={3} />
          <BeforeYouShare s={s} />
          {s.next?.what && (
            <p className="rounded-2xl bg-[#15151C] px-4 py-3 text-sm font-semibold">
              <span className="mr-2 text-[10px] font-black uppercase tracking-widest" style={{ color: sw.bg }}>What's next</span>
              {s.next.what}{s.next.when ? `, ${s.next.when}` : ""}
            </p>
          )}
          {!brief && <AtAGlance articles={articles} silent={identity.publishers_silent || []} />}
          {!brief && (
            <p className="mt-auto rounded-2xl bg-[#15151C] px-4 py-3 text-[13px] text-white/60">
              The full breakdown (timeline, who stands where, both sides' arguments) is written in the next analysis run.
              Until then, every outlet's headlines are below.
            </p>
          )}
        </div>
      </div>
    </header>
  )
}
