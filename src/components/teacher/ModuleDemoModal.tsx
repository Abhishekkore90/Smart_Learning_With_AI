import React, { useState, useEffect, useRef } from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Eye,
  ArrowRight,
  ImageOff,
  Loader2,
  FileText,
} from "lucide-react";
import { ModuleDemoConfig } from "@/data/teacherDemosData";

interface ModuleDemoModalProps {
  demo: ModuleDemoConfig | null;
  onClose: () => void;
  onEnterSection?: () => void;
}

export function PdfCanvasViewer({ pdfUrl, onFallback }: { pdfUrl: string; onFallback?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [pageInfo, setPageInfo] = useState<{ total: number; shown: number } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setPageInfo(null);

    async function renderPdf() {
      try {
        const pdfjsLib = await import("pdfjs-dist");
        if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${
            pdfjsLib.version || "4.10.38"
          }/pdf.worker.min.mjs`;
        }

        const loadingTask = pdfjsLib.getDocument({ url: pdfUrl });
        const pdf = await loadingTask.promise;
        if (cancelled) return;

        const maxPages = Math.min(pdf.numPages, 12);
        setPageInfo({ total: pdf.numPages, shown: maxPages });

        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = "";

        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const targetWidth = Math.min(820, Math.max(300, (container.clientWidth || 760) - 8));
          const scale = targetWidth / baseViewport.width;
          const viewport = page.getViewport({ scale: scale * dpr });

          const wrapper = document.createElement("div");
          wrapper.className =
            "w-full flex flex-col items-center gap-1.5 bg-white rounded-2xl border border-slate-300 shadow-md p-2 sm:p-3";

          const badge = document.createElement("div");
          badge.className = "text-[10.5px] font-black text-slate-500 self-end px-2";
          badge.textContent = `पान ${pageNum} / ${pdf.numPages}`;
          wrapper.appendChild(badge);

          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = "100%";
          canvas.style.maxWidth = `${targetWidth}px`;
          canvas.style.height = "auto";
          canvas.className = "rounded-lg";

          const ctx = canvas.getContext("2d");
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
          }

          wrapper.appendChild(canvas);
          container.appendChild(wrapper);
        }

        if (!cancelled) setLoading(false);
      } catch (err) {
        if (!cancelled) {
          console.error("Demo PDF render error:", err);
          setError(true);
          setLoading(false);
          if (onFallback) onFallback();
        }
      }
    }

    renderPdf();
    return () => {
      cancelled = true;
    };
  }, [pdfUrl]);

  if (error) return null;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-3">
      {loading && (
        <div className="flex flex-col items-center justify-center py-14 gap-2.5 text-slate-600">
          <Loader2 className="size-7 animate-spin text-violet-600" />
          <span className="text-xs font-bold">PDF डेमो लोड होत आहे...</span>
        </div>
      )}
      {pageInfo && !loading && (
        <div className="flex items-center justify-center gap-2 text-[11px] font-black text-violet-800 bg-violet-100/80 border border-violet-200 rounded-full px-3.5 py-1 w-fit mx-auto">
          <FileText className="size-3.5" />
          <span>
            {pageInfo.total > pageInfo.shown
              ? `एकूण ${pageInfo.total} पैकी पहिले ${pageInfo.shown} पाने`
              : `एकूण पाने: ${pageInfo.total}`}
          </span>
        </div>
      )}
      <div ref={containerRef} className="space-y-4 w-full flex flex-col items-center" />
    </div>
  );
}

export function ModuleDemoModal({ demo, onClose, onEnterSection }: ModuleDemoModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setImgError(false);
    setPdfFailed(false);
  }, [demo?.moduleId]);

  useEffect(() => {
    setImgError(false);
    setPdfFailed(false);
  }, [activeIndex]);

  useEffect(() => {
    if (!demo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && demo.slides.length > 1) {
        setActiveIndex((prev) => (prev + 1) % demo.slides.length);
      }
      if (e.key === "ArrowLeft" && demo.slides.length > 1) {
        setActiveIndex((prev) => (prev - 1 + demo.slides.length) % demo.slides.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [demo, onClose]);

  if (!demo) return null;

  const slides = demo.slides;
  const currentSlide = slides[activeIndex] || slides[0];
  const showPdf = Boolean(currentSlide?.pdfUrl && !pdfFailed);

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-slate-200 bg-gradient-to-r from-violet-50 to-indigo-50">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Eye className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 truncate">
                {demo.title}
              </h3>
              {currentSlide?.title && (
                <p className="text-[11px] sm:text-xs font-semibold text-slate-600 truncate">
                  {currentSlide.title}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="size-9 rounded-xl bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-slate-600 hover:text-rose-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            aria-label="Close Demo"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Sub-component Selector Tabs (Always visible at top when >1 component) */}
        {slides.length > 1 && (
          <div className="shrink-0 px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 flex-wrap">
            {slides.map((s, idx) => (
              <button
                key={(s.pdfUrl || s.imageUrl || s.title) + idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  idx === activeIndex
                    ? "bg-violet-600 text-white border-violet-600 shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-violet-50"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}

        {/* Scrollable PDF / Image Stage */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-3 sm:p-5 relative min-h-[320px]">
          {slides.length > 1 && (
            <div className="sticky top-2 z-20 flex items-center justify-between pointer-events-none mb-2">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)
                }
                className="pointer-events-auto size-9 rounded-full bg-white/95 hover:bg-violet-600 text-slate-800 hover:text-white border border-slate-200 shadow-md flex items-center justify-center transition-all cursor-pointer"
                aria-label="Previous Slide"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
                className="pointer-events-auto size-9 rounded-full bg-white/95 hover:bg-violet-600 text-slate-800 hover:text-white border border-slate-200 shadow-md flex items-center justify-center transition-all cursor-pointer"
                aria-label="Next Slide"
              >
                <ChevronRight className="size-5" />
              </button>
            </div>
          )}

          {showPdf && currentSlide?.pdfUrl ? (
            <PdfCanvasViewer
              pdfUrl={currentSlide.pdfUrl}
              onFallback={() => setPdfFailed(true)}
            />
          ) : currentSlide?.imageUrls && currentSlide.imageUrls.length > 0 && !imgError ? (
            <div className="flex flex-col items-center gap-4">
              {currentSlide.imageUrls.map((url, idx) => (
                <img
                  key={url + idx}
                  src={url}
                  alt={`${currentSlide.title} (${idx + 1})`}
                  onError={() => setImgError(true)}
                  className="w-full max-w-4xl h-auto rounded-2xl border border-slate-300 shadow-lg bg-white"
                />
              ))}
            </div>
          ) : currentSlide?.imageUrl && !imgError ? (
            <div className="flex flex-col items-center">
              <img
                src={currentSlide.imageUrl}
                alt={currentSlide.title}
                onError={() => setImgError(true)}
                className="w-full max-w-4xl h-auto rounded-2xl border border-slate-300 shadow-lg bg-white"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-500">
              <ImageOff className="size-10 text-slate-400" />
              <span className="text-xs font-bold">
                डेमो फाइल लोड होऊ शकली नाही.
              </span>
            </div>
          )}

          {currentSlide?.caption && (
            <p className="mt-3 text-center text-xs sm:text-sm font-bold text-slate-700 max-w-2xl mx-auto">
              {currentSlide.caption}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-slate-200 bg-white flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs font-bold text-slate-600">
            {slides.length > 1 ? `घटक ${activeIndex + 1} / ${slides.length}` : ""}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              बंद करा
            </button>
            {onEnterSection && (
              <button
                type="button"
                onClick={onEnterSection}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-black shadow-sm transition-all cursor-pointer"
              >
                <span>विभागात प्रवेश करा</span>
                <ArrowRight className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
