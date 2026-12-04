import React from "react";
import { Sparkles, Target, Users, Compass, BookOpen } from "lucide-react";
import {
  MIDDLE_4_SCALE_OPTIONS,
  MIDDLE_ABOUT_ME_PROMPTS,
  MIDDLE_HOME_RESOURCES,
  MIDDLE_PARENT_UNDERSTANDING_QUESTIONS,
  MIDDLE_PARENT_HELP_AREAS,
} from "../data/middleHpcData";
import { HpcStudentProfile } from "../types/hpc";

interface MiddlePartAExtrasProps {
  profileData: Partial<HpcStudentProfile>;
  onChange: (patch: Partial<HpcStudentProfile>) => void;
}

export function MiddlePartAExtras({ profileData, onChange }: MiddlePartAExtrasProps) {
  const aboutMe = profileData.middleAboutMe || {};
  const goals = profileData.middleGoals || {};
  const learning = profileData.middleLearning || {};
  const ambition = profileData.middleAmbition || {};
  const parentDetails = profileData.middleParentDetails || {};

  const toggleArrayItem = (arr: string[] = [], item: string) =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  return (
    <div className="space-y-6">
      {/* भाग अ (२): माझ्याबद्दल सर्व काही! */}
      <section className="bg-white border border-amber-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-amber-800 font-black text-sm">
          <Sparkles className="size-4 text-amber-600" />
          <span>भाग अ (२) — माझ्याबद्दल सर्व काही!</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MIDDLE_ABOUT_ME_PROMPTS.map((p) => (
            <div key={p.key} className="space-y-1">
              <label className="text-xs font-bold text-slate-600">
                {p.prefix} ___ {p.suffix}
              </label>
              <input
                type="text"
                value={(aboutMe as any)[p.key] || ""}
                onChange={(e) =>
                  onChange({
                    middleAboutMe: { ...aboutMe, [p.key]: e.target.value },
                  })
                }
                placeholder="उत्तर लिहा..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:border-orange-400"
              />
            </div>
          ))}
        </div>
      </section>

      {/* माझे ध्येय निश्चिती */}
      <section className="bg-white border border-orange-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-orange-800 font-black text-sm">
          <Target className="size-4 text-orange-600" />
          <span>माझे ध्येय निश्चिती (शैक्षणिक व वैयक्तिक ध्येय)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2.5">
            <div className="text-xs font-black text-sky-900">माझे शैक्षणिक ध्येय</div>
            <input
              type="text"
              value={goals.academicGoal || ""}
              onChange={(e) => onChange({ middleGoals: { ...goals, academicGoal: e.target.value } })}
              placeholder="शैक्षणिक ध्येय लिहा..."
              className="w-full rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              value={goals.academicWhy || ""}
              onChange={(e) => onChange({ middleGoals: { ...goals, academicWhy: e.target.value } })}
              placeholder="हे ध्येय महत्त्वाचे का आहे?"
              className="w-full rounded-lg border border-sky-200 bg-white px-3 py-1.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((i) => (
                <input
                  key={i}
                  type="text"
                  value={goals.academicSteps?.[i] || ""}
                  onChange={(e) => {
                    const next = [...(goals.academicSteps || ["", ""])];
                    next[i] = e.target.value;
                    onChange({ middleGoals: { ...goals, academicSteps: next } });
                  }}
                  placeholder={`पायरी ${i + 1}`}
                  className="w-full rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs"
                />
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-fuchsia-50/70 border border-fuchsia-200 space-y-2.5">
            <div className="text-xs font-black text-fuchsia-900">माझे वैयक्तिक ध्येय</div>
            <input
              type="text"
              value={goals.personalGoal || ""}
              onChange={(e) => onChange({ middleGoals: { ...goals, personalGoal: e.target.value } })}
              placeholder="वैयक्तिक ध्येय लिहा..."
              className="w-full rounded-lg border border-fuchsia-200 bg-white px-3 py-1.5 text-sm"
            />
            <input
              type="text"
              value={goals.personalWhy || ""}
              onChange={(e) => onChange({ middleGoals: { ...goals, personalWhy: e.target.value } })}
              placeholder="हे ध्येय महत्त्वाचे का आहे?"
              className="w-full rounded-lg border border-fuchsia-200 bg-white px-3 py-1.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((i) => (
                <input
                  key={i}
                  type="text"
                  value={goals.personalSteps?.[i] || ""}
                  onChange={(e) => {
                    const next = [...(goals.personalSteps || ["", ""])];
                    next[i] = e.target.value;
                    onChange({ middleGoals: { ...goals, personalSteps: next } });
                  }}
                  placeholder={`पायरी ${i + 1}`}
                  className="w-full rounded-lg border border-fuchsia-200 bg-white px-2.5 py-1.5 text-xs"
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* माझे शिकणे व शिक्षकांसाठी */}
      <section className="bg-white border border-sky-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-sky-800 font-black text-sm">
          <BookOpen className="size-4 text-sky-600" />
          <span>माझे शिकणे व माझ्या शिक्षकांसाठी</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700">शाळेत शिकलेल्या नवीन गोष्टी</div>
            {[0, 1, 2].map((i) => (
              <input
                key={i}
                type="text"
                value={learning.inSchool?.[i] || ""}
                onChange={(e) => {
                  const next = [...(learning.inSchool || ["", "", ""])];
                  next[i] = e.target.value;
                  onChange({ middleLearning: { ...learning, inSchool: next } });
                }}
                placeholder={`${i + 1}. शाळेत शिकलेली गोष्ट`}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            ))}
          </div>
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-700">शाळेबाहेर शिकलेल्या नवीन गोष्टी</div>
            {[0, 1, 2].map((i) => (
              <input
                key={i}
                type="text"
                value={learning.outOfSchool?.[i] || ""}
                onChange={(e) => {
                  const next = [...(learning.outOfSchool || ["", "", ""])];
                  next[i] = e.target.value;
                  onChange({ middleLearning: { ...learning, outOfSchool: next } });
                }}
                placeholder={`${i + 1}. शाळेबाहेर शिकलेली गोष्ट`}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <input
            type="text"
            value={learning.helpWanted || ""}
            onChange={(e) => onChange({ middleLearning: { ...learning, helpWanted: e.target.value } })}
            placeholder="शिक्षकांनी कशात मदत करावी असे वाटते..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={learning.teachersShouldKnow || ""}
            onChange={(e) => onChange({ middleLearning: { ...learning, teachersShouldKnow: e.target.value } })}
            placeholder="शिक्षकांना काय कळावे असे वाटते..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
      </section>

      {/* भाग अ (३): माझे महत्त्वाकांक्षा पत्रक */}
      <section className="bg-white border border-orange-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-orange-800 font-black text-sm">
          <Compass className="size-4 text-orange-600" />
          <span>भाग अ (३) — माझे महत्त्वाकांक्षा पत्रक</span>
        </div>
        <input
          type="text"
          value={ambition.ambition || ""}
          onChange={(e) => onChange({ middleAmbition: { ...ambition, ambition: e.target.value } })}
          placeholder="माझी महत्त्वाकांक्षा (उदा. डॉक्टर, शिक्षक, अभियंता...)"
          className="w-full rounded-xl border border-orange-200 px-3 py-2 text-sm font-semibold"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <textarea
            rows={2}
            value={ambition.skills5 || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, skills5: e.target.value } })}
            placeholder="साध्य करण्यासाठी आवश्यक ५ कौशल्ये..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={ambition.waysToAchieve || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, waysToAchieve: e.target.value } })}
            placeholder="मी माझी महत्त्वाकांक्षा पुढील मार्गांनी साध्य करीन..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={ambition.habits || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, habits: e.target.value } })}
            placeholder="माझ्या सवयी अशा असायला हव्यात..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <textarea
            rows={2}
            value={ambition.focusSubjects || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, focusSubjects: e.target.value } })}
            placeholder="मला ज्या विषयांवर लक्ष केंद्रित करायचे आहे..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <input
            type="text"
            value={ambition.guidePerson || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, guidePerson: e.target.value } })}
            placeholder="मी यांचे मार्गदर्शन घेईन..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={ambition.howPersonHelps || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, howPersonHelps: e.target.value } })}
            placeholder="ही व्यक्ती कशी मदत करेल..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={ambition.willLearnNew || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, willLearnNew: e.target.value } })}
            placeholder="मी नवीन काय शिकेन..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={ambition.howIWillFeel || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, howIWillFeel: e.target.value } })}
            placeholder="साध्य झाल्यावर मला कसे वाटेल..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            value={ambition.howParentsWillFeel || ""}
            onChange={(e) => onChange({ middleAmbition: { ...ambition, howParentsWillFeel: e.target.value } })}
            placeholder="साध्य झाल्यावर माझ्या पालकांना कसे वाटेल..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
        </div>
      </section>

      {/* भाग अ (४): पालक-शिक्षक भागीदारी पत्रक */}
      <section className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
          <Users className="size-4 text-emerald-600" />
          <span>भाग अ (४) — पालक–शिक्षक भागीदारी पत्रक</span>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">घरी उपलब्ध साधने :</div>
          <div className="flex flex-wrap gap-2">
            {MIDDLE_HOME_RESOURCES.map((res) => {
              const active = (profileData.homeResources || []).includes(res.id);
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() =>
                    onChange({ homeResources: toggleArrayItem(profileData.homeResources, res.id) })
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    active
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {res.label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={profileData.homeResourcesOther || ""}
            onChange={(e) => onChange({ homeResourcesOther: e.target.value })}
            placeholder="इतर साधने (असल्यास लिहा)..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
        </div>

        <div className="space-y-2.5">
          <div className="text-xs font-bold text-slate-700">माझ्या मुलाला समजून घेणे :</div>
          {MIDDLE_PARENT_UNDERSTANDING_QUESTIONS.map((q) => (
            <div key={q.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="text-xs font-semibold text-slate-800">{q.text}</div>
              <div className="flex flex-wrap gap-2">
                {MIDDLE_4_SCALE_OPTIONS.map((opt) => {
                  const selected = parentDetails.understanding?.[q.id] === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChange({
                          middleParentDetails: {
                            ...parentDetails,
                            understanding: { ...(parentDetails.understanding || {}), [q.id]: opt.value },
                          },
                        })
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                        selected
                          ? "bg-orange-600 text-white border-orange-600"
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

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-700">शाळेत माझ्या मुलाला यामध्ये साहाय्याची गरज आहे :</div>
          <div className="flex flex-wrap gap-2">
            {MIDDLE_PARENT_HELP_AREAS.map((area) => {
              const active = (parentDetails.helpAreas || []).includes(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      middleParentDetails: {
                        ...parentDetails,
                        helpAreas: toggleArrayItem(parentDetails.helpAreas, area.id),
                      },
                    })
                  }
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                    active
                      ? "bg-orange-600 text-white border-orange-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {area.label}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={parentDetails.helpAreasOther || ""}
            onChange={(e) =>
              onChange({
                middleParentDetails: { ...parentDetails, helpAreasOther: e.target.value },
              })
            }
            placeholder="इतर साहाय्याचे क्षेत्र (असल्यास लिहा)..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
          />
        </div>

        <textarea
          rows={2}
          value={parentDetails.homeSupportPlan || ""}
          onChange={(e) =>
            onChange({
              middleParentDetails: { ...parentDetails, homeSupportPlan: e.target.value },
            })
          }
          placeholder="शिक्षकांशी झालेल्या चर्चेनुसार, मी घरी माझ्या मुलाला पुढीलप्रकारे साहाय्य करीन..."
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
      </section>
    </div>
  );
}
