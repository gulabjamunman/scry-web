// Shared look and helpers for the home feed: bold topic colours, fact labels,
// and the share card people can post to show what they've read.
import type { FeedFact, FeedStory } from "@/lib/feed"

// Topic colours carry no meaning about lean; they only tell topics apart.
// Known topics get a fixed colour each so no two share one.
const C = {
  lime:    { bg: "#C6FF3D", fg: "#0B0B0F" },
  pink:    { bg: "#FF3D8B", fg: "#FFFFFF" },
  cyan:    { bg: "#3DE0FF", fg: "#0B0B0F" },
  orange:  { bg: "#FF7A1A", fg: "#0B0B0F" },
  violet:  { bg: "#9B6BFF", fg: "#FFFFFF" },
  yellow:  { bg: "#FFD23D", fg: "#0B0B0F" },
  mint:    { bg: "#3DFFB0", fg: "#0B0B0F" },
  blue:    { bg: "#4D8BFF", fg: "#FFFFFF" },
  magenta: { bg: "#E04DFF", fg: "#FFFFFF" },
  peach:   { bg: "#FFB38A", fg: "#0B0B0F" },
  teal:    { bg: "#14C8B4", fg: "#0B0B0F" },
  lilac:   { bg: "#D2C2FF", fg: "#0B0B0F" },
  sand:    { bg: "#E8D9A8", fg: "#0B0B0F" },
  rose:    { bg: "#FF9EC4", fg: "#0B0B0F" },
}
export const SWATCHES = Object.values(C)
const NONE = { bg: "#B8B8C4", fg: "#0B0B0F" }
const TOPIC: Record<string, { bg: string; fg: string }> = {
  politics: C.orange, economy: C.cyan, business: C.blue, judiciary: C.violet, "law & justice": C.violet,
  crime: C.pink, "foreign policy": C.lime, world: C.mint, "social issues": C.yellow, entertainment: C.magenta,
  sports: C.peach, technology: C.teal, science: C.lilac, health: C.rose, environment: C.mint,
  education: C.lilac, defence: C.sand, defense: C.sand,
}
export function swatch(topic?: string | null) {
  if (!topic) return NONE
  const k = topic.trim().toLowerCase()
  if (TOPIC[k]) return TOPIC[k]
  if (k === "news" || k === "general" || k === "other") return NONE
  let h = 0
  for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return SWATCHES[h % SWATCHES.length]
}

// How sure we are of a fact, said plainly. Unproven claims get flagged loudly.
export const FACT_LABEL: Record<FeedFact["status"], { label: string; bg: string; fg: string }> = {
  widely_reported: { label: "Confirmed", bg: "#C6FF3D", fg: "#0B0B0F" },
  official:        { label: "Official",  bg: "#3DE0FF", fg: "#0B0B0F" },
  single_source:   { label: "One source", bg: "#FFD23D", fg: "#0B0B0F" },
  unconfirmed:     { label: "Unverified", bg: "#FF7A1A", fg: "#0B0B0F" },
  allegation:      { label: "Claim, not proven", bg: "#FF3D8B", fg: "#FFFFFF" },
}

export type QuickFact = { text: string; status?: FeedFact["status"]; who?: string | null }

/** The tag text for a fact, naming who says it when only one side or outlet does. */
export function factTag(f: QuickFact) {
  if (!f.status) return ""
  if (f.who && f.status === "allegation") return `${f.who} claims · not proven`
  if (f.who && f.status === "single_source") return `Only ${f.who}`
  return FACT_LABEL[f.status].label
}

/** Up to n short facts: the checked brief facts when there are any, else the summary's sentences. */
export function quickFacts(s: FeedStory, n = 3): { facts: QuickFact[]; checked: boolean } {
  if (s.facts?.length) {
    const rank: Record<string, number> = { widely_reported: 0, official: 1, single_source: 2, unconfirmed: 3, allegation: 4 }
    const facts = [...s.facts].sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9))
    // Keep one flagged claim in view if there is one, so readers see what's not proven.
    let out = facts.slice(0, n)
    const flagged = facts.find(f => rank[f.status] >= 3)
    if (n >= 2 && flagged && !out.includes(flagged)) out = [...out.slice(0, n - 1), flagged]
    return { facts: out.map(f => ({ text: f.text, status: f.status, who: f.who_says })), checked: true }
  }
  const text = s.dek || s.summary || ""
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/).map(t => t.trim()).filter(t => t.length > 12)
  return { facts: sentences.slice(0, Math.min(n, 2)).map(t => ({ text: t })), checked: false }
}

export const storyUrl = (s: FeedStory) => `${window.location.origin}/cluster/${s.id}`

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ""
  for (const w of words) {
    const t = line ? `${line} ${w}` : w
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w } else line = t
  }
  if (line) lines.push(line)
  return lines
}

/** Wraps text to at most max lines; if it had to cut, ends the last line with "…" so it doesn't read as complete. */
function wrapMax(ctx: CanvasRenderingContext2D, text: string, maxW: number, max: number) {
  const all = wrap(ctx, text, maxW)
  if (all.length <= max) return all
  const lines = all.slice(0, max)
  let last = lines[max - 1]
  while (last.includes(" ") && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, last.lastIndexOf(" "))
  lines[max - 1] = `${last.replace(/[\s,;:.\-–—]+$/, "")}…`
  return lines
}

/** Draws a 1080×1350 card (Instagram portrait size) for a story. */
export async function drawShareCard(s: FeedStory): Promise<Blob | null> {
  try { await document.fonts.ready } catch { /* fonts optional */ }
  const W = 1080, H = 1350, P = 84
  const c = document.createElement("canvas")
  c.width = W; c.height = H
  const ctx = c.getContext("2d")
  if (!ctx) return null
  const sw = swatch(s.dominant_topic)

  ctx.fillStyle = "#0B0B0F"; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = sw.bg; ctx.fillRect(0, 0, W, 560)

  ctx.fillStyle = sw.fg
  ctx.font = "900 34px Inter, sans-serif"
  ctx.fillText("SCRY", P, P + 20)
  ctx.beginPath()                                   // the wordmark's dot
  ctx.arc(P + ctx.measureText("SCRY").width + 11, P + 12, 6, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = "700 26px Inter, sans-serif"
  const tag = (s.dominant_topic || "").toUpperCase()
  ctx.fillText(tag, W - P - ctx.measureText(tag).width, P + 18)

  let size = 78
  ctx.font = `900 ${size}px Inter, sans-serif`
  let lines = wrap(ctx, s.title, W - P * 2)
  while (lines.length > 4 && size > 52) { size -= 6; ctx.font = `900 ${size}px Inter, sans-serif`; lines = wrap(ctx, s.title, W - P * 2) }
  lines = lines.slice(0, 5)
  let y = 560 - P - (lines.length - 1) * size * 1.05
  for (const l of lines) { ctx.fillText(l, P, y); y += size * 1.05 }

  const shot = s.shots?.[0]
  const { facts, checked } = quickFacts(s, s.hook && shot ? 1 : s.hook || shot ? 2 : 3)
  y = 560 + 80
  if (s.hook) {
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "800 40px Inter, sans-serif"
    for (const l of wrapMax(ctx, s.hook, W - P * 2, 3)) { ctx.fillText(l, P, y); y += 52 }
    y += 34
  }
  // No gist yet (story not analysed): show how outlets are headlining it instead of an empty section.
  const heads = !facts.length ? (s.headlines || []).slice(0, shot ? 2 : 3) : []
  if (facts.length || heads.length) {
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "800 26px Inter, sans-serif"
    ctx.globalAlpha = 0.55
    ctx.fillText(facts.length ? (checked ? "THE FACTS" : "THE GIST") : "HOW OUTLETS ARE HEADLINING IT", P, y)
    ctx.globalAlpha = 1
    y += 40
  }
  for (const h of heads) {
    if (y > H - 260) break
    ctx.fillStyle = "#FFFFFF"
    ctx.globalAlpha = 0.55
    ctx.font = "800 22px Inter, sans-serif"
    ctx.fillText(h.outlet.toUpperCase(), P, y + 22)
    ctx.globalAlpha = 1
    y += 36
    ctx.font = "600 32px Inter, sans-serif"
    for (const l of wrapMax(ctx, `“${h.headline}”`, W - P * 2, 3)) { ctx.fillText(l, P, y + 30); y += 42 }
    y += 34
  }
  for (const f of facts) {
    // Keep clear of the footer band (starts at H - 130): fewer lines if space is short, and no label without its fact.
    const room = Math.floor((H - 130 - 24 - (y + (f.status ? 54 : 0) + 30)) / 44) + 1
    if (room < 1) break
    if (f.status) {
      const lab = FACT_LABEL[f.status]
      ctx.font = "800 22px Inter, sans-serif"
      const tw = ctx.measureText(factTag(f).toUpperCase()).width + 28
      ctx.fillStyle = lab.bg
      ctx.beginPath(); ctx.roundRect(P, y, tw, 38, 19); ctx.fill()
      ctx.fillStyle = lab.fg
      ctx.fillText(factTag(f).toUpperCase(), P + 14, y + 27)
      y += 54
    }
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "600 34px Inter, sans-serif"
    const fl = wrapMax(ctx, f.text, W - P * 2, Math.min(3, room))
    for (const l of fl) { ctx.fillText(l, P, y + 30); y += 44 }
    y += 30
  }

  if (shot && y < H - 330) {
    ctx.fillStyle = "#FF3D3D"
    ctx.fillRect(P, y, 6, 120)
    ctx.font = "900 22px Inter, sans-serif"
    ctx.fillText(`SHOTS FIRED · ${(SHOT_LABEL[shot.kind] || "").toUpperCase()}`, P + 26, y + 22)
    ctx.fillStyle = "#FFFFFF"
    ctx.font = "600 32px Inter, sans-serif"
    let yy = y + 66
    for (const l of wrapMax(ctx, shot.line, W - P * 2 - 26, 3)) { ctx.fillText(l, P + 26, yy); yy += 42 }
  }

  ctx.fillStyle = sw.bg; ctx.fillRect(0, H - 130, W, 130)
  ctx.fillStyle = sw.fg
  ctx.font = "800 30px Inter, sans-serif"
  ctx.fillText(`${s.publisher_count} outlets · ${s.article_count} reports`, P, H - 72)
  ctx.font = "900 30px Inter, sans-serif"
  const site = "Every side on scry.in"
  ctx.fillText(site, W - P - ctx.measureText(site).width, H - 72)

  return new Promise(res => c.toBlob(b => res(b), "image/png"))
}

/** Shares the card image and link where the device allows it, otherwise downloads the image and copies the link. */
export async function shareStory(s: FeedStory): Promise<"shared" | "downloaded" | "copied" | "cancelled"> {
  const url = storyUrl(s)
  const text = `${s.title}: what's confirmed, what isn't, and how every outlet is telling it.`
  const blob = await drawShareCard(s)
  const file = blob ? new File([blob], "scry-story.png", { type: "image/png" }) : null
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: s.title, text: `${text} ${url}` })
      return "shared"
    }
    if (navigator.share) { await navigator.share({ title: s.title, text, url }); return "shared" }
  } catch (e) {
    if ((e as Error)?.name === "AbortError") return "cancelled"
  }
  try { await navigator.clipboard.writeText(`${s.title} ${url}`) } catch { /* clipboard blocked */ }
  if (blob) {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "scry-story.png"
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    return "downloaded"
  }
  return "copied"
}

export const SHOT_LABEL: Record<string, string> = {
  opinion_as_fact: "Opinion as fact",
  unsourced: "Says who?",
  clickbait: "Clickbait",
  copy_paste: "Copy-paste",
  missing_context: "Missing context",
  wrong_number: "Wrong number",
  contradiction: "Contradiction",
}
