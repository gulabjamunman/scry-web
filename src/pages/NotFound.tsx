import { Link } from "react-router-dom"
import Wordmark from "@/components/Wordmark"

const NotFound = () => (
  <div className="flex min-h-[70vh] flex-col items-start justify-center gap-5 px-6 sm:mx-auto sm:max-w-3xl">
    <Link to="/" aria-label="Scry home"><Wordmark className="text-xl" /></Link>
    <p className="text-[11px] font-black uppercase tracking-[0.2em] text-x-pink">404</p>
    <h1 className="text-4xl font-black leading-[0.95] tracking-[-0.04em] sm:text-6xl">
      This page doesn't exist.<br /><span className="text-x-lime">Neither does transparency in most newsrooms.</span>
    </h1>
    <Link to="/" className="rounded-full bg-primary px-6 py-3 text-sm font-black text-primary-foreground">Back to the stories</Link>
  </div>
)

export default NotFound
