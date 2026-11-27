"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { formatBytes } from "@/lib/format";

type State = "idle" | "loading" | "ready" | "error";

async function openPdf(src: string) {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  // Range requests: only the chunks for the pages actually viewed are downloaded.
  return pdfjs.getDocument({ url: src, disableAutoFetch: true, disableStream: true });
}

export function DocViewer({ src, bytes, title, pages }: { src: string; bytes: number | null; title: string; pages?: number | null }) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<State>("idle");
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    let task: PDFDocumentLoadingTask | null = null;
    let cancelled = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      setState("loading");
      openPdf(src)
        .then((t) => {
          if (cancelled) return void t.destroy();
          task = t;
          return t.promise;
        })
        .then(
          (d) => {
            if (cancelled || !d) return;
            setDoc(d);
            setPage((n) => Math.min(n, d.numPages));
            setState("ready");
          },
          () => !cancelled && setState("error"),
        );
    }, { rootMargin: "300px" });
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      task?.destroy();
    };
  }, [src]);

  // A link ending #page=N (search results point into Blue Book scans this way) opens that page.
  useEffect(() => {
    const n = Number(/^#page=(\d+)$/.exec(window.location.hash)?.[1]);
    if (n > 1) {
      setPage(n);
      frame.current?.scrollIntoView({ block: "start" });
    }
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!doc || !c) return;
    let task: RenderTask | null = null;
    let cancelled = false;
    setRendering(true);
    doc.getPage(page).then((p) => {
      if (cancelled) return;
      const width = frame.current?.clientWidth || 800;
      const scale = width / p.getViewport({ scale: 1 }).width;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = p.getViewport({ scale: scale * ratio });
      c.width = Math.floor(viewport.width);
      c.height = Math.floor(viewport.height);
      task = p.render({ canvas: c, viewport });
      return task.promise;
    }).then(
      () => !cancelled && setRendering(false),
      (err: Error) => {
        if (cancelled || err?.name === "RenderingCancelledException") return;
        setState("error");
      },
    );
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, page]);

  const total = doc?.numPages ?? pages ?? null;

  return (
    <figure className="doc">
      <figcaption>
        {doc && doc.numPages > 1 ? (
          <span className="pager-inline">
            <button className="btn" onClick={() => setPage(page - 1)} disabled={page <= 1}>[ prev ]</button>
            {" "}page {page} of {doc.numPages}{" "}
            <button className="btn" onClick={() => setPage(page + 1)} disabled={page >= doc.numPages}>[ next ]</button>
            {" · "}
          </span>
        ) : total ? <>{total} {total === 1 ? "page" : "pages"} · </> : null}
        <a href={src} target="_blank" rel="noreferrer">open pdf</a> · <a href={src} download>download</a> · {formatBytes(bytes)}
      </figcaption>
      <div ref={frame} className={`doc-frame${state === "ready" ? "" : " empty"}`}>
        {state === "error" ? (
          <p>this document could not be shown here. <a href={src} target="_blank" rel="noreferrer">open it directly</a>.</p>
        ) : state !== "ready" ? (
          <p className="dim">loading document… or <a href={src} target="_blank" rel="noreferrer">open the pdf</a> ({formatBytes(bytes)}) in a new tab.</p>
        ) : null}
        <canvas ref={canvas} role="img" aria-label={`${title}, page ${page}`} hidden={state !== "ready"} className={rendering ? "busy" : ""} />
      </div>
    </figure>
  );
}
