import React from "react";
import {
  BookOpen,
  Check,
  Award,
  MessageSquare,
  Smile,
  Lightbulb,
  Zap,
  Target,
  Layers,
} from "lucide-react";
import { HpcAreaAssessment } from "../types/hpc";
import { HpcAreaDefinition } from "../data/hpcCurricularGoals";
import {
  PREP_SUBJECT_TEMPLATES,
  PREP_SELF_ASSESSMENT_QUESTIONS,
  PREP_THREE_SCALE_OPTIONS,
  PREP_ART_SUBDOMAINS,
} from "../data/preparatoryHpcData";
import { toast } from "sonner";

interface PreparatoryAssessmentSectionProps {
  currentArea: HpcAreaDefinition;
  currentAssessment: HpcAreaAssessment;
  updateCurrentAssessment: (patch: Partial<HpcAreaAssessment>) => void;
}

const LEVELS = [
  { key: "beginner" as const, label: "प्रारंभिक" },
  { key: "proficient" as const, label: "प्रवीण" },
  { key: "advanced" as const, label: "प्रगत" },
];

const DIMENSIONS = [
  { key: "awareness" as const, field: "awarenessLevel" as const, label: "जाणीवजागृती" },
  { key: "sensitivity" as const, field: "sensitivityLevel" as const, label: "संवेदनशीलता" },
  { key: "creativity" as const, field: "creativityLevel" as const, label: "सर्जनशीलता" },
];

export function PreparatoryStandardNote({ areaId }: { areaId: string }) {
  if (areaId !== "prep_arts" && areaId !== "prep_pe") return null;
  return (
    <div className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/60 text-xs text-amber-950 space-y-1">
      <p className="font-black">
        अध्ययन मानक १ व २ :{" "}
        {areaId === "prep_arts"
          ? "कला शिक्षण (AE) — दृश्यकला (VA) / रंगभूमी (T) / संगीत (MU) / नृत्य व हालचाल (DM)"
          : "शारीरिक शिक्षण व कल्याण"}
      </p>
      <p className="text-[11px] font-medium text-amber-900 leading-relaxed">
        टीप: “अध्ययन मानक १ मध्ये या अभ्यासक्रम क्षेत्रासाठीची अभ्यासक्रमाची ध्येये व क्षमता यांचा संपूर्ण परिघ दिलेला आहे. कला किंवा शारीरिक शिक्षणासाठी आवश्यक संसाधने उपलब्ध करून देणे शक्य होताच सर्व शाळांनी हे साध्य करावे. अध्ययन मानक १ मध्ये अध्ययन मानक २ हा उपसंच समाविष्ट आहे; तो या NCF च्या अंमलबजावणीच्या सुरुवातीपासूनच सर्व शाळांनी साध्य करणे शक्य आहे व केले पाहिजे.” (NCFSE, २०२३, १.५.१, परिच्छेद क)
      </p>
    </div>
  );
}

export function PreparatoryTeacherMatrixAndChallenges({
  currentArea,
  currentAssessment,
  updateCurrentAssessment,
}: PreparatoryAssessmentSectionProps) {
  const template = PREP_SUBJECT_TEMPLATES[currentArea.id] || PREP_SUBJECT_TEMPLATES.prep_r1;
  return (
    <div className="space-y-4">
      {/* विद्यार्थ्याने कशी कामगिरी केली याचा विचार करा (शिक्षकांसाठी) */}
      <div className="p-4 sm:p-5 rounded-2xl border border-amber-200 bg-amber-50/30 space-y-3">
        <h5 className="text-xs sm:text-sm font-black text-amber-950 flex items-center gap-2">
          <Lightbulb className="size-4 text-amber-600" />
          <span>विद्यार्थ्याने कशी कामगिरी केली याचा विचार करा (शिक्षकांसाठी)</span>
        </h5>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200/80 space-y-2">
            <label className="block text-xs font-black text-rose-950">
              विद्यार्थ्याला कोणती आव्हाने आली ?
            </label>
            <textarea
              rows={3}
              value={currentAssessment.teacherChallenges || ""}
              onChange={(e) => updateCurrentAssessment({ teacherChallenges: e.target.value })}
              placeholder="उदा. काही संकल्पना समजण्यात अडचण आली..."
              className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
            />
            <div className="flex flex-wrap gap-1">
              {template.sampleChallenges.map((ch, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateCurrentAssessment({ teacherChallenges: ch })}
                  className="px-2 py-0.5 rounded-full bg-white hover:bg-rose-100 text-[10px] font-bold text-rose-800 border border-rose-200 cursor-pointer"
                >
                  + नमुना {i + 1}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2">
            <label className="block text-xs font-black text-emerald-950">
              ती आव्हाने कशी दूर केली गेली ?
            </label>
            <textarea
              rows={3}
              value={currentAssessment.teacherChallengesResolved || ""}
              onChange={(e) => updateCurrentAssessment({ teacherChallengesResolved: e.target.value })}
              placeholder="उदा. वैयक्तिक मार्गदर्शन व सरावातून मदत केली..."
              className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex flex-wrap gap-1">
              {template.sampleResolutions.map((res, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateCurrentAssessment({ teacherChallengesResolved: res })}
                  className="px-2 py-0.5 rounded-full bg-white hover:bg-emerald-100 text-[10px] font-bold text-emerald-800 border border-emerald-200 cursor-pointer"
                >
                  + उपाय {i + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PreparatorySelfAssessmentBlock({
  currentAssessment,
  updateCurrentAssessment,
}: Pick<PreparatoryAssessmentSectionProps, "currentAssessment" | "updateCurrentAssessment">) {
  const prepSelf = currentAssessment.prepSelfAssessment || {};
  const setSelfAns = (qId: string, val: "yes" | "no" | "dont_know") => {
    updateCurrentAssessment({
      prepSelfAssessment: {
        ...prepSelf,
        [qId]: val,
      },
    });
  };

  return (
    <div className="p-4 sm:p-5 rounded-[28px] border border-orange-200/90 bg-white space-y-4 shadow-xs">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="size-7 rounded-full bg-orange-500 text-white text-xs font-black flex items-center justify-center shadow-xs">
            १
          </span>
          <div>
            <span className="text-xs sm:text-sm font-black text-slate-800 block">
              स्वयं-मूल्यमापन (तुम्ही नुकत्याच पूर्ण केलेल्या उपक्रमाबद्दल)
            </span>
            <span className="text-[11px] text-slate-500 font-semibold">
              प्रत्येक विधानासाठी इमोजी निवडा (हो / नाही / माहीत नाही)
            </span>
          </div>
        </div>
      </div>

      <div className="divide-y divide-orange-100 border border-orange-100 rounded-2xl overflow-hidden">
        {PREP_SELF_ASSESSMENT_QUESTIONS.map((q, idx) => {
          const val = prepSelf[q.id];
          return (
            <div
              key={q.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-white hover:bg-orange-50/30 transition-colors"
            >
              <span className="text-xs font-bold text-slate-800">
                {idx + 1}. {q.text}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {PREP_THREE_SCALE_OPTIONS.map((opt) => {
                  const active = val === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSelfAns(q.id, opt.value)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                        active
                          ? opt.value === "yes"
                            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                            : opt.value === "no"
                            ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                            : "bg-amber-500 text-white border-amber-500 shadow-xs"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <span>{opt.value === "yes" ? "😊" : opt.value === "no" ? "😐" : "❓"}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PreparatoryAssessmentSection({
  currentArea,
  currentAssessment,
  updateCurrentAssessment,
}: PreparatoryAssessmentSectionProps) {
  const template = PREP_SUBJECT_TEMPLATES[currentArea.id] || PREP_SUBJECT_TEMPLATES.prep_r1;

  // Toggle helper for Payabhut-style multi-select arrays
  const toggleTextSelection = (
    currentText: string | undefined,
    item: string,
    field: "learningOutcomeNotes" | "activity1Outcome" | "activity1Title" | "assessmentPlan"
  ) => {
    const lines = (currentText || "")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = lines.includes(item);
    const next = exists ? lines.filter((l) => l !== item) : [...lines, item];
    updateCurrentAssessment({ [field]: next.join("\n") });
  };

  const isItemSelected = (currentText: string | undefined, item: string) => {
    return (currentText || "").includes(item);
  };

  const handleQuickFill = () => {
    updateCurrentAssessment({
      learningOutcomeNotes: [
        template.goalsOptions[0],
        template.competenciesOptions[0],
      ]
        .filter(Boolean)
        .join("\n"),
      activity1Outcome: template.learningOutcomesOptions[0] || template.defaultLearningOutcome,
      activity1Title: template.activitiesOptions[0] || template.defaultActivity,
      assessmentPlan: template.assessmentMethodsOptions[0] || template.defaultAssessmentPlan,
      rubricDescriptions: template.rubrics,
      awarenessLevel: currentAssessment.awarenessLevel || "proficient",
      sensitivityLevel: currentAssessment.sensitivityLevel || "proficient",
      creativityLevel: currentAssessment.creativityLevel || "proficient",
      threeSixty: {
        ...(currentAssessment.threeSixty || {
          selfAssessment: {},
          peerAssessment: {},
          parentFeedback: {},
          teacherRemarks: { observation: "" },
        }),
        teacherRemarks: {
          ...(currentAssessment.threeSixty?.teacherRemarks || { observation: "" }),
          observation:
            currentAssessment.threeSixty?.teacherRemarks?.observation ||
            template.sampleObservations[0] ||
            "",
        },
      },
    });
    toast.success(`${currentArea.nameMarathi} साठी नमुना आराखडा व रुब्रिक भरले गेले!`);
  };

  const setRubricDesc = (
    dim: "awareness" | "sensitivity" | "creativity",
    lvl: "beginner" | "proficient" | "advanced",
    val: string
  ) => {
    const prev = currentAssessment.rubricDescriptions || {};
    updateCurrentAssessment({
      rubricDescriptions: {
        ...prev,
        [dim]: {
          ...(prev[dim] || template.rubrics[dim]),
          [lvl]: val,
        },
      },
    });
  };

  const setSelfAnswer = (qId: string, val: "yes" | "no" | "dont_know" | "") => {
    updateCurrentAssessment({
      prepSelfAssessment: {
        ...(currentAssessment.prepSelfAssessment || {}),
        [qId]: val,
      },
    });
  };

  const fillAllSelfYes = () => {
    const next: Record<string, "yes" | "no" | "dont_know" | ""> = {};
    PREP_SELF_ASSESSMENT_QUESTIONS.forEach((q) => {
      next[q.id] = "yes";
    });
    updateCurrentAssessment({ prepSelfAssessment: next });
  };

  const teacherObs = currentAssessment.threeSixty?.teacherRemarks?.observation || "";
  const setTeacherObs = (val: string) => {
    updateCurrentAssessment({
      threeSixty: {
        ...(currentAssessment.threeSixty || {
          selfAssessment: {},
          peerAssessment: {},
          parentFeedback: {},
          teacherRemarks: { observation: "" },
        }),
        teacherRemarks: {
          ...(currentAssessment.threeSixty?.teacherRemarks || { observation: "" }),
          observation: val,
        },
      },
    });
  };

  return (
    <div className="space-y-8">
      {/* Quick-Fill Banner (Just like Payabhut Sthar convenience) */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm font-black text-orange-950">
            सोपा आराखडा: खालील पर्यायांवर क्लिक करून निवडा किंवा १-क्लिकने नमुना भरा
          </p>
          <p className="text-[11px] font-semibold text-orange-800">
            निवडलेले पर्याय आपोआप खालील रकान्यांत जमा होतात — हवे असल्यास तुम्ही त्यात बदलही करू शकता.
          </p>
        </div>
        <button
          type="button"
          onClick={handleQuickFill}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black shadow-xs cursor-pointer shrink-0"
        >
          <Zap className="size-3.5" />
          <span>१-क्लिक नमुना भरा</span>
        </button>
      </div>

      {/* =====================================================================
          १. अभ्यासक्रमाची ध्येये व क्षमता (Payabhut-Style Checkboxes)
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span className="size-6 rounded-full bg-indigo-600 text-white text-xs flex items-center justify-center">
              १
            </span>
            <BookOpen className="size-4 text-indigo-600" />
            <span>अभ्यासक्रमाची ध्येये व क्षमता (एक किंवा अधिक निवडता येतील)</span>
          </h4>
        </div>

        {currentArea.id === "prep_arts" && (
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <label className="block text-xs font-black text-amber-950 mb-2">
              कला शिक्षण उपप्रकार निवडा:
            </label>
            <div className="flex flex-wrap gap-2">
              {PREP_ART_SUBDOMAINS.map((sub) => {
                const active = currentAssessment.artSubDomain === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => updateCurrentAssessment({ artSubDomain: active ? "" : sub })}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-orange-600 text-white border-orange-600 shadow-xs"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-orange-50"
                    }`}
                  >
                    {sub}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-xs font-black text-slate-700">अभ्यासक्रमाची ध्येये (Goals):</p>
            {template.goalsOptions.map((g) => {
              const selected = isItemSelected(currentAssessment.learningOutcomeNotes, g);
              return (
                <div
                  key={g}
                  onClick={() => toggleTextSelection(currentAssessment.learningOutcomeNotes, g, "learningOutcomeNotes")}
                  className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-2.5 ${
                    selected
                      ? "bg-indigo-50/80 border-indigo-500 shadow-2xs"
                      : "bg-slate-50/60 hover:bg-slate-100 border-slate-200"
                  }`}
                >
                  <div
                    className={`mt-0.5 size-4 rounded border flex items-center justify-center shrink-0 ${
                      selected ? "bg-indigo-600 border-indigo-600 text-white" : "bg-white border-slate-300"
                    }`}
                  >
                    {selected && <Check className="size-3 stroke-[3]" />}
                  </div>
                  <span className="text-xs font-bold text-slate-800">{g}</span>
                </div>
              );
            })}
          </div>

          <div className="space-y-2">
            <p className="text-xs font-black text-slate-700">क्षमता (Competencies):</p>
            {template.competenciesOptions.map((c) => {
              const selected = isItemSelected(currentAssessment.learningOutcomeNotes, c);
              return (
                <div
                  key={c}
                  onClick={() => toggleTextSelection(currentAssessment.learningOutcomeNotes, c, "learningOutcomeNotes")}
                  className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-start gap-2.5 ${
                    selected
                      ? "bg-teal-50/80 border-teal-500 shadow-2xs"
                      : "bg-slate-50/60 hover:bg-slate-100 border-slate-200"
                  }`}
                >
                  <div
                    className={`mt-0.5 size-4 rounded border flex items-center justify-center shrink-0 ${
                      selected ? "bg-teal-600 border-teal-600 text-white" : "bg-white border-slate-300"
                    }`}
                  >
                    {selected && <Check className="size-3 stroke-[3]" />}
                  </div>
                  <span className="text-xs font-bold text-slate-800">{c}</span>
                </div>
              );
            })}
          </div>
        </div>

        <textarea
          rows={2}
          value={currentAssessment.learningOutcomeNotes || ""}
          onChange={(e) => updateCurrentAssessment({ learningOutcomeNotes: e.target.value })}
          placeholder="निवडलेली ध्येये व क्षमता येथे दिसतील (हवे असल्यास संपादित करा)..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500 bg-white"
        />
      </div>

      {/* =====================================================================
          २. अध्ययन निष्पत्ती, उपक्रम व मूल्यमापन (Payabhut-Style Selectable Cards)
      ===================================================================== */}
      <div className="space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span className="size-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">
              २
            </span>
            <Layers className="size-4 text-emerald-600" />
            <span>अध्ययन निष्पत्ती, उपक्रम व मूल्यमापन (रचनात्मक मूल्यमापन आराखडा)</span>
          </h4>
        </div>

        {(currentArea.id === "prep_arts" || currentArea.id === "prep_pe") && (
          <div className="p-3.5 rounded-2xl border border-amber-200 bg-amber-50/60 text-xs text-amber-950 space-y-1">
            <p className="font-black">
              अध्ययन मानक १ व २ :{" "}
              {currentArea.id === "prep_arts"
                ? "कला शिक्षण (AE) — दृश्यकला (VA) / रंगभूमी (T) / संगीत (MU) / नृत्य व हालचाल (DM)"
                : "शारीरिक शिक्षण व कल्याण"}
            </p>
            <p className="text-[11px] font-medium text-amber-900 leading-relaxed">
              टीप: “अध्ययन मानक १ मध्ये या अभ्यासक्रम क्षेत्रासाठीची अभ्यासक्रमाची ध्येये व क्षमता यांचा संपूर्ण परिघ दिलेला आहे. कला किंवा शारीरिक शिक्षणासाठी आवश्यक संसाधने उपलब्ध करून देणे शक्य होताच सर्व शाळांनी हे साध्य करावे. अध्ययन मानक १ मध्ये अध्ययन मानक २ हा उपसंच समाविष्ट आहे; तो या NCF च्या अंमलबजावणीच्या सुरुवातीपासूनच सर्व शाळांनी साध्य करणे शक्य आहे व केले पाहिजे.” (NCFSE, २०२३, १.५.१, परिच्छेद क)
            </p>
          </div>
        )}

        {/* अध्ययन निष्पत्ती */}
        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/40 space-y-3">
          <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <Target className="size-4 text-emerald-600" />
            <span>अध्ययन निष्पत्ती निवडा किंवा लिहा:</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {template.learningOutcomesOptions.map((lo) => {
              const selected = isItemSelected(currentAssessment.activity1Outcome, lo);
              return (
                <button
                  key={lo}
                  type="button"
                  onClick={() => toggleTextSelection(currentAssessment.activity1Outcome, lo, "activity1Outcome")}
                  className={`p-3 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-start gap-2 ${
                    selected
                      ? "bg-emerald-50 border-emerald-500 text-emerald-950 shadow-2xs"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-emerald-50/40"
                  }`}
                >
                  <div
                    className={`mt-0.5 size-4 rounded border flex items-center justify-center shrink-0 ${
                      selected ? "bg-emerald-600 border-emerald-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {selected && <Check className="size-3 stroke-[3]" />}
                  </div>
                  <span>{lo}</span>
                </button>
              );
            })}
          </div>
          <textarea
            rows={2}
            value={currentAssessment.activity1Outcome || ""}
            onChange={(e) => updateCurrentAssessment({ activity1Outcome: e.target.value })}
            placeholder={template.defaultLearningOutcome}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-800 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* उपक्रम व मूल्यमापन */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl border border-orange-200/80 bg-orange-50/20 space-y-3">
            <label className="block text-xs font-black text-orange-950">
              उपक्रम निवडा किंवा लिहा (Activity):
            </label>
            <div className="space-y-2">
              {template.activitiesOptions.map((act) => {
                const selected = isItemSelected(currentAssessment.activity1Title, act);
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() => toggleTextSelection(currentAssessment.activity1Title, act, "activity1Title")}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      selected
                        ? "bg-orange-100/80 border-orange-500 text-orange-950"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-orange-50"
                    }`}
                  >
                    <div
                      className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                        selected ? "bg-orange-600 border-orange-600 text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {selected && <Check className="size-3 stroke-[3]" />}
                    </div>
                    <span>{act}</span>
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              value={currentAssessment.activity1Title || ""}
              onChange={(e) => updateCurrentAssessment({ activity1Title: e.target.value })}
              placeholder={template.defaultActivity}
              className="w-full px-3.5 py-2 rounded-xl border border-orange-200 text-xs font-medium bg-white text-slate-800 focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="p-4 rounded-2xl border border-sky-200/80 bg-sky-50/20 space-y-3">
            <label className="block text-xs font-black text-sky-950">
              मूल्यमापन पद्धती निवडा किंवा लिहा (Assessment):
            </label>
            <div className="space-y-2">
              {template.assessmentMethodsOptions.map((m) => {
                const selected = isItemSelected(currentAssessment.assessmentPlan, m);
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleTextSelection(currentAssessment.assessmentPlan, m, "assessmentPlan")}
                    className={`w-full p-2.5 rounded-xl border text-left text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      selected
                        ? "bg-sky-100/80 border-sky-500 text-sky-950"
                        : "bg-white border-slate-200 text-slate-700 hover:bg-sky-50"
                    }`}
                  >
                    <div
                      className={`size-4 rounded border flex items-center justify-center shrink-0 ${
                        selected ? "bg-sky-600 border-sky-600 text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {selected && <Check className="size-3 stroke-[3]" />}
                    </div>
                    <span>{m}</span>
                  </button>
                );
              })}
            </div>
            <textarea
              rows={2}
              value={currentAssessment.assessmentPlan || ""}
              onChange={(e) => updateCurrentAssessment({ assessmentPlan: e.target.value })}
              placeholder={template.defaultAssessmentPlan}
              className="w-full px-3.5 py-2 rounded-xl border border-sky-200 text-xs font-medium bg-white text-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      </div>

      {/* =====================================================================
          ३. मूल्यमापन रुब्रिक व मुख्य कामगिरी स्तर वर्णके
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span className="size-6 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center">
              ३
            </span>
            <Award className="size-4 text-purple-600" />
            <span>मूल्यमापन रुब्रिक व कामगिरी स्तर (प्रारंभिक / प्रवीण / प्रगत)</span>
          </h4>
        </div>

        <div className="space-y-4">
          {DIMENSIONS.map((dim) => {
            const selectedLevel = currentAssessment[dim.field];
            return (
              <div
                key={dim.key}
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm font-black text-slate-900">क्षमता: {dim.label}</span>
                  <span className="text-xs font-bold text-indigo-700">
                    निवडलेला स्तर:{" "}
                    <b>
                      {selectedLevel === "beginner"
                        ? "प्रारंभिक"
                        : selectedLevel === "proficient"
                        ? "प्रवीण"
                        : selectedLevel === "advanced"
                        ? "प्रगत"
                        : "निवडला नाही"}
                    </b>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {LEVELS.map((lvl) => {
                    const isSelected = selectedLevel === lvl.key;
                    const desc =
                      currentAssessment.rubricDescriptions?.[dim.key]?.[lvl.key] ??
                      template.rubrics[dim.key][lvl.key];

                    return (
                      <div
                        key={lvl.key}
                        onClick={() => updateCurrentAssessment({ [dim.field]: lvl.key })}
                        className={`p-3.5 rounded-xl border-2 transition-all cursor-pointer space-y-2 ${
                          isSelected
                            ? "bg-white border-indigo-600 shadow-md ring-2 ring-indigo-100"
                            : "bg-white/90 border-slate-200 hover:border-indigo-300"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-900">{lvl.label}</span>
                          <div
                            className={`size-5 rounded-full border flex items-center justify-center ${
                              isSelected
                                ? "bg-indigo-600 border-indigo-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {isSelected && <Check className="size-3 stroke-[3]" />}
                          </div>
                        </div>
                        <textarea
                          rows={2}
                          value={desc}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setRubricDesc(dim.key, lvl.key, e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-medium text-slate-700 bg-slate-50/60 focus:outline-none focus:border-indigo-500 resize-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* शिक्षकांचा अभिप्राय — मुख्य कामगिरी स्तर वर्णके (PDF Page 15 Matrix) */}
        <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h5 className="text-xs font-black text-indigo-950">
              शिक्षकांचा अभिप्राय — मुख्य कामगिरी स्तर वर्णके (प्रत्येक क्षमतेचा स्तर दर्शवण्यासाठी ✔ निवडा)
            </h5>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse bg-white rounded-xl overflow-hidden border border-indigo-100">
              <thead>
                <tr className="bg-indigo-100/70 text-indigo-950">
                  <th className="text-left px-3 py-2 font-black border-b border-indigo-100">क्षमता</th>
                  {LEVELS.map((lvl) => (
                    <th key={lvl.key} className="text-center px-3 py-2 font-black border-b border-indigo-100">
                      {lvl.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DIMENSIONS.map((dim) => {
                  const selectedLevel = currentAssessment[dim.field];
                  return (
                    <tr key={dim.key} className="border-b last:border-b-0 border-slate-100">
                      <td className="px-3 py-2 font-bold text-slate-800">{dim.label}</td>
                      {LEVELS.map((lvl) => {
                        const isSelected = selectedLevel === lvl.key;
                        return (
                          <td key={lvl.key} className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => updateCurrentAssessment({ [dim.field]: lvl.key })}
                              className={`inline-flex items-center justify-center size-7 rounded-lg border text-xs font-black transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                                  : "bg-slate-50 border-slate-300 text-slate-400 hover:border-indigo-400"
                              }`}
                            >
                              {isSelected ? "✔" : ""}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ४. निरीक्षण नोंदी + आव्हाने व ती कशी दूर केली गेली ?
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span className="size-6 rounded-full bg-teal-600 text-white text-xs flex items-center justify-center">
              ४
            </span>
            <MessageSquare className="size-4 text-teal-600" />
            <span>निरीक्षण नोंदी व विद्यार्थ्याने कशी कामगिरी केली याचा विचार करा</span>
          </h4>
        </div>

        <div className="p-5 rounded-2xl border border-emerald-200/90 bg-white space-y-5">
          <div>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-1.5">
              <label className="text-xs font-black text-slate-800">निरीक्षण नोंदी</label>
              <div className="flex flex-wrap gap-1.5">
                {template.sampleObservations.map((obs, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setTeacherObs(obs)}
                    className="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[11px] font-bold text-emerald-800 border border-emerald-200 cursor-pointer"
                  >
                    + नमुना नोंद {i + 1}
                  </button>
                ))}
              </div>
            </div>
            <textarea
              rows={2}
              value={teacherObs}
              onChange={(e) => setTeacherObs(e.target.value)}
              placeholder="विद्यार्थ्याच्या उपक्रमातील कामगिरीबाबत शिक्षकांची निरीक्षण नोंद..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-2">
              <label className="block text-xs font-black text-rose-950">
                विद्यार्थ्याला कोणती आव्हाने आली ?
              </label>
              <textarea
                rows={2}
                value={currentAssessment.teacherChallenges || ""}
                onChange={(e) => updateCurrentAssessment({ teacherChallenges: e.target.value })}
                placeholder="उदा. काही संकल्पना समजण्यात अडचण आली..."
                className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-rose-500"
              />
              <div className="flex flex-wrap gap-1">
                {template.sampleChallenges.map((ch, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => updateCurrentAssessment({ teacherChallenges: ch })}
                    className="px-2 py-0.5 rounded-full bg-white hover:bg-rose-100 text-[10px] font-bold text-rose-800 border border-rose-200 cursor-pointer"
                  >
                    + नमुना {i + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-sky-50/50 border border-sky-200/80 space-y-2">
              <label className="block text-xs font-black text-sky-950 flex items-center gap-1.5">
                <Lightbulb className="size-3.5 text-sky-600" />
                <span>ती आव्हाने कशी दूर केली गेली ?</span>
              </label>
              <textarea
                rows={2}
                value={currentAssessment.teacherChallengesResolved || ""}
                onChange={(e) =>
                  updateCurrentAssessment({ teacherChallengesResolved: e.target.value })
                }
                placeholder="उदा. प्रत्यक्ष कृती व गटकार्यातून सराव करून घेतला..."
                className="w-full px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-sky-500"
              />
              <div className="flex flex-wrap gap-1">
                {template.sampleResolutions.map((res, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => updateCurrentAssessment({ teacherChallengesResolved: res })}
                    className="px-2 py-0.5 rounded-full bg-white hover:bg-sky-100 text-[10px] font-bold text-sky-800 border border-sky-200 cursor-pointer"
                  >
                    + उपाय {i + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ५. स्वयं-मूल्यमापन (८ विधाने — PDF पान १२)
      ===================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span className="size-6 rounded-full bg-amber-500 text-white text-xs flex items-center justify-center">
              ५
            </span>
            <Smile className="size-4 text-amber-600" />
            <span>स्वयं-मूल्यमापन (तुम्ही नुकत्याच पूर्ण केलेल्या उपक्रमाबद्दल)</span>
          </h4>
          <button
            type="button"
            onClick={fillAllSelfYes}
            className="px-3.5 py-1.5 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-black cursor-pointer"
          >
            ✓ सर्व 'हो' निवडा
          </button>
        </div>

        <div className="p-5 rounded-2xl border border-amber-200/90 bg-white divide-y divide-slate-100">
          {PREP_SELF_ASSESSMENT_QUESTIONS.map((q, idx) => {
            const val = currentAssessment.prepSelfAssessment?.[q.id] || "";
            return (
              <div
                key={q.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <span className="text-xs sm:text-sm font-bold text-slate-800">
                  {idx + 1}. {q.text}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {PREP_THREE_SCALE_OPTIONS.map((opt) => {
                    const active = val === opt.value;
                    const activeCls =
                      opt.value === "yes"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : opt.value === "no"
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-slate-600 text-white border-slate-600";
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setSelfAnswer(q.id, active ? "" : opt.value)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? `${activeCls} font-black shadow-xs`
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* शिक्षकांचा अभिप्राय — मुख्य कामगिरी स्तर वर्णके (PDF Page 15 Matrix) */}
        <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h5 className="text-xs font-black text-indigo-950">
              शिक्षकांचा अभिप्राय — मुख्य कामगिरी स्तर वर्णके (प्रत्येक क्षमतेचा स्तर दर्शवण्यासाठी ✔ निवडा)
            </h5>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse bg-white rounded-xl overflow-hidden border border-indigo-100">
              <thead>
                <tr className="bg-indigo-100/70 text-indigo-950">
                  <th className="text-left px-3 py-2 font-black border-b border-indigo-100">क्षमता</th>
                  {LEVELS.map((lvl) => (
                    <th key={lvl.key} className="text-center px-3 py-2 font-black border-b border-indigo-100">
                      {lvl.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DIMENSIONS.map((dim) => {
                  const selectedLevel = currentAssessment[dim.field];
                  return (
                    <tr key={dim.key} className="border-b last:border-b-0 border-slate-100">
                      <td className="px-3 py-2 font-bold text-slate-800">{dim.label}</td>
                      {LEVELS.map((lvl) => {
                        const isSelected = selectedLevel === lvl.key;
                        return (
                          <td key={lvl.key} className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => updateCurrentAssessment({ [dim.field]: lvl.key })}
                              className={`inline-flex items-center justify-center size-7 rounded-lg border text-xs font-black transition-all cursor-pointer ${
                                isSelected
                                  ? "bg-indigo-600 border-indigo-600 text-white shadow-xs"
                                  : "bg-slate-50 border-slate-300 text-slate-400 hover:border-indigo-400"
                              }`}
                            >
                              {isSelected ? "✔" : ""}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
