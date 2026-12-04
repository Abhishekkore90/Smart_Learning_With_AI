import React from "react";
import { Check, CheckSquare, MessageSquare, Users, UserCheck } from "lucide-react";
import {
  MIDDLE_ACTIVITY_APPROACHES,
  MIDDLE_SELF_REFLECTION_QUESTIONS,
  MIDDLE_REFLECTION_SCALE_OPTIONS,
  MIDDLE_SELF_PROGRESS_GRID,
  MIDDLE_PEER_QUESTIONS,
  MIDDLE_4_SCALE_OPTIONS,
  MIDDLE_PEER_PROGRESS_GRID,
  MIDDLE_TEACHER_STRENGTHS,
  MIDDLE_TEACHER_BARRIERS,
} from "../data/middleHpcData";
import { HpcAreaAssessment } from "../types/hpc";

interface MiddleAssessmentSectionProps {
  currentAssessment: HpcAreaAssessment;
  updateCurrentAssessment: (patch: Partial<HpcAreaAssessment>) => void;
}

export function MiddleAssessmentSection({
  currentAssessment,
  updateCurrentAssessment,
}: MiddleAssessmentSectionProps) {
  const selfRef = currentAssessment.middleSelfReflection || {};
  const peerFb = currentAssessment.middlePeerFeedback || {};
  const teacherFb = currentAssessment.middleTeacherFeedback || {};

  const toggleArr = (arr: string[] = [], item: string) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  return (
    <div className="space-y-5 mt-4">
      {/* 1. उपक्रमाचा दृष्टिकोन */}
      <div className="p-4 rounded-2xl border border-orange-200 bg-orange-50/40 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-black text-orange-900">
          <CheckSquare className="size-4 text-orange-600" />
          <span>उपक्रमाचा दृष्टिकोन (लागू असलेल्या सर्वांवर क्लिक करा)</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {MIDDLE_ACTIVITY_APPROACHES.map((ap) => {
            const active = (currentAssessment.activityApproaches || []).includes(ap);
            return (
              <button
                key={ap}
                type="button"
                onClick={() =>
                  updateCurrentAssessment({
                    activityApproaches: toggleArr(currentAssessment.activityApproaches, ap),
                  })
                }
                className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                  active
                    ? "bg-orange-600 text-white border-orange-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-orange-50"
                }`}
              >
                {ap}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <input
            type="text"
            value={currentAssessment.activityApproachesOther || ""}
            onChange={(e) => updateCurrentAssessment({ activityApproachesOther: e.target.value })}
            placeholder="इतर दृष्टिकोन (असल्यास लिहा)..."
            className="w-full rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={currentAssessment.assessmentPlan || ""}
            onChange={(e) => updateCurrentAssessment({ assessmentPlan: e.target.value })}
            placeholder="मूल्यमापन (Assessment Plan)..."
            className="w-full rounded-lg border border-orange-200 bg-white px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* 2. विद्यार्थ्याचे स्वयं-चिंतन + माझे प्रगती कोष्टक */}
      <div className="p-4 rounded-2xl border border-amber-200 bg-white space-y-4">
        <div className="flex items-center gap-2 text-sm font-black text-amber-900">
          <UserCheck className="size-4 text-amber-600" />
          <span>विद्यार्थ्याचे स्वयं-चिंतन व माझे प्रगती कोष्टक (१८ विधाने)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MIDDLE_SELF_REFLECTION_QUESTIONS.map((q) => (
            <div key={q.id} className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
              <div className="text-xs font-bold text-slate-800">{q.text}</div>
              <div className="flex flex-wrap gap-1.5">
                {MIDDLE_REFLECTION_SCALE_OPTIONS.map((opt) => {
                  const sel = selfRef.answers?.[q.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateCurrentAssessment({
                          middleSelfReflection: {
                            ...selfRef,
                            answers: { ...(selfRef.answers || {}), [q.id]: opt.value },
                          },
                        })
                      }
                      className={`px-2 py-1 rounded text-[11px] font-bold border ${
                        sel
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              { key: "awareness", title: "जाणीवजागृती", items: MIDDLE_SELF_PROGRESS_GRID.awareness },
              { key: "sensitivity", title: "संवेदनशीलता", items: MIDDLE_SELF_PROGRESS_GRID.sensitivity },
              { key: "creativity", title: "सर्जनशीलता", items: MIDDLE_SELF_PROGRESS_GRID.creativity },
            ] as const
          ).map((col) => (
            <div key={col.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-left">
              <div className="text-xs font-black text-slate-800 pb-1 border-b border-slate-200/80">{col.title}</div>
              <div className="space-y-1.5">
                {col.items.map((item) => {
                  const checked = (selfRef.gridChecked || []).includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        updateCurrentAssessment({
                          middleSelfReflection: {
                            ...selfRef,
                            gridChecked: toggleArr(selfRef.gridChecked, item.id),
                          },
                        })
                      }
                      className={`w-full flex items-start gap-2.5 text-left text-xs leading-snug p-1.5 rounded-lg transition-colors cursor-pointer ${
                        checked
                          ? "bg-orange-50 text-slate-900 font-semibold"
                          : "text-slate-700 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`mt-0.5 size-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                          checked
                            ? "bg-orange-600 border-orange-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {checked && <Check className="size-3 stroke-[3]" />}
                      </span>
                      <span className="flex-1 text-left">{item.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <input
            type="text"
            value={selfRef.learnedText || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleSelfReflection: { ...selfRef, learnedText: e.target.value },
              })
            }
            placeholder="हा उपक्रम केल्याने मी शिकलो/शिकले..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={selfRef.mostInteresting || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleSelfReflection: { ...selfRef, mostInteresting: e.target.value },
              })
            }
            placeholder="सर्वात रंजक गोष्ट..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={selfRef.needPracticeIn || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleSelfReflection: { ...selfRef, needPracticeIn: e.target.value },
              })
            }
            placeholder="कशाचा सराव करण्याची गरज आहे..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={selfRef.needHelpIn || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleSelfReflection: { ...selfRef, needHelpIn: e.target.value },
              })
            }
            placeholder="कशामध्ये मदतीची गरज आहे..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* 3. सहाध्यायी अभिप्राय */}
      <div className="p-4 rounded-2xl border border-sky-200 bg-white space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-sky-900">
          <Users className="size-4 text-sky-600" />
          <span>सहाध्यायी अभिप्राय व प्रगती कोष्टक</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={peerFb.myName || ""}
            onChange={(e) =>
              updateCurrentAssessment({ middlePeerFeedback: { ...peerFb, myName: e.target.value } })
            }
            placeholder="सहाध्यायाचे नाव (अभिप्राय देणारा मित्र/मैत्रीण)"
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          {MIDDLE_PEER_QUESTIONS.map((q) => (
            <div key={q.id} className="p-2.5 rounded-xl bg-sky-50/60 border border-sky-200 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-800">{q.text}</div>
              <div className="flex flex-wrap gap-1.5">
                {MIDDLE_4_SCALE_OPTIONS.map((opt) => {
                  const sel = peerFb.answers?.[q.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateCurrentAssessment({
                          middlePeerFeedback: {
                            ...peerFb,
                            answers: { ...(peerFb.answers || {}), [q.id]: opt.value },
                          },
                        })
                      }
                      className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                        sel
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              { key: "awareness", title: "जाणीवजागृती", items: MIDDLE_PEER_PROGRESS_GRID.awareness },
              { key: "sensitivity", title: "संवेदनशीलता", items: MIDDLE_PEER_PROGRESS_GRID.sensitivity },
              { key: "creativity", title: "सर्जनशीलता", items: MIDDLE_PEER_PROGRESS_GRID.creativity },
            ] as const
          ).map((col) => (
            <div key={col.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2 text-left">
              <div className="text-xs font-black text-slate-800 pb-1 border-b border-slate-200/80">{col.title}</div>
              <div className="space-y-1.5">
                {col.items.map((item) => {
                  const checked = (peerFb.gridChecked || []).includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        updateCurrentAssessment({
                          middlePeerFeedback: {
                            ...peerFb,
                            gridChecked: toggleArr(peerFb.gridChecked, item.id),
                          },
                        })
                      }
                      className={`w-full flex items-start gap-2.5 text-left text-xs leading-snug p-1.5 rounded-lg transition-colors cursor-pointer ${
                        checked
                          ? "bg-sky-50 text-slate-900 font-semibold"
                          : "text-slate-700 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`mt-0.5 size-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                          checked
                            ? "bg-sky-600 border-sky-600 text-white"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {checked && <Check className="size-3 stroke-[3]" />}
                      </span>
                      <span className="flex-1 text-left">{item.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <input
            type="text"
            value={peerFb.needPracticeIn || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middlePeerFeedback: { ...peerFb, needPracticeIn: e.target.value },
              })
            }
            placeholder="माझ्या सहाध्यायाला याचा सराव करण्याची गरज आहे..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={peerFb.needHelpIn || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middlePeerFeedback: { ...peerFb, needHelpIn: e.target.value },
              })
            }
            placeholder="माझ्या सहाध्यायाला यामध्ये मदतीची गरज आहे..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* 4. शिक्षकांचा अभिप्राय — बलस्थाने व यशातील अडथळे */}
      <div className="p-4 rounded-2xl border border-emerald-200 bg-white space-y-3">
        <div className="flex items-center gap-2 text-sm font-black text-emerald-900">
          <MessageSquare className="size-4 text-emerald-600" />
          <span>शिक्षकांचा अभिप्राय — बलस्थाने व यशातील अडथळे</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700">बलस्थाने :</div>
            <div className="flex flex-wrap gap-1.5">
              {MIDDLE_TEACHER_STRENGTHS.map((st) => {
                const active = (teacherFb.strengths || []).includes(st);
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      updateCurrentAssessment({
                        middleTeacherFeedback: {
                          ...teacherFb,
                          strengths: toggleArr(teacherFb.strengths, st),
                        },
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={teacherFb.strengthsOther || ""}
              onChange={(e) =>
                updateCurrentAssessment({
                  middleTeacherFeedback: { ...teacherFb, strengthsOther: e.target.value },
                })
              }
              placeholder="इतर बलस्थाने (असल्यास)..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs mt-1.5"
            />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-700">यशातील अडथळे :</div>
            <div className="flex flex-wrap gap-1.5">
              {MIDDLE_TEACHER_BARRIERS.map((br) => {
                const active = (teacherFb.barriers || []).includes(br);
                return (
                  <button
                    key={br}
                    type="button"
                    onClick={() =>
                      updateCurrentAssessment({
                        middleTeacherFeedback: {
                          ...teacherFb,
                          barriers: toggleArr(teacherFb.barriers, br),
                        },
                      })
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      active
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {br}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={teacherFb.barriersOther || ""}
              onChange={(e) =>
                updateCurrentAssessment({
                  middleTeacherFeedback: { ...teacherFb, barriersOther: e.target.value },
                })
              }
              placeholder="इतर अडथळे (असल्यास)..."
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs mt-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            value={teacherFb.howToHelp || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleTeacherFeedback: { ...teacherFb, howToHelp: e.target.value },
              })
            }
            placeholder="विद्यार्थ्याला पुढे प्रगती करण्यासाठी मी कशी मदत करू शकतो/शकते?"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={teacherFb.observations || ""}
            onChange={(e) =>
              updateCurrentAssessment({
                middleTeacherFeedback: { ...teacherFb, observations: e.target.value },
              })
            }
            placeholder="शिक्षकांची निरीक्षणे व शिफारशी..."
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
