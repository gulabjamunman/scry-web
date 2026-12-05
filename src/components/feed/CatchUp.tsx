import { useCallback, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { X, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react"
import type { FeedStory } from "@/lib/feed"
import { FACT_LABEL, SHOT_LABEL, factTag, quickFacts, swatch } from "./bold"
import ShareButton from "./ShareButton"

const SECONDS = 9

/** Full-screen, tap-through run of the top stories: the day in about a minute. */
export default function CatchUp({ stories, onClose }: { stories: FeedStory[]; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const [t, setT] = useState(0)
  const body = useRef<HTMLDivElement>(null)
  const [overflows, setOverflows] = useState(false)   // this slide runs past the screen
  const [atEnd, setAtEnd] = useState(true)            // the reader has reached the bottom of it
  const s = stories[i]

  const next = useCallback(() => { setT(0); if (i + 1 < stories.length) setI(i + 1); else onClose() }, [i, stories.length, onClose])
  const prev = useCallback(() => { setT(0); setI(x => Math.max(0, x - 1)) }, [])

  useEffect(() => {
    if (paused || !atEnd) return
    const id = window.setInterval(() => setT(v => v + 0.1), 100)
    return () => window.clearInterval(id)
  }, [paused, atEnd, i])

  // A long story scrolls instead of being clipped, and the slide waits at the
  // bottom of it rather than advancing over text the reader has not seen.
  const measure = useCallback(() => {
    const el = body.current
    if (!el) return
    const over = el.scrollHeight > el.clientHeight + 1
    setOverflows(over)
    setAtEnd(!over || el.scrollTop + el.clientHeight >= el.scrollHeight - 8)
  }, [])

  useEffect(() => {
    const el = body.current
    if (!el) return
    el.scrollTop = 0
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [i, measure])
  useEffect(() => { if (t >= SECONDS) next() }, [t, next])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      else if (e.key === "ArrowRight") next()
      else if (e.key === "ArrowLeft") prev()
    }
    window.addEventListener("keydown", k)
    const o = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o }
  }, [next, prev, onClose])

  if (!s) return null
  const sw = swatch(s.dominant_topic)
  const shot = s.shots?.[0]
  const { facts, checked } = quickFacts(s, shot ? 2 : 3)

  return (
    <div role="dialog" aria-modal="true" aria-label="Catch up on the top stories"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-0 sm:p-6">
      <div className="relative flex h-full w-full max-w-md flex-col overflow-hidden sm:h-[min(860px,92vh)] sm:rounded-[28px]"
        style={{ background: sw.bg, color: sw.fg }}
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>

        {/* Progress */}
        <div className="flex gap-1 px-4 pt-4">
          {stories.map((_, n) => (
            <div key={n} className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: `${sw.fg}33` }}>
              <div className="h-full rounded-full" style={{ background: sw.fg, width: n < i ? "100%" : n > i ? "0%" : `${Math.min(100, (t / SECONDS) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="flex items-center justify-between px-4 pt-3 text-xs font-black uppercase tracking-widest">
          <span>{i + 1}/{stories.length}{s.dominant_topic ? ` · ${s.dominant_topic}` : ""}</span>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-black/10"><X className="h-5 w-5" /></button>
        </div>

        {/* Tap zones */}
        <button aria-label="Previous story" onClick={prev} className="absolute bottom-40 left-0 top-20 z-0 w-1/3" />
        <button aria-label="Next story" onClick={next} className="absolute bottom-40 right-0 top-20 z-0 w-1/3" />

        <div key={s.id} ref={body} onScroll={measure}
          className={`relative z-10 flex flex-1 flex-col overflow-y-auto overscroll-contain px-6 animate-fade-up ${overflows ? "" : "pointer-events-none"}`}>
          <div className="my-auto flex flex-col gap-5 py-4">
            {s.lifecycle === "breaking" && (
              <span className="w-fit rounded-full bg-black px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white">● Breaking</span>
            )}
            <h2 className="text-[2rem] font-black leading-[1.02] tracking-tight text-balance">{s.title}</h2>
            {s.hook && <p className="text-lg font-bold leading-snug">{s.hook}</p>}
            {facts.length > 0 && <div className="space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest opacity-60">{checked ? "The facts" : "The gist"}</p>
              {facts.map((f, n) => (
                <div key={n} className="rounded-2xl bg-black/85 p-3.5 text-white">
                  {f.status && (
                    <span className="mb-1.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                      style={{ background: FACT_LABEL[f.status].bg, color: FACT_LABEL[f.status].fg }}>
                      {factTag(f)}
                    </span>
                  )}
                  <p className="text-[15px] font-medium leading-snug">{f.text}</p>
                </div>
              ))}
            </div>}
            {!checked && (s.headlines?.length || 0) >= 2 && (
              <div className="space-y-2">
                <p className="text-[11px] font-black uppercase tracking-widest opacity-60">How outlets are headlining it</p>
                {s.headlines!.slice(0, 3).map(h => (
                  <div key={h.outlet} className="rounded-2xl bg-black/85 p-3 text-white">
                    <p className="text-[10px] font-black uppercase tracking-wider text-white/50">{h.outlet}</p>
                    <p className="text-[14px] font-semibold leading-snug">“{h.headline}”</p>
                  </div>
                ))}
              </div>
            )}
            {shot && (
              <div className="rounded-2xl border-2 border-black bg-black p-3.5 text-white">
                <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-[#FF6B6B]">
                  Shots fired · {SHOT_LABEL[shot.kind] || shot.kind} @ {shot.outlets.join(", ")}
                </p>
                <p className="text-[15px] font-semibold leading-snug">{shot.line}</p>
              </div>
            )}
            <p className="text-sm font-bold opacity-75">{s.publisher_count} outlets · {s.article_count} reports</p>
          </div>
        </div>

        {/* Nothing is cut off: the rest is a scroll away, and the slide holds until it is read. */}
        {overflows && !atEnd && (
          <>
            <div className="pointer-events-none absolute inset-x-0 bottom-[68px] z-20 h-14"
              style={{ background: `linear-gradient(to top, ${sw.bg}, transparent)` }} />
            <span className="pointer-events-none absolute inset-x-0 bottom-[72px] z-20 mx-auto w-fit rounded-full bg-black/85 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white">
              Scroll for the rest
            </span>
          </>
        )}

        <div className="relative z-10 flex items-center gap-2 p-4">
          <button onClick={prev} disabled={i === 0} aria-label="Previous" className={`${overflows ? "block" : "hidden"} rounded-full bg-black/10 p-3 disabled:opacity-30 sm:block`}><ChevronLeft className="h-5 w-5" /></button>
          <ShareButton s={s} className="bg-black/10 px-4 py-3 text-sm" />
          <Link to={`/cluster/${s.id}`} onClick={onClose}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-black px-4 py-3 text-sm font-black text-white">
            Every side <ArrowRight className="h-4 w-4" />
          </Link>
          <button onClick={next} aria-label="Next" className={`${overflows ? "block" : "hidden"} rounded-full bg-black/10 p-3 sm:block`}><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
    </div>
  )
}
