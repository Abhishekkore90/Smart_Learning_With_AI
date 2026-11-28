import React, { useState, useEffect } from "react";
import { X, UserPlus, Save, Loader2, User } from "lucide-react";
import { toast } from "sonner";
import { createHpcStudent } from "../services/hpcService";

interface HpcAddStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultClass: string;
  defaultDivision?: string;
  academicYear: string;
  medium?: string;
  nextRollNo?: string;
  onStudentAdded: () => void;
}

const ALL_CLASSES: Record<string, string> = {
  "1st": "इयत्ता १ ली",
  "2nd": "इयत्ता २ री",
  "3rd": "इयत्ता ३ री",
  "4th": "इयत्ता ४ थी",
  "5th": "इयत्ता ५ वी",
  "6th": "इयत्ता ६ वी",
  "7th": "इयत्ता ७ वी",
  "8th": "इयत्ता ८ वी",
};

export const HpcAddStudentModal: React.FC<HpcAddStudentModalProps> = ({
  isOpen,
  onClose,
  defaultClass,
  defaultDivision = "अ",
  academicYear,
  medium = "marathi",
  nextRollNo = "1",
  onStudentAdded,
}) => {
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [rollNo, setRollNo] = useState(nextRollNo || "1");
  const [gender, setGender] = useState<"male" | "female" | "other">("male");

  useEffect(() => {
    if (isOpen) {
      setFullName("");
      setRollNo(nextRollNo || "1");
      setGender("male");
    }
  }, [isOpen, nextRollNo]);

  if (!isOpen) return null;

  const selectedClass = defaultClass || "1st";
  const selectedClassLabel = ALL_CLASSES[selectedClass] || selectedClass;
  const mediumLabel = medium === "semi" ? "सेमी इंग्रजी" : "मराठी माध्यम";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName.trim()) {
      toast.error("कृपया विद्यार्थ्याचे संपूर्ण नाव प्रविष्ट करा.");
      return;
    }

    if (!rollNo.trim()) {
      toast.error("कृपया हजेरी क्रमांक (Roll No.) प्रविष्ट करा.");
      return;
    }

    setSaving(true);
    try {
      await createHpcStudent({
        name: fullName.trim(),
        fullName: fullName.trim(),
        rollNo: rollNo.trim(),
        class: selectedClass,
        division: defaultDivision || "अ",
        gender,
        medium,
        academicYear,
      });

      toast.success(`${fullName.trim()} - विद्यार्थी यशस्वीरीत्या जोडला गेला!`);
      onStudentAdded();
    } catch (err: any) {
      console.error("Failed to add student:", err);
      toast.error("विद्यार्थी जोडताना त्रुटी आली: " + (err.message || "कृपया पुन्हा प्रयत्न करा."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 text-white flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-xs">
              <UserPlus className="size-5 text-white" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight">नवीन विद्यार्थी जोडा (Add Student)</h3>
              <p className="text-xs text-orange-100 font-semibold">
                {selectedClassLabel} | {mediumLabel} | वर्ष: {academicYear}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="size-8 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-xs font-black text-slate-800 border-b border-slate-200 pb-2">
            <User className="size-3.5 text-orange-600" />
            <span>विद्यार्थ्याची माहिती ({selectedClassLabel})</span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                विद्यार्थ्याचे संपूर्ण नाव (Full Name) * <span className="text-red-500 font-black">[आवश्यक]</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="उदा. जाधव अविराज नंदकुमार"
                required
                autoFocus
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 shadow-2xs focus:ring-2 focus:ring-orange-400 focus:border-orange-400 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">हजेरी क्र. (Roll No.) *</label>
                <input
                  type="text"
                  value={rollNo}
                  onChange={(e) => setRollNo(e.target.value)}
                  placeholder="उदा. 1"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black bg-white text-slate-800 shadow-2xs focus:ring-2 focus:ring-orange-400 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">लिंग (Gender) *</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as "male" | "female" | "other")}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-black bg-white text-slate-800 cursor-pointer shadow-2xs focus:ring-2 focus:ring-orange-400 outline-none"
                >
                  <option value="male">मुलगा (Male)</option>
                  <option value="female">मुलगी (Female)</option>
                  <option value="other">इतर (Other)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Form Actions Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              रद्द करा
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white font-black text-xs shadow-md shadow-orange-600/20 flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>जतन होत आहे...</span>
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  <span>विद्यार्थी जोडा</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
