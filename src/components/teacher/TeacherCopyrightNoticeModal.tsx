import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldAlert, X, CheckCircle2 } from "lucide-react";
import { isSharedLinkMode } from "@/utils/shareLinkHelper";

const NOTICE_SESSION_KEY = "sgk_teacher_notice_shown_v1";
const DISPLAY_DURATION_SEC = 7;

export const TeacherCopyrightNoticeModal: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(DISPLAY_DURATION_SEC);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isSharedLinkMode()) return;
    if (sessionStorage.getItem(NOTICE_SESSION_KEY) === "1") return;
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    sessionStorage.setItem(NOTICE_SESSION_KEY, "1");
    setSecondsLeft(DISPLAY_DURATION_SEC);

    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const closeTimer = setTimeout(() => {
      setOpen(false);
    }, DISPLAY_DURATION_SEC * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(closeTimer);
    };
  }, [open]);

  const handleClose = () => {
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.25 }}
            className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl border border-amber-200"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="size-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
                  <ShieldAlert className="size-5 text-white" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-amber-100">
                    महत्त्वाची सूचना • Important Notice
                  </p>
                  <h3 className="text-base sm:text-lg font-black leading-tight">
                    शिक्षक मित्रांनो,
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
                aria-label="Close notice"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 sm:p-6 space-y-4 bg-gradient-to-b from-amber-50/40 to-white">
              <div className="space-y-2.5 text-slate-800 text-sm sm:text-base font-bold leading-relaxed">
                <p>
                  हे साहित्य फक्त आपल्या विद्यार्थ्यांसाठी व पालकांना पाठवण्यासाठी वापरा.
                </p>
                <p className="text-rose-700">
                  इतर ग्रुप / ब्लॉग / वेबसाइटवर शेअर करू नये.
                </p>
                <p className="text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-extrabold">
                  ⚠️ गैरवापर केल्यास कायदेशीर कारवाई केली जाईल.
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-3">
                <span className="text-xs font-black tracking-wide text-indigo-700">
                  © SGK BRAINOVA
                </span>

                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition-all active:scale-95 cursor-pointer"
                >
                  <CheckCircle2 className="size-3.5 text-emerald-400" />
                  <span>समजले ({secondsLeft}s)</span>
                </button>
              </div>
            </div>

            {/* 5-second auto-close progress bar */}
            <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ duration: DISPLAY_DURATION_SEC, ease: "linear" }}
                className="h-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500"
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
