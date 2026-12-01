import { format, parseISO } from "date-fns"
import type { ClusterArticle, ClusterPublisherStat } from "@/lib/api"

// The story's numbers in plain words: how many reports came out each day, and,
// for the reports Scry has scored, how each outlet framed it.

const day = (s: string) => { try { return format(parseISO(s), "EEE d MMM") } catch { return s.slice(0, 10) } }

export function ReportsPerDay({ articles }: { articles: ClusterArticle[] }) {
  const by: Record<string, number> = {}
  articles.forEach(a => { if (a.publication_datetime) { const k = a.publication_datetime.slice(0, 10); by[k] = (by[k] || 0) + 1 } })
  const rows = Object.entries(by).sort((a, b) => a[0].localeCompare(b[0]))
  if (!rows.length) return null
  const max = Math.max(...rows.map(r => r[1]))
  const peak = rows.find(r => r[1] === max)!
  return (
    <div className="space-y-4 rounded-2xl bg-card p-5 ring-1 ring-white/[0.06] sm:p-6">
      <div>
        <p className="text-lg font-black">Reports per day</p>
        <p className="text-sm font-semibold text-muted-foreground">Coverage peaked on {day(peak[0])} with {peak[1]} reports.</p>
      </div>
      <div className="space-y-2">
        {rows.map(([d, n]) => (
          <div key={d} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-3 text-sm">
            <span className="font-bold text-muted-foreground">{day(d + "T00:00:00")}</span>
            <div className="h-6 overflow-hidden rounded-md bg-white/5">
              <div className="h-full rounded-md bg-x-cyan" style={{ width: `${(n / max) * 100}%` }} />
            </div>
            <span className="text-right font-black tabular-nums">{n}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function lean(v: number | null) {
  if (v == null) return { label: "Not scored", cls: "bg-white/10 text-white/60" }
  if (v <= -0.15) return { label: "Framed left", cls: "bg-bias-left text-black" }
  if (v >= 0.15) return { label: "Framed right", cls: "bg-bias-right text-black" }
  return { label: "Neutral framing", cls: "bg-white/80 text-black" }
}
function heat(v: number | null) {
  if (v == null) return "–"
  return v >= 0.6 ? "Heated" : v >= 0.35 ? "Some heat" : "Calm"
}

export function OutletFraming({ stats, total }: { stats: ClusterPublisherStat[]; total: number }) {
  const scored = stats.reduce((n, s) => n + s.article_count, 0)
  return (
    <div className="space-y-4 rounded-2xl bg-card p-5 ring-1 ring-white/[0.06] sm:p-6">
      <div>
        <p className="text-lg font-black">How each outlet framed it</p>
        <p className="text-sm font-semibold text-muted-foreground">
          {scored ? `From the ${scored} of ${total} reports Scry has scored so far.` : "None of these reports have been scored yet. Scores appear after the next analysis run."}
        </p>
      </div>
      {stats.length > 0 && (
        <div className="divide-y divide-white/[0.06]">
          {stats.map(s => {
            const l = lean(s.avg_framing)
            return (
              <div key={s.publisher_name} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
                <span className="min-w-[9rem] flex-1 font-black">{s.publisher_name}</span>
                <span className={`rounded px-2 py-0.5 text-[11px] font-black uppercase tracking-wider ${l.cls}`}>{l.label}</span>
                <span className="w-24 text-xs font-bold text-muted-foreground">{heat(s.avg_intensity)}</span>
                <span className="w-28 text-xs font-bold text-muted-foreground">
                  {s.avg_fact_ratio != null ? `${Math.round(s.avg_fact_ratio * 100)}% checkable facts` : "–"}
                </span>
                <span className="w-16 text-right text-xs font-bold text-muted-foreground tabular-nums">{s.article_count} scored</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
