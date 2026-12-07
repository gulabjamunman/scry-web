// Admin, phone-first: the day's Instagram posts, made by the pipeline's
// "Instagram posts" workflow and stored in Supabase Storage. Save or share the
// images, copy the caption, then post from the Instagram app.
import { useCallback, useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { formatDistanceToNow, parseISO } from "date-fns"
import { ArrowLeft, Check, Copy, Download, Loader, RefreshCw, Share2 } from "lucide-react"
import Wordmark from "@/components/Wordmark"

const BASE = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/instagram`
const WORKFLOW = "https://github.com/gulabjamunman/scry-pipeline/actions/workflows/instagram.yml"

type Day = { date: string; label: string; posts: number; generated_at: string }
type Post = {
  id: string
  kind: "carousel" | "breaking" | "shots_fired"
  title: string
  images: string[]
  caption: string
  caption_long: string
  alt_text: string
}
type Manifest = { date: string; label: string; generated_at: string; posts: Post[] }

const KIND: Record<Post["kind"], { label: string; cls: string }> = {
  carousel:    { label: "Carousel",    cls: "bg-primary text-primary-foreground" },
  breaking:    { label: "Breaking",    cls: "bg-red-500 text-white" },
  shots_fired: { label: "Shots fired", cls: "bg-x-pink text-white" },
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const r = await fetch(`${BASE}/${path}?t=${Date.now()}`, { cache: "no-store" })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch { return false }
}

const postedKey = (date: string, id: string) => `scry-ig-posted:${date}:${id}`

function PostCard({ date, post }: { date: string; post: Post }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState("")
  const [long, setLong] = useState(false)
  const [posted, setPosted] = useState(() => localStorage.getItem(postedKey(date, post.id)) === "1")
  const caption = long && post.caption_long ? post.caption_long : post.caption
  const flash = (t: string) => { setNote(t); setTimeout(() => setNote(""), 2500) }

  /** Opens the phone's share sheet with every image (pick Instagram or "Save images"); downloads them where sharing files isn't supported. */
  async function shareImages() {
    setBusy(true)
    try {
      const files = await Promise.all(post.images.map(async (p, i) => {
        const blob = await (await fetch(`${BASE}/${p}`)).blob()
        return new File([blob], `scry-${date}-${post.id}-${String(i + 1).padStart(2, "0")}.png`, { type: "image/png" })
      }))
      await copy(caption)
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files })
        flash("Caption copied. Paste it in Instagram.")
      } else {
        for (const f of files) {
          const a = document.createElement("a")
          a.href = URL.createObjectURL(f)
          a.download = f.name
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 4000)
        }
        flash("Images saved. Caption copied.")
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") flash("Couldn't share. Press and hold an image to save it.")
    } finally {
      setBusy(false)
    }
  }

  function togglePosted() {
    const next = !posted
    setPosted(next)
    if (next) localStorage.setItem(postedKey(date, post.id), "1")
    else localStorage.removeItem(postedKey(date, post.id))
  }

  return (
    <section className={`rounded-3xl bg-card ring-1 ring-white/[0.08] overflow-hidden ${posted ? "opacity-60" : ""}`}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <span className={`inline-block rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${KIND[post.kind].cls}`}>
            {KIND[post.kind].label}{post.images.length > 1 ? ` · ${post.images.length} slides` : ""}
          </span>
          <h2 className="mt-2 text-[15px] font-extrabold leading-snug tracking-tight line-clamp-2">{post.title}</h2>
        </div>
        <button
          onClick={togglePosted}
          className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-2 text-[11px] font-black uppercase tracking-wider ring-1 ${posted ? "bg-primary text-primary-foreground ring-primary" : "ring-white/20 text-muted-foreground"}`}
        >
          <Check className="h-3.5 w-3.5" />{posted ? "Posted" : "Mark posted"}
        </button>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto snap-x snap-mandatory px-4 pb-1 [scrollbar-width:none]">
        {post.images.map((p, i) => (
          <a key={p} href={`${BASE}/${p}`} target="_blank" rel="noreferrer"
             className={`relative shrink-0 snap-center overflow-hidden rounded-2xl ring-1 ring-white/10 ${post.images.length > 1 ? "w-[62%]" : "w-full"}`}>
            <img src={`${BASE}/${p}`} alt="" loading="lazy" className="block w-full aspect-[3/4] object-cover bg-muted" />
            {post.images.length > 1 && (
              <span className="absolute right-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">{i + 1}/{post.images.length}</span>
            )}
          </a>
        ))}
      </div>

      <div className="px-4 pt-3">
        <p className="whitespace-pre-line rounded-2xl bg-white/[0.04] p-3 text-[13px] leading-relaxed">{caption}</p>
        {post.caption_long && (
          <button onClick={() => setLong(v => !v)} className="mt-2 text-[11px] font-black uppercase tracking-wider text-muted-foreground underline underline-offset-4">
            {long ? "Use the short caption" : "Use the long caption"}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 p-4">
        <button onClick={shareImages} disabled={busy}
                className="col-span-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3.5 text-sm font-black uppercase tracking-wider text-primary-foreground disabled:opacity-60">
          {busy ? <Loader className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          {post.images.length > 1 ? `Share or save ${post.images.length} images` : "Share or save image"}
        </button>
        <button onClick={async () => flash((await copy(caption)) ? "Caption copied." : "Couldn't copy.")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl ring-1 ring-white/20 px-3 py-3 text-xs font-black uppercase tracking-wider">
          <Copy className="h-4 w-4" /> Copy caption
        </button>
        <button onClick={async () => flash((await copy(post.alt_text)) ? "Alt text copied." : "Couldn't copy.")}
                className="inline-flex items-center justify-center gap-2 rounded-2xl ring-1 ring-white/20 px-3 py-3 text-xs font-black uppercase tracking-wider">
          <Copy className="h-4 w-4" /> Copy alt text
        </button>
        {note && <p className="col-span-2 text-center text-xs font-bold text-primary" role="status">{note}</p>}
      </div>
    </section>
  )
}

export default function AdminInstagramPage() {
  const [days, setDays] = useState<Day[] | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [manifest, setManifest] = useState<Manifest | null>(null)
  const [loading, setLoading] = useState(true)

  const loadDays = useCallback(async () => {
    setLoading(true)
    const idx = await getJson<{ days: Day[] }>("index.json")
    const list = idx?.days ?? []
    setDays(list)
    setDate(d => (d && list.some(x => x.date === d) ? d : list[0]?.date ?? null))
    if (!list.length) setLoading(false)
  }, [])

  useEffect(() => { document.title = "Instagram posts · SCRY"; loadDays() }, [loadDays])

  useEffect(() => {
    if (!date) return
    let live = true
    setLoading(true)
    getJson<Manifest>(`${date}/manifest.json`).then(m => { if (live) { setManifest(m); setLoading(false) } })
    return () => { live = false }
  }, [date, days])

  return (
    <div className="mx-auto min-h-screen max-w-xl px-4 pb-16 pt-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link to="/" aria-label="SCRY home"><Wordmark className="text-xl" /></Link>
          <Link to="/admin" className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-muted-foreground">
            <ArrowLeft className="h-3.5 w-3.5" />Admin
          </Link>
        </div>
        <button onClick={loadDays} aria-label="Reload" className="rounded-full p-2.5 ring-1 ring-white/20">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <h1 className="mt-6 text-3xl font-black tracking-tight">Instagram posts</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {manifest ? `Made ${formatDistanceToNow(parseISO(manifest.generated_at), { addSuffix: true })}. ` : ""}
        Share the images, paste the caption, post.
      </p>

      {days && days.length > 0 && (
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {days.map(d => (
            <button key={d.date} onClick={() => setDate(d.date)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-black uppercase tracking-wider ${d.date === date ? "bg-primary text-primary-foreground" : "ring-1 ring-white/20 text-muted-foreground"}`}>
              {d.label.replace(/ \d{4}$/, "")}
            </button>
          ))}
        </div>
      )}

      <div className="mt-5 space-y-5">
        {manifest?.posts.map(p => <PostCard key={`${manifest.date}:${p.id}`} date={manifest.date} post={p} />)}
        {!loading && days?.length === 0 && (
          <div className="rounded-3xl bg-card p-6 text-sm ring-1 ring-white/[0.08]">
            <p className="font-extrabold">No posts yet.</p>
            <p className="mt-1 text-muted-foreground">They are made a few times a day once stories are analysed. You can also make them now.</p>
          </div>
        )}
      </div>

      <a href={WORKFLOW} target="_blank" rel="noreferrer"
         className="mt-6 flex items-center justify-center gap-2 rounded-2xl ring-1 ring-white/20 px-4 py-3.5 text-xs font-black uppercase tracking-wider text-muted-foreground">
        <Download className="h-4 w-4" /> Make fresh posts now (opens GitHub, tap Run workflow)
      </a>
    </div>
  )
}
