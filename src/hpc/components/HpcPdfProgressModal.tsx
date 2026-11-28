import React from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Check } from "lucide-react";

interface HpcPdfProgressModalProps {
  isOpen: boolean;
  current: number;
  total: number;
  message?: string;
}

export const HpcPdfProgressModal: React.FC<HpcPdfProgressModalProps> = ({
  isOpen,
  current,
  total,
  message,
}) => {
  if (!isOpen || typeof document === "undefined") return null;

  const percent =
    total > 0 ? Math.min(100, Math.max(0, Math.round((current / total) * 100))) : 0;

  const statusText =
    message ||
    (total > 0
      ? `पाने ${current} / ${total} तयार होत आहेत...`
      : "पाने तयार केली जात आहेत...");

  return createPortal(
    <div className="fixed inset-0 z-[9999999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-hidden">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-6 sm:p-8 max-w-md w-full mx-auto text-center space-y-5 animate-in zoom-in-95 duration-200 my-auto">
        {/* Animated Icon */}
        <div className="relative mx-auto size-16 flex items-center justify-center rounded-full bg-gradient-to-tr from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/30">
          <Download className="size-8 animate-bounce" />
          <div className="absolute -top-0.5 -right-0.5 size-5 rounded-full bg-emerald-500 text-white flex items-center justify-center border-2 border-white shadow-xs">
            <Check className="size-3 stroke-[3]" />
          </div>
        </div>

        {/* Title & Status */}
        <div className="space-y-1.5">
          <h3 className="text-base sm:text-lg font-black text-slate-900">
            HPC PDF तयार होत आहे...
          </h3>
          <p className="text-xs sm:text-sm font-bold text-orange-600">
            {statusText}
          </p>
        </div>

        {/* Progress Bar & Percentage */}
        <div className="space-y-2">
          <div className="flex justify-between items-center text-xs font-black text-slate-600 px-0.5">
            <span>प्रगती (Overall Progress)</span>
            <span className="text-orange-600 font-extrabold text-sm">{percent}%</span>
          </div>
          <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/80 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-500 rounded-full transition-all duration-300 ease-out shadow-xs"
              style={{ width: `${Math.max(percent, 4)}%` }}
            />
          </div>
        </div>

        {/* Reassurance text */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3 text-[11px] font-semibold text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="size-3.5 animate-spin text-amber-500 shrink-0" />
          <span>कृपया थांबा, मजकुराची HD स्पष्टता राखली जात आहे...</span>
        </div>
      </div>
    </div>,
    document.body
  );
};
