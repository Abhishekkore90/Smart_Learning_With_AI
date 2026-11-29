import React from "react";
import {
  Smile,
  Users,
  Heart,
  Sparkles,
  Check,
  Star,
  BookOpen,
  HelpCircle,
  Home,
  Camera,
  Trash2,
} from "lucide-react";
import {
  PREP_FOUR_SCALE_OPTIONS,
  PREP_SCHOOL_FEELINGS_QUESTIONS,
  PREP_PEER_FEEDBACK_QUESTIONS,
  PREP_HOME_RESOURCES,
  PREP_PARENT_CHILD_QUESTIONS,
  PREP_CHILD_HELP_AREAS,
  PREP_ABOUT_ME_SUGGESTIONS,
} from "../data/preparatoryHpcData";
import { compressImageToDataUrl } from "@/lib/imageCompress";
import { toast } from "sonner";

type FourScaleValue = "yes" | "sometimes" | "no" | "not_sure" | "";

export interface PreparatoryPartAState {
  fullName: string;
  age: string;
  familyPhotoUrl: string;
  familyDescription: string;
  goodAt: string;
  notGoodAt: string;
  skillToImprove: string;
  whatILike: string;
  whatIDislike: string;
  favoriteFood: string;
  favoriteGame: string;
  favoriteFestival: string;
  ambition: string;
  roleModel: string;
  threeThingsToLearn: string[];
  schoolFeelings: Record<string, FourScaleValue>;
  peerFeedback1: {
    myName: string;
    friendName: string;
    answers: Record<string, FourScaleValue>;
  };
  peerFeedback2: {
    myName: string;
    friendName: string;
    answers: Record<string, FourScaleValue>;
  };
  homeResources: string[];
  homeResourcesOther: string;
  parentChildQuestions: Record<string, FourScaleValue>;
  childNeedsHelpIn: string[];
  childNeedsHelpOther: string;
}

interface FourScaleSelectorProps {
  value: FourScaleValue;
  onChange: (val: FourScaleValue) => void;
}

function FourScaleSelector({ value, onChange }: FourScaleSelectorProps) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
      {PREP_FOUR_SCALE_OPTIONS.map((opt) => {
        const active = value === opt.value;
        const activeStyle =
          opt.value === "yes"
            ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
            : opt.value === "sometimes"
            ? "bg-amber-500 text-white border-amber-500 shadow-xs"
            : opt.value === "no"
            ? "bg-rose-600 text-white border-rose-600 shadow-xs"
            : "bg-slate-600 text-white border-slate-600 shadow-xs";

        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(active ? "" : opt.value)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              active
                ? `${activeStyle} font-black scale-102`
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

/* =========================================================================
   TAB 2: भाग अ (२) — माझ्याबद्दलच्या गोष्टी (PDF पान ८)
   ========================================================================= */
export function PreparatoryAboutMeSection({
  state,
  updateState,
}: {
  state: PreparatoryPartAState;
  updateState: (patch: Partial<PreparatoryPartAState>) => void;
}) {
  const handleFamilyPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 480, 0.78);
      updateState({ familyPhotoUrl: dataUrl });
      toast.success("कुटुंबाचा फोटो अपलोड झाला!");
    } catch {
      toast.error("फोटो अपलोड करताना त्रुटी आली.");
    }
  };

  const setThingToLearn = (idx: number, val: string) => {
    const next = [...(state.threeThingsToLearn || ["", "", ""])];
    while (next.length < 3) next.push("");
    next[idx] = val;
    updateState({ threeThingsToLearn: next });
  };

  return (
    <div className="space-y-6">
      {/* Header Card: माझे नाव, वय व माझे कुटुंब */}
      <div className="rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm bg-white">
        <div className="bg-[#0f6b4d] text-white px-5 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            <Smile className="size-5" />
            <span>भाग अ (२): माझ्याबद्दलच्या गोष्टी</span>
          </div>
          <span className="text-[11px] font-black uppercase px-3 py-1 rounded-full bg-white text-[#0f6b4d]">
            पूर्वतयारी स्तर — पान ४
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    माझे नाव
                  </label>
                  <input
                    type="text"
                    value={state.fullName}
                    onChange={(e) => updateState({ fullName: e.target.value })}
                    placeholder="विद्यार्थ्याचे नाव"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600 bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    मी (वर्षांचा/ची आहे)
                  </label>
                  <input
                    type="text"
                    value={state.age}
                    onChange={(e) => updateState({ age: e.target.value })}
                    placeholder="उदा. ९"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600 bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  माझे कुटुंब (कुटुंबातील सदस्य / थोडक्यात माहिती)
                </label>
                <textarea
                  rows={2}
                  value={state.familyDescription}
                  onChange={(e) => updateState({ familyDescription: e.target.value })}
                  placeholder="उदा. माझ्या कुटुंबात आई, बाबा, आजी-आजोबा आणि बहीण आहेत..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 focus:outline-none focus:border-emerald-600 bg-white resize-none"
                />
              </div>
            </div>

            {/* Family Photo Upload */}
            <div className="md:col-span-5">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                माझे कुटुंब (चित्र / फोटो चिकटवा)
              </label>
              <div className="relative rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-4 flex flex-col items-center justify-center min-h-[140px]">
                {state.familyPhotoUrl ? (
                  <>
                    <img
                      src={state.familyPhotoUrl}
                      alt="माझे कुटुंब"
                      className="max-h-32 rounded-xl object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => updateState({ familyPhotoUrl: "" })}
                      className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 text-[11px] font-bold hover:bg-rose-200 cursor-pointer"
                    >
                      <Trash2 className="size-3" />
                      <span>फोटो काढा</span>
                    </button>
                  </>
                ) : (
                  <label className="flex flex-col items-center gap-1.5 cursor-pointer text-center">
                    <Camera className="size-7 text-emerald-700" />
                    <span className="text-xs font-bold text-slate-700">
                      कुटुंबाचा फोटो अपलोड करा
                    </span>
                    <span className="text-[10px] text-slate-400">(ऐच्छिक — PNG / JPG)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFamilyPhotoUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>
          </div>

          {/* ५ बोटांची माहिती: माझ्याबद्दलच्या गोष्टी */}
          <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-sm font-black text-amber-950 flex items-center gap-2">
                <Sparkles className="size-4 text-amber-600" />
                <span>माझ्याबद्दलच्या गोष्टी (५ प्रमुख बाबी)</span>
              </h4>
              <span className="text-[11px] font-semibold text-amber-800">
                सोयीसाठी खालील पर्यायांवर क्लिक करून झटपट भरा किंवा स्वतः लिहा
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  key: "goodAt" as const,
                  label: "१. मला हे चांगले जमते …",
                  suggestions: PREP_ABOUT_ME_SUGGESTIONS.goodAt,
                  placeholder: "उदा. वाचन आणि गोष्ट सांगणे",
                },
                {
                  key: "notGoodAt" as const,
                  label: "२. मला हे फारसे जमत नाही …",
                  suggestions: PREP_ABOUT_ME_SUGGESTIONS.notGoodAt,
                  placeholder: "उदा. अवघड शब्दांचे लेखन",
                },
                {
                  key: "skillToImprove" as const,
                  label: "३. मला हे कौशल्य सुधारायचे आहे …",
                  suggestions: PREP_ABOUT_ME_SUGGESTIONS.skillToImprove,
                  placeholder: "उदा. अस्खलित वाचन कौशल्य",
                },
                {
                  key: "whatILike" as const,
                  label: "४. मला हे आवडते …",
                  suggestions: PREP_ABOUT_ME_SUGGESTIONS.whatILike,
                  placeholder: "उदा. गोष्टीची पुस्तके वाचणे",
                },
                {
                  key: "whatIDislike" as const,
                  label: "५. मला हे आवडत नाही …",
                  suggestions: PREP_ABOUT_ME_SUGGESTIONS.whatIDislike,
                  placeholder: "उदा. भांडण करणे",
                },
              ].map((item) => (
                <div key={item.key} className="bg-white p-3.5 rounded-xl border border-amber-200/80 space-y-2">
                  <label className="block text-xs font-black text-slate-800">{item.label}</label>
                  <input
                    type="text"
                    value={state[item.key]}
                    onChange={(e) => updateState({ [item.key]: e.target.value })}
                    placeholder={item.placeholder}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
                  />
                  <div className="flex flex-wrap gap-1">
                    {item.suggestions.map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => updateState({ [item.key]: sug })}
                        className="px-2 py-0.5 rounded-full bg-amber-100/70 hover:bg-amber-200 text-[10px] font-bold text-amber-900 transition-colors cursor-pointer"
                      >
                        + {sug}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* माझ्या आवडत्या गोष्टी: खाद्यपदार्थ, खेळ, सण-उत्सव */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                आवडते खाद्यपदार्थ
              </label>
              <input
                type="text"
                value={state.favoriteFood}
                onChange={(e) => updateState({ favoriteFood: e.target.value })}
                placeholder="उदा. पुरणपोळी, लाडू"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                आवडते खेळ
              </label>
              <input
                type="text"
                value={state.favoriteGame}
                onChange={(e) => updateState({ favoriteGame: e.target.value })}
                placeholder="उदा. खो-खो, कबड्डी, क्रिकेट"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                आवडते सण-उत्सव
              </label>
              <input
                type="text"
                value={state.favoriteFestival}
                onChange={(e) => updateState({ favoriteFestival: e.target.value })}
                placeholder="उदा. दिवाळी, गणेशोत्सव"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
              />
              <div className="flex flex-wrap gap-1 mt-1.5">
                {PREP_ABOUT_ME_SUGGESTIONS.festivals.slice(0, 4).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => updateState({ favoriteFestival: f })}
                    className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-emerald-100 text-[10px] font-bold text-slate-700 cursor-pointer"
                  >
                    + {f}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* मी मोठा/मोठी झाल्यावर + माझा आदर्श */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                मी मोठा/मोठी झाल्यावर मला व्हायचे आहे …
              </label>
              <input
                type="text"
                value={state.ambition}
                onChange={(e) => updateState({ ambition: e.target.value })}
                placeholder="उदा. शिक्षक, डॉक्टर, अभियंता, वैज्ञानिक"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                माझा आदर्श (मला प्रेरणा देणारी एक व्यक्ती)
              </label>
              <input
                type="text"
                value={state.roleModel}
                onChange={(e) => updateState({ roleModel: e.target.value })}
                placeholder="उदा. डॉ. ए. पी. जे. अब्दुल कलाम / आई-वडील / शिक्षक"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {/* या शैक्षणिक वर्षात मला शिकायच्या तीन गोष्टी */}
          <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/50 border border-rose-200/80 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <label className="text-xs sm:text-sm font-black text-rose-950 flex items-center gap-2">
                <Star className="size-4 text-rose-600" />
                <span>या शैक्षणिक वर्षात मला शिकायच्या तीन गोष्टी</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  updateState({
                    threeThingsToLearn: PREP_ABOUT_ME_SUGGESTIONS.threeThingsToLearn.slice(0, 3),
                  })
                }
                className="px-3 py-1 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
              >
                + नमुना ३ गोष्टी भरा
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[0, 1, 2].map((idx) => (
                <div key={idx}>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    गोष्ट {idx + 1}
                  </label>
                  <input
                    type="text"
                    value={state.threeThingsToLearn?.[idx] || ""}
                    onChange={(e) => setThingToLearn(idx, e.target.value)}
                    placeholder={`शिकायची गोष्ट ${idx + 1}...`}
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-rose-500"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   TAB 3: भाग अ (३) मला शाळेत कसे वाटते ? + सहाध्यायी अभिप्राय (PDF पान ५-७)
   ========================================================================= */
export function PreparatoryFeelingsAndPeerSection({
  state,
  updateState,
}: {
  state: PreparatoryPartAState;
  updateState: (patch: Partial<PreparatoryPartAState>) => void;
}) {
  const setFeeling = (qId: string, val: FourScaleValue) => {
    updateState({
      schoolFeelings: { ...(state.schoolFeelings || {}), [qId]: val },
    });
  };

  const fillAllFeelingsYes = () => {
    const next: Record<string, FourScaleValue> = {};
    PREP_SCHOOL_FEELINGS_QUESTIONS.forEach((q) => {
      next[q.id] = "yes";
    });
    updateState({ schoolFeelings: next });
  };

  const setPeerAnswer = (peerKey: "peerFeedback1" | "peerFeedback2", qId: string, val: FourScaleValue) => {
    const current = state[peerKey];
    updateState({
      [peerKey]: {
        ...current,
        answers: { ...(current.answers || {}), [qId]: val },
      },
    });
  };

  const fillAllPeerYes = (peerKey: "peerFeedback1" | "peerFeedback2") => {
    const next: Record<string, FourScaleValue> = {};
    PREP_PEER_FEEDBACK_QUESTIONS.forEach((q) => {
      next[q.id] = "yes";
    });
    updateState({
      [peerKey]: { ...state[peerKey], answers: next },
    });
  };

  return (
    <div className="space-y-6">
      {/* भाग अ (३): मला शाळेत कसे वाटते ? */}
      <div className="rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm bg-white">
        <div className="bg-[#0f6b4d] text-white px-5 sm:px-6 py-3.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            <Heart className="size-5" />
            <span>भाग अ (३): मला शाळेत कसे वाटते ?</span>
          </div>
          <button
            type="button"
            onClick={fillAllFeelingsYes}
            className="px-3 py-1 rounded-full bg-white text-[#0f6b4d] text-[11px] font-black hover:bg-emerald-50 cursor-pointer"
          >
            ✓ सर्व 'हो' निवडा
          </button>
        </div>

        <div className="p-5 sm:p-7 divide-y divide-slate-100">
          {PREP_SCHOOL_FEELINGS_QUESTIONS.map((q) => (
            <div
              key={q.id}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span className="text-xs sm:text-sm font-bold text-slate-800">{q.text}</span>
              <FourScaleSelector
                value={(state.schoolFeelings?.[q.id] as FourScaleValue) || ""}
                onChange={(val) => setFeeling(q.id, val)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* सहाध्यायी अभिप्राय (सहाध्यायी १ व सहाध्यायी २) */}
      {(["peerFeedback1", "peerFeedback2"] as const).map((peerKey, idx) => {
        const peerData = state[peerKey];
        const title = idx === 0 ? "सहाध्यायी अभिप्राय — सहाध्यायी १" : "सहाध्यायी अभिप्राय — सहाध्यायी २";
        return (
          <div key={peerKey} className="rounded-2xl border border-teal-200/90 overflow-hidden shadow-sm bg-white">
            <div className="bg-teal-700 text-white px-5 sm:px-6 py-3.5 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-black text-sm sm:text-base">
                <Users className="size-5" />
                <span>{title}</span>
              </div>
              <button
                type="button"
                onClick={() => fillAllPeerYes(peerKey)}
                className="px-3 py-1 rounded-full bg-white text-teal-800 text-[11px] font-black hover:bg-teal-50 cursor-pointer"
              >
                ✓ सर्व 'हो' निवडा
              </button>
            </div>

            <div className="p-5 sm:p-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-slate-100">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    माझे नाव (अभिप्राय देणाऱ्या मित्राचे नाव)
                  </label>
                  <input
                    type="text"
                    value={peerData?.myName || ""}
                    onChange={(e) =>
                      updateState({ [peerKey]: { ...peerData, myName: e.target.value } })
                    }
                    placeholder="उदा. आरव पाटील"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    माझ्या मित्र/मैत्रिणीचे नाव (ज्याचा HPC भरत आहोत)
                  </label>
                  <input
                    type="text"
                    value={peerData?.friendName || state.fullName || ""}
                    onChange={(e) =>
                      updateState({ [peerKey]: { ...peerData, friendName: e.target.value } })
                    }
                    placeholder="विद्यार्थ्याचे नाव"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {PREP_PEER_FEEDBACK_QUESTIONS.map((q) => (
                  <div
                    key={q.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800">{q.text}</span>
                    <FourScaleSelector
                      value={(peerData?.answers?.[q.id] as FourScaleValue) || ""}
                      onChange={(val) => setPeerAnswer(peerKey, q.id, val)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* =========================================================================
   TAB 4: तुमचे मूल महत्त्वाचे आहे ! (पालक अभिप्राय - PDF पान ८-९)
   ========================================================================= */
export function PreparatoryParentFeedbackSection({
  state,
  updateState,
}: {
  state: PreparatoryPartAState;
  updateState: (patch: Partial<PreparatoryPartAState>) => void;
}) {
  const toggleResource = (id: string) => {
    const curr = state.homeResources || [];
    const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
    updateState({ homeResources: next });
  };

  const toggleHelpArea = (id: string) => {
    const curr = state.childNeedsHelpIn || [];
    const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
    updateState({ childNeedsHelpIn: next });
  };

  const setParentQuestion = (qId: string, val: FourScaleValue) => {
    updateState({
      parentChildQuestions: { ...(state.parentChildQuestions || {}), [qId]: val },
    });
  };

  const fillAllParentPositive = () => {
    const next: Record<string, FourScaleValue> = {};
    PREP_PARENT_CHILD_QUESTIONS.forEach((q) => {
      // q3 is "अभ्यासक्रम कठीण वाटतो", so default to "no", others "yes"
      next[q.id] = q.id === "q3" ? "no" : "yes";
    });
    updateState({ parentChildQuestions: next });
  };

  return (
    <div className="space-y-6">
      {/* घरी उपलब्ध असलेली साधने */}
      <div className="rounded-2xl border border-amber-200/90 overflow-hidden shadow-sm bg-white">
        <div className="bg-amber-600 text-white px-5 sm:px-6 py-3.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            <Home className="size-5" />
            <span>तुमचे मूल महत्त्वाचे आहे ! — घरी उपलब्ध असलेली साधने</span>
          </div>
          <span className="text-[11px] font-black px-3 py-1 rounded-full bg-white text-amber-800">
            पान ८
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          <p className="text-xs font-bold text-slate-600">
            तुमच्या मुलासाठी घरी उपलब्ध असलेल्या साधनांवर खूण (✓) करा:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {PREP_HOME_RESOURCES.map((res) => {
              const checked = (state.homeResources || []).includes(res.id);
              return (
                <button
                  key={res.id}
                  type="button"
                  onClick={() => toggleResource(res.id)}
                  className={`flex items-center justify-between p-3 rounded-xl border text-xs font-bold transition-all text-left cursor-pointer ${
                    checked
                      ? "bg-amber-50 border-amber-500 text-amber-950 shadow-xs"
                      : "bg-slate-50/60 hover:bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <span>{res.label}</span>
                  <div
                    className={`size-4 rounded-md border flex items-center justify-center shrink-0 ml-1 ${
                      checked ? "bg-amber-600 border-amber-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="size-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              इतर काही (कृपया नमूद करा):
            </label>
            <input
              type="text"
              value={state.homeResourcesOther}
              onChange={(e) => updateState({ homeResourcesOther: e.target.value })}
              placeholder="इतर साधने असल्यास लिहा..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-amber-600"
            />
          </div>
        </div>
      </div>

      {/* मला तुमच्या मुलाला अधिक चांगले कसे जाणून घेता येईल ? (११ विधाने) */}
      <div className="rounded-2xl border border-slate-200/90 overflow-hidden shadow-sm bg-white">
        <div className="bg-[#0f6b4d] text-white px-5 sm:px-6 py-3.5 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            <BookOpen className="size-5" />
            <span>मला तुमच्या मुलाला अधिक चांगले कसे जाणून घेता येईल ?</span>
          </div>
          <button
            type="button"
            onClick={fillAllParentPositive}
            className="px-3 py-1 rounded-full bg-white text-[#0f6b4d] text-[11px] font-black hover:bg-emerald-50 cursor-pointer"
          >
            ✓ सकारात्मक पर्याय निवडा
          </button>
        </div>

        <div className="p-5 sm:p-7 divide-y divide-slate-100">
          {PREP_PARENT_CHILD_QUESTIONS.map((q) => (
            <div
              key={q.id}
              className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <span className="text-xs sm:text-sm font-bold text-slate-800">{q.text}</span>
              <FourScaleSelector
                value={(state.parentChildQuestions?.[q.id] as FourScaleValue) || ""}
                onChange={(val) => setParentQuestion(q.id, val)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* माझ्या मुलाला यामध्ये साहाय्याची गरज आहे… */}
      <div className="rounded-2xl border border-indigo-200/90 overflow-hidden shadow-sm bg-white">
        <div className="bg-indigo-700 text-white px-5 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2 font-black text-sm sm:text-base">
            <HelpCircle className="size-5" />
            <span>माझ्या मुलाला यामध्ये साहाय्याची गरज आहे…</span>
          </div>
          <span className="text-[11px] font-black px-3 py-1 rounded-full bg-white text-indigo-800">
            पान ९
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {PREP_CHILD_HELP_AREAS.map((area) => {
              const checked = (state.childNeedsHelpIn || []).includes(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => toggleHelpArea(area.id)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border text-xs font-bold transition-all text-left cursor-pointer ${
                    checked
                      ? "bg-indigo-50 border-indigo-500 text-indigo-950 shadow-xs"
                      : "bg-slate-50/60 hover:bg-slate-100 border-slate-200 text-slate-700"
                  }`}
                >
                  <span>{area.label}</span>
                  <div
                    className={`size-4 rounded-md border flex items-center justify-center shrink-0 ml-2 ${
                      checked ? "bg-indigo-600 border-indigo-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="size-3 stroke-[3]" />}
                  </div>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              इतर विषय क्षेत्रे (नमूद करा):
            </label>
            <input
              type="text"
              value={state.childNeedsHelpOther}
              onChange={(e) => updateState({ childNeedsHelpOther: e.target.value })}
              placeholder="उदा. चित्रकला, इंग्रजी शब्दसंग्रह इ."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
