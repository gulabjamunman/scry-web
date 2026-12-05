/**
 * The SCRY logo: the wordmark in black weight, followed by its lime dot.
 * Sized by the caller's font size - the gap and dot scale with it.
 */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.3em] font-black tracking-[-0.04em] text-white ${className}`}>
      SCRY<span aria-hidden="true" className="h-[0.4em] w-[0.4em] rounded-full bg-primary" />
    </span>
  )
}
