// Outlets often end headlines with their own name ("... - ANI News", "... | NDTV").
// Strip that tail so headlines read cleanly; the outlet is shown separately anyway.
const OUTLET_WORD = /\b(news|times|today|express|hindu|ndtv|ani|pti|ians|mint|herald|tribune|live|tv|post|wire|print|scroll|quint|caravan|statesman|standard|chronicle|reuters|bbc|dw|cnn|opindia|swarajya|mag|firstpost|moneycontrol|outlook|frontline|lallantop|newslaundry)\b/i

export function cleanHeadline(text: string | null | undefined): string {
  const t = (text || "").trim()
  const m = t.match(/^(.*\S)\s+[-|–—]\s+([^-|–—]{2,40})$/)
  if (!m) return t
  const [, head, tail] = m
  if (tail.split(/\s+/).length > 5 || !OUTLET_WORD.test(tail) || head.length < 15) return t
  return head
}
