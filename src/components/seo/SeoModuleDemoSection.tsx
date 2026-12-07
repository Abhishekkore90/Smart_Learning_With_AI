import { useState, useEffect } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  ImageOff,
  Maximize2,
} from "lucide-react";
import { ModuleDemoConfig } from "@/data/teacherDemosData";
import { ModuleDemoModal, PdfCanvasViewer } from "@/components/teacher/ModuleDemoModal";

interface SeoModuleDemoSectionProps {
  demo: ModuleDemoConfig;
  onEnterSection?: () => void;
}

export function SeoModuleDemoSection({
  demo,
  onEnterSection,
}: SeoModuleDemoSectionProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
    setImgError(false);
    setPdfFailed(false);
  }, [demo.moduleId]);

  useEffect(() => {
    setImgError(false);
    setPdfFailed(false);
  }, [activeIndex]);

  const slides = demo.slides;
  const currentSlide = slides[activeIndex] || slides[0];
  const showPdf = Boolean(currentSlide?.pdfUrl && !pdfFailed);

  return (
    <>
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-8 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Eye className="size-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                {demo.title}
              </h2>
              {currentSlide?.title && (
                <p className="text-xs sm:text-sm font-bold text-violet-700 dark:text-violet-300 truncate">
                  {currentSlide.title}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFullscreenOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/50 dark:hover:bg-violet-900/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 text-xs font-black transition-colors cursor-pointer shrink-0"
          >
            <Maximize2 className="size-3.5" />
            <span>मोठ्या स्क्रीनवर पहा</span>
          </button>
        </div>

        {/* Section-wise Slide Selector Tabs */}
        {slides.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
            {slides.map((s, idx) => (
              <button
                key={(s.pdfUrl || s.imageUrl || s.title) + idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer text-left ${
                  idx === activeIndex
                    ? "bg-violet-600 text-white border-violet-600 shadow-xs"
                    : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-violet-50 dark:hover:bg-violet-950/40"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}

        {/* Inline Scrollable PDF / Image Viewer */}
        <div className="relative rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 p-3 sm:p-5 max-h-[680px] overflow-y-auto">
          {slides.length > 1 && (
            <div className="sticky top-1 z-20 flex items-center justify-between pointer-events-none mb-2">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length)
                }
                className="pointer-events-auto size-9 rounded-full bg-white/95 hover:bg-violet-600 text-slate-800 hover:text-white border border-slate-200 shadow-md flex items-center justify-center transition-all cursor-pointer"
                aria-label="मागील अहवाल"
              >
                <ChevronLeft className="size-5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex((prev) => (prev + 1) % slides.length)}
                className="pointer-events-auto size-9 rounded-full bg-white/95 hover:bg-violet-600 text-slate-800 hover:text-white border border-slate-200 shadow-md flex items-center justify-center transition-all cursor-pointer"
                aria-label="पुढील अहवाल"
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
                  loading="lazy"
                  onError={() => setImgError(true)}
                  className="w-full max-w-4xl h-auto rounded-2xl border border-slate-300 shadow-md bg-white"
                />
              ))}
            </div>
          ) : currentSlide?.imageUrl && !imgError ? (
            <div className="flex flex-col items-center">
              <img
                src={currentSlide.imageUrl}
                alt={currentSlide.title}
                loading="lazy"
                onError={() => setImgError(true)}
                className="w-full max-w-4xl h-auto rounded-2xl border border-slate-300 shadow-md bg-white"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-slate-500">
              <ImageOff className="size-9 text-slate-400" />
              <span className="text-xs font-bold">डेमो फाइल लोड होऊ शकली नाही.</span>
            </div>
          )}
        </div>

        {/* Caption & Slide Footer */}
        <div className="flex items-center justify-between gap-3 flex-wrap text-xs font-bold text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="size-4 text-violet-600 shrink-0" />
            <span>{currentSlide?.caption || currentSlide?.title}</span>
          </div>
          {slides.length > 1 && (
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
              घटक {activeIndex + 1} / {slides.length}
            </span>
          )}
        </div>
      </section>

      <ModuleDemoModal
        demo={fullscreenOpen ? demo : null}
        onClose={() => setFullscreenOpen(false)}
        onEnterSection={onEnterSection}
      />
    </>
  );
}
