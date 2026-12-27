import React, { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink, Loader2 } from "lucide-react";
import { MCQHomeworkSection } from "@/components/homework/MCQHomeworkSection";
import { clearLocalQuizData, resolveShortShareCode } from "@/services/mcqHomeworkService";
import logoImg from "@/assets/logo.jpeg";

export const Route = createFileRoute("/mcq")({
  validateSearch: (search: Record<string, unknown>) => ({
    id: (search.id as string) || undefined,
    c: (search.c as string) || undefined,
    teacher: (search.teacher as string) || (search.t as string) || undefined,
    school: (search.school as string) || (search.s as string) || undefined,
  }),
  head: () => ({
    meta: [
      {
        title: "दैनिक MCQ स्वाध्याय व प्रश्नमंजुषा — SMART LEARNING",
      },
    ],
  }),
  component: MCQPublicPage,
});

function MCQPublicPage() {
  const { id, c, teacher, school } = Route.useSearch();
  const [resolvedId, setResolvedId] = useState<string | undefined>(id);
  const [resolvedTeacher, setResolvedTeacher] = useState<string | undefined>(teacher);
  const [resolvedSchool, setResolvedSchool] = useState<string | undefined>(school);
  const [resolvedMeta, setResolvedMeta] = useState<{ classNum?: string; medium?: string; date?: string } | undefined>(undefined);
  const [resolvingCode, setResolvingCode] = useState<boolean>(Boolean(c && !id));
  const [codeNotFound, setCodeNotFound] = useState<boolean>(false);
  const [retryTick, setRetryTick] = useState<number>(0);

  useEffect(() => {
    if (!c) {
      setResolvingCode(false);
      setCodeNotFound(false);
      return;
    }
    let active = true;
    setResolvingCode(true);
    setCodeNotFound(false);
    resolveShortShareCode(c)
      .then((data) => {
        if (!active) return;
        if (data?.quizId) {
          setResolvedId(data.quizId);
          if (data.teacherName) setResolvedTeacher(data.teacherName);
          if (data.schoolName) setResolvedSchool(data.schoolName);
          setResolvedMeta({
            classNum: data.classNum,
            medium: data.medium,
            date: data.date,
          });
        } else {
          setCodeNotFound(true);
        }
        setResolvingCode(false);
      })
      .catch(() => {
        if (!active) return;
        setCodeNotFound(true);
        setResolvingCode(false);
      });
    return () => {
      active = false;
    };
  }, [c, retryTick]);

  // Clean up any guest quiz data when the visitor navigates away
  useEffect(() => {
    return () => {
      if (resolvedId) {
        clearLocalQuizData(resolvedId);
      }
      sessionStorage.removeItem("mcq_guest_student_name");
    };
  }, [resolvedId]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100">
      {/* Clean Public Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Logo & Platform Name */}
          <a
            href="https://sgkbrainova.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 sm:gap-3 group min-w-0"
          >
            <img
              src={logoImg}
              alt="SGK Brainova"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl object-cover border border-indigo-200 dark:border-indigo-800 shadow-xs group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="min-w-0">
              <span className="text-[9px] sm:text-[10px] uppercase font-black tracking-widest text-indigo-600 dark:text-indigo-400 block leading-none truncate">
                SMART LEARNING WITH AI
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight block truncate">
                SGK BRAINOVA ACADEMY
              </span>
            </div>
          </a>

          {/* Official Portal Link */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <a
              href="https://sgkbrainova.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors"
            >
              <span>sgkbrainova.com</span>
              <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 py-4 sm:py-8 px-2 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        {resolvingCode ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <Loader2 className="w-10 h-10 animate-spin text-indigo-600" />
            <p className="text-slate-600 dark:text-slate-400 font-semibold text-sm sm:text-base">
              MCQ स्वाध्याय लोड होत आहे...
            </p>
          </div>
        ) : codeNotFound ? (
          <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 max-w-md mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 dark:bg-rose-950 text-rose-600 flex items-center justify-center mx-auto mb-4 font-bold text-2xl">
              ✕
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              स्वाध्याय सापडला नाही
            </h3>
            <p className="text-sm text-slate-500 mt-2">
              ही लिंक चुकीची आहे किंवा स्वाध्याय काढून टाकला गेला असावा.
            </p>
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="mt-5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow cursor-pointer"
            >
              पुन्हा प्रयत्न करा (Retry)
            </button>
          </div>
        ) : (
          <MCQHomeworkSection
            initialQuizId={resolvedId}
            defaultRole="user"
            userName="विद्यार्थी"
            sharedTeacherName={resolvedTeacher}
            sharedSchoolName={resolvedSchool}
            fallbackMeta={resolvedMeta}
          />
        )}
      </main>

      {/* Minimal Public Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-xs text-slate-500 bg-white dark:bg-slate-900">
        <p>
          © 2026 SGK Brainova Digital Learning • अधिकृत संकेतस्थळ:{" "}
          <a
            href="https://sgkbrainova.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 hover:underline font-bold"
          >
            sgkbrainova.com
          </a>
        </p>
      </footer>
    </div>
  );
}
