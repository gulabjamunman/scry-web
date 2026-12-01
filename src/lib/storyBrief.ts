import { supabase } from "@/lib/supabase"

// The story page for one pooled story. Written during the manual /analyse-new
// run (scry-pipeline manual/story_brief.py) and checked by plain Python rules
// before it is saved, so every sentence here carries article citations.

export type Cited = { text: string; citations: string[] }
export type FactStatus = "widely_reported" | "official" | "single_source" | "unconfirmed" | "allegation"
export type Position = "supports" | "conditional" | "opposes" | "undecided" | "neutral"
export type Certainty = "in_document" | "projection" | "argued"
export type ArticleType = "report" | "live" | "analysis" | "opinion" | "explainer" | "video"
export type Lean = "left" | "centre" | "right"

export type StoryBrief = {
  title: string
  dek: string
  status: "ongoing" | "concluded"
  next: { what: string; when: string } | null
  cards: { heading: string; sentences: Cited[] }[]
  facts: { text: string; status: FactStatus; who_says: string | null; citations: string[] }[]
  explainer: { q: string; a: string; citations: string[] }[]
  glossary: { term: string; definition: string }[]
  timeline: { when: string; kind: "event" | "position" | "scheduled"; text: string; citations: string[] }[]
  actors: {
    name: string
    role: string
    position: Position
    position_label: string | null
    quote: { text: string; speaker: string; citation: string | null; paraphrase: boolean } | null
    history: { when: string; position: Position; citation: string | null }[]
  }[]
  told: { event: string; reports: { id: string; angle: string }[] }[]
  views: { label: string; held_by: string; points: Cited[] }[]
  implications: { lens: string; text: string; certainty: Certainty; who: string | null; citations: string[] }[]
  figures: { label: string; before: string | null; after: string | null; unit: string; citation: string }[]
  unknowns: string[]
  watch: { what: string; when: string }[]
  coverage_parts: string[]
  articles: Record<string, { type: ArticleType; part: string | null }>
  leans: Record<string, Lean>
  hook?: string | null
  shots_fired?: import("@/lib/feed").Shot[]
  before_you_share?: { q: string; a: string; citations: string[] }[]
  source_count: number
  text_count: number
}

export type StoryBriefRow = {
  brief: StoryBrief
  generated_at: string | null
}

/** Null when the story has no brief yet, or the columns don't exist yet. */
export async function getStoryBrief(clusterId: string): Promise<StoryBriefRow | null> {
  const { data, error } = await supabase
    .from("story_clusters")
    .select("story_brief, story_brief_generated_at")
    .eq("id", clusterId)
    .maybeSingle()
  if (error || !data?.story_brief) return null
  const b = data.story_brief as StoryBrief
  if (!b.title || !Array.isArray(b.cards)) return null
  return { brief: b, generated_at: data.story_brief_generated_at ?? null }
}
