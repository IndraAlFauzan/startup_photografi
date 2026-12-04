"use client";
import * as React from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Photo } from "./kit";
import { img, type Photo as P } from "@/lib/photos";

/** Galeri masonry + lightbox (keyboard: ←/→/Esc). Kredit fotografer selalu ditampilkan. */
export function Gallery({ photos, cols = "columns-2 md:columns-3" }: { photos: P[]; cols?: string }) {
  const [i, setI] = React.useState<number | null>(null);
  const close = () => setI(null);
  React.useEffect(() => {
    if (i === null) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") close(); if (e.key === "ArrowRight") setI((x) => (x! + 1) % photos.length); if (e.key === "ArrowLeft") setI((x) => (x! - 1 + photos.length) % photos.length); };
    document.addEventListener("keydown", f); document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", f); document.body.style.overflow = ""; };
  }, [i, photos.length]);
  const cur = i !== null ? photos[i] : null;
  return (
    <>
      <div className={`${cols} gap-3 md:gap-4 [&>*]:mb-3 md:[&>*]:mb-4`}>
        {photos.map((p, k) => (
          <button key={p.id} type="button" onClick={() => setI(k)} className="group relative block w-full break-inside-avoid overflow-hidden rounded-2xl text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--s-accent)]" aria-label={`Perbesar: ${p.alt}`}>
            <Photo id={p.id} alt={p.alt} w={700} sizes="(min-width:768px) 33vw, 50vw" className={["aspect-[4/5]", "aspect-[3/4]", "aspect-square", "aspect-[4/3]"][k % 4] + " transition-transform duration-700 group-hover:scale-[1.03]"} />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-3 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">{p.alt}</span>
          </button>
        ))}
      </div>
      {cur ? (
        <div role="dialog" aria-modal="true" aria-label={cur.alt} className="fixed inset-0 z-[100] flex flex-col bg-[#0f0d0b]/95 text-white" onClick={close}>
          <div className="flex items-center justify-between p-4 text-sm text-white/70"><span>{i! + 1} / {photos.length}</span><button type="button" onClick={close} className="grid size-10 place-items-center rounded-full hover:bg-white/10" aria-label="Tutup"><X className="size-5" /></button></div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-16" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img(cur.id, 1600, 80)} alt={cur.alt} className="max-h-full max-w-full rounded-lg object-contain" />
            <button type="button" onClick={() => setI((i! - 1 + photos.length) % photos.length)} className="absolute left-2 grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:left-4" aria-label="Sebelumnya"><ChevronLeft /></button>
            <button type="button" onClick={() => setI((i! + 1) % photos.length)} className="absolute right-2 grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20 md:right-4" aria-label="Berikutnya"><ChevronRight /></button>
          </div>
          <div className="p-4 text-center text-sm" onClick={(e) => e.stopPropagation()}><div>{cur.alt}</div><div className="mt-0.5 text-xs text-white/60">Foto: {cur.by} · Unsplash (contoh karya)</div></div>
        </div>
      ) : null}
    </>
  );
}
