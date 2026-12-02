// Data for the home feed: breaking and major stories up front, other recent
// stories below, YouTube videos mixed in, and search across all of it.
import { supabase } from "@/lib/supabase"
import { cleanHeadline } from "@/lib/headline"
import { getMajorClusters, type ClusterListItem } from "@/lib/api"

export type FeedFact = {
  text: string
  status: "widely_reported" | "official" | "single_source" | "unconfirmed" | "allegation"
  who_says: string | null
}

export type ShotKind = "opinion_as_fact" | "unsourced" | "clickbait" | "copy_paste" | "missing_context" | "wrong_number" | "contradiction"

/** A sarcastic call-out of bad reporting, checked in Python against the article's own words. */
export type Shot = {
  kind: ShotKind
  line: string
  evidence: string
  targets: string[]
  outlets: string[]
  leans: string[]
}

export type FeedStory = ClusterListItem & {
  dek?: string | null
  next?: { what: string; when: string } | null
  facts?: FeedFact[]
  hook?: string | null
  shots?: Shot[]
  share_qs?: { q: string; a: string }[]
  /** Latest headline from each outlet covering it (newest first). */
  headlines?: { outlet: string; headline: string; at: string }[]
}

/** Adds each story's latest headline per outlet, in one query. */
export async function withHeadlines(stories: FeedStory[]): Promise<FeedStory[]> {
  if (!stories.length) return stories
  const { data, error } = await supabase.from("articles")
    .select("story_cluster_id, publisher_name, headline, publication_datetime")
    .in("story_cluster_id", stories.map(s => s.id))
    .order("publication_datetime", { ascending: false })
    .limit(400)
  if (error || !data) return stories
  const by: Record<string, { outlet: string; headline: string; at: string }[]> = {}
  for (const r of data as { story_cluster_id: string; publisher_name: string; headline: string; publication_datetime: string }[]) {
    const list = (by[r.story_cluster_id] ??= [])
    if (r.headline && !list.some(h => h.outlet === r.publisher_name)) list.push({ outlet: r.publisher_name, headline: cleanHeadline(r.headline), at: r.publication_datetime })
  }
  return stories.map(s => ({ ...s, headlines: by[s.id] || [] }))
}

const COLS = `
  id, title, summary, dominant_topic, first_seen, last_seen,
  article_count, publisher_count, silent_count, publishers, publishers_silent,
  avg_framing_direction, avg_intensity, avg_language_intensity, avg_fact_ratio,
  narrative_arc, is_active
`
const RANK_COLS = `${COLS}, importance_score, importance_tier, lifecycle, importance_signals`

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toStory(r: any): FeedStory {
  return {
    id: r.id,
    title: cleanHeadline(r.title) || "Untitled story",
    summary: r.summary || null,
    dominant_topic: r.dominant_topic || null,
    first_seen: r.first_seen,
    last_seen: r.last_seen,
    article_count: r.article_count || 0,
    publisher_count: r.publisher_count || 0,
    silent_count: r.silent_count || 0,
    publishers: r.publishers || [],
    publishers_silent: r.publishers_silent || [],
    avg_framing_direction: r.avg_framing_direction ?? null,
    avg_intensity: r.avg_intensity ?? null,
    avg_language_intensity: r.avg_language_intensity ?? null,
    avg_fact_ratio: r.avg_fact_ratio ?? null,
    narrative_arc: r.narrative_arc ?? null,
    is_active: r.is_active ?? false,
    importance_score: r.importance_score ?? null,
    importance_tier: r.importance_tier ?? null,
    lifecycle: r.lifecycle ?? null,
    importance_signals: r.importance_signals ?? null,
  }
}

async function selectStories(build: (cols: string) => PromiseLike<{ data: unknown[] | null; error: unknown }>) {
  // The ranking columns may not exist yet; fall back to the basic columns.
  let res = await build(RANK_COLS)
  if (res.error) res = await build(COLS)
  return ((res.data as unknown[]) || []).map(toStory)
}

/** Recent stories (not merged into another), newest activity first. */
export async function getRecentStories(hours: number, limit: number): Promise<FeedStory[]> {
  const since = new Date(Date.now() - hours * 3600 * 1000).toISOString()
  return selectStories(cols =>
    supabase.from("story_clusters").select(cols)
      .is("merged_into", null)
      .gte("last_seen", since)
      .gte("article_count", 2)
      .order("last_seen", { ascending: false })
      .limit(limit))
}

/** Adds the story page's one-line summary and "next" step where a brief exists. */
export async function withBriefs(stories: FeedStory[]): Promise<FeedStory[]> {
  if (!stories.length) return stories
  const { data, error } = await supabase
    .from("story_clusters")
    .select("id, dek:story_brief->>dek, title_b:story_brief->>title, next:story_brief->next, facts:story_brief->facts, hook:story_brief->>hook, shots:story_brief->shots_fired, share_qs:story_brief->before_you_share")
    .in("id", stories.map(s => s.id))
  if (error || !data) return stories
  const by = new Map((data as { id: string; dek: string | null; title_b: string | null; next: FeedStory["next"]; facts: FeedFact[] | null; hook: string | null; shots: Shot[] | null; share_qs: FeedStory["share_qs"] | null }[]).map(r => [r.id, r]))
  return stories.map(s => {
    const b = by.get(s.id)
    return b ? { ...s, title: cleanHeadline(b.title_b) || s.title, dek: b.dek, next: b.next ?? null, facts: Array.isArray(b.facts) ? b.facts : [],
      hook: b.hook || null, shots: Array.isArray(b.shots) ? b.shots : [],
      share_qs: Array.isArray(b.share_qs) ? b.share_qs : [] } : s
  })
}

export type Feed = { breaking: FeedStory[]; top: FeedStory[]; more: FeedStory[] }

export async function getFeed(moreLimit = 40): Promise<Feed> {
  const [major, recent] = await Promise.all([getMajorClusters(), getRecentStories(72, moreLimit + 30)])
  const majors = (major || []).map(s => s as FeedStory)
  let breaking = majors.filter(s => s.lifecycle === "breaking")
  let top = majors.filter(s => s.lifecycle !== "breaking" && s.importance_tier === "major")
  if (!majors.length) {
    // No ranking yet: most-covered stories of the last day stand in.
    const day = Date.now() - 24 * 3600 * 1000
    const busy = recent.filter(s => new Date(s.last_seen).getTime() >= day)
      .sort((a, b) => b.publisher_count - a.publisher_count || b.article_count - a.article_count)
    breaking = busy.slice(0, 4)
    top = busy.slice(4, 12)
  }
  const shown = new Set([...breaking, ...top].map(s => s.id))
  const more = recent.filter(s => !shown.has(s.id)).slice(0, moreLimit)
  const [b, t, m] = await Promise.all([withBriefs(breaking).then(withHeadlines), withBriefs(top).then(withHeadlines), withBriefs(more)])
  return { breaking: b, top: t, more: m }
}

const clean = (q: string) => q.replace(/[,()*%\\:"']/g, " ").trim()

/** Stories whose title or summary matches, or that contain a matching headline. */
export async function searchStories(q: string): Promise<FeedStory[]> {
  const term = clean(q)
  if (term.length < 2) return []
  const like = `*${term}*`
  const [direct, viaArticles] = await Promise.all([
    selectStories(cols =>
      supabase.from("story_clusters").select(cols)
        .is("merged_into", null)
        .or(`title.ilike.${like},summary.ilike.${like}`)
        .order("last_seen", { ascending: false })
        .limit(25)),
    supabase.from("articles").select("story_cluster_id")
      .ilike("headline", `%${term}%`)
      .not("story_cluster_id", "is", null)
      .order("publication_datetime", { ascending: false })
      .limit(80),
  ])
  const ids = [...new Set(((viaArticles.data || []) as { story_cluster_id: string }[])
    .map(r => r.story_cluster_id))].filter(id => !direct.some(s => s.id === id)).slice(0, 25)
  const extra = ids.length
    ? await selectStories(cols => supabase.from("story_clusters").select(cols).in("id", ids).is("merged_into", null))
    : []
  const all = [...direct, ...extra].sort((a, b) => (b.last_seen || "").localeCompare(a.last_seen || ""))
  return withBriefs(all.slice(0, 30))
}
