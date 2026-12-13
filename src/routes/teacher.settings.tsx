import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { TeacherSidebar } from "@/components/teacher/TeacherSidebar";
import { TeacherHeader } from "@/components/teacher/TeacherHeader";
import { db } from "@/lib/firebase";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { showToast as toast } from "@/lib/custom-toast";
import { useAuth } from "@/hooks/use-auth";
import { saveUnifiedSchoolProfileToFirestore } from "@/utils/schoolProfileHelper";
import {
  Save,
  User,
  Phone,
  BookOpen,
  FileText,
  Image as ImageIcon,
  Loader2,
  School,
  MapPin,
  GraduationCap,
  ArrowLeft,
  AlertTriangle,
} from "lucide-react";

export const Route = createFileRoute("/teacher/settings")({
  component: TeacherSettings,
});

function TeacherSettings() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const searchParams =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const rawReturnTo = searchParams?.get("returnTo") || "";
  const returnTo = rawReturnTo.startsWith("/") ? rawReturnTo : "";
  const missingFields = (searchParams?.get("missing") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const [formData, setFormData] = useState({
    fullName: "",
    principalName: "",
    phone: "",
    subjects: "",
    bio: "",
    photoURL: "",
    schoolName: "",
    udise: "",
    address: "",
    center: "",
    taluka: "",
    district: "",
    academicYear: "2026-27",
    cookName: "",
    helperName: "",
  });

  useEffect(() => {
    if (!authLoading) {
      if (sessionStorage.getItem("is_super_admin")) {
        setLoading(false);
        return;
      }
      if (!user || profile?.role !== "teacher") {
        navigate({
          to: "/login",
          search: { redirect: "/teacher/settings", role: "teacher" } as any,
        });
        return;
      }
      fetchUserData();
    }
  }, [user, profile, authLoading, navigate]);

  const fetchUserData = async () => {
    if (!user) return;
    try {
      // Trying teachers collection first
      let docRef = doc(db, "teachers", user.uid);
      let docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        // Fallback to users collection
        docRef = doc(db, "users", user.uid);
        docSnap = await getDoc(docRef);
      }

      if (docSnap.exists()) {
        const data = docSnap.data();
        setFormData({
          fullName: data.fullName || data.teacherName || user.displayName || "",
          principalName: data.principalName || data.cookName || data.swayampakiName || "",
          phone: data.phone || "",
          subjects: data.subjects || "",
          bio: data.bio || "",
          photoURL: data.photoURL || (user as any).photoURL || "",
          schoolName: data.schoolName || "",
          udise: data.udise || "",
          address: data.address || "",
          center: data.center || "",
          taluka: data.taluka || "",
          district: data.district || "",
          academicYear: data.academicYear || localStorage.getItem("cce_academic_year") || "2026-27",
          cookName: data.cookName || data.swayampakiName || "",
          helperName: data.helperName || data.madatnisName || "",
        });
      } else {
        // Fallback to local storage if Firestore has no record
        const saved = localStorage.getItem("sqaaf_teacher_profile");
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            setFormData({
              fullName: parsed.fullName || parsed.teacherName || user.displayName || "",
              principalName: parsed.principalName || parsed.cookName || parsed.swayampakiName || "",
              phone: parsed.phone || "",
              subjects: parsed.subjects || "",
              bio: parsed.bio || "",
              photoURL: parsed.photoURL || (user as any).photoURL || "",
              schoolName: parsed.schoolName || "",
              udise: parsed.udise || "",
              address: parsed.address || "",
              center: parsed.center || "",
              taluka: parsed.taluka || "",
              district: parsed.district || "",
              academicYear: parsed.academicYear || localStorage.getItem("cce_academic_year") || "2026-27",
              cookName: parsed.cookName || parsed.swayampakiName || "",
              helperName: parsed.helperName || parsed.madatnisName || "",
            });
            return;
          } catch (e) {
            console.error("Failed to parse local storage fallback", e);
          }
        }
        setFormData((prev) => ({ ...prev, fullName: user.displayName || "" }));
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      // Fallback to local storage on error
      const saved = localStorage.getItem("sqaaf_teacher_profile");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setFormData({
            fullName: parsed.fullName || parsed.teacherName || user.displayName || "",
            principalName: parsed.principalName || parsed.cookName || parsed.swayampakiName || "",
            phone: parsed.phone || "",
            subjects: parsed.subjects || "",
            bio: parsed.bio || "",
            photoURL: parsed.photoURL || (user as any).photoURL || "",
            schoolName: parsed.schoolName || "",
            udise: parsed.udise || "",
            address: parsed.address || "",
            center: parsed.center || "",
            taluka: parsed.taluka || "",
            district: parsed.district || "",
            academicYear: parsed.academicYear || localStorage.getItem("cce_academic_year") || "2026-27",
            cookName: parsed.cookName || parsed.swayampakiName || "",
            helperName: parsed.helperName || parsed.madatnisName || "",
          });
        } catch (e) {
          setFormData((prev) => ({ ...prev, fullName: user.displayName || "" }));
        }
      } else {
        setFormData((prev) => ({ ...prev, fullName: user.displayName || "" }));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!formData.fullName.trim() || !formData.schoolName.trim() || !formData.principalName.trim()) {
      toast.error("कृपया शिक्षकाचे नाव, शाळेचे नाव आणि मुख्याध्यापकांचे नाव तिन्ही माहिती भरा.");
      return;
    }

    setSaving(true);
    try {
      // Update or create in 'teachers' collection to keep it clean
      const docRef = doc(db, "teachers", user.uid);
      await setDoc(
        docRef,
        {
          ...formData,
          teacherName: formData.fullName,
          principalName: formData.principalName,
          swayampakiName: formData.cookName || formData.principalName,
          madatnisName: formData.helperName,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );

      // Also sync to 'users' collection to keep them matching
      const userRef = doc(db, "users", user.uid);
      await setDoc(
        userRef,
        {
          fullName: formData.fullName,
          teacherName: formData.fullName,
          principalName: formData.principalName,
          phone: formData.phone,
          address: formData.address,
          udise: formData.udise,
          schoolName: formData.schoolName,
          center: formData.center,
          taluka: formData.taluka,
          district: formData.district,
          academicYear: formData.academicYear,
          cookName: formData.cookName,
          swayampakiName: formData.cookName || formData.principalName,
          helperName: formData.helperName,
          madatnisName: formData.helperName,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      // Sync local storage profile
      const savedProfile = localStorage.getItem("sqaaf_teacher_profile");
      let updated = {
        ...formData,
        teacherName: formData.fullName,
        principalName: formData.principalName,
        swayampakiName: formData.cookName || formData.principalName,
        madatnisName: formData.helperName,
        role: "teacher"
      };
      if (savedProfile) {
        try {
          const parsed = JSON.parse(savedProfile);
          updated = { ...parsed, ...updated };
        } catch (e) {
          console.error("Failed to parse savedProfile during save sync", e);
        }
      }
      localStorage.setItem("sqaaf_teacher_profile", JSON.stringify(updated));
      localStorage.setItem("teacher_name", formData.fullName);
      if (formData.phone.trim()) {
        localStorage.setItem("teacher_phone", formData.phone.trim());
      }
      localStorage.setItem("teacher_principal_name", formData.principalName || formData.cookName || "");
      localStorage.setItem("teacher_school_name", formData.schoolName);
      localStorage.setItem("teacher_udise", formData.udise);
      localStorage.setItem("teacher_taluka", formData.taluka);
      localStorage.setItem("teacher_district", formData.district);
      localStorage.setItem("teacher_center", formData.center);
      localStorage.setItem("cce_academic_year", formData.academicYear);

      await saveUnifiedSchoolProfileToFirestore(
        {
          schoolName: formData.schoolName.trim(),
          teacherName: formData.fullName.trim(),
          headmaster: formData.principalName.trim(),
          udise: formData.udise.trim(),
          kendra: formData.center.trim(),
          centerName: formData.center.trim(),
          taluka: formData.taluka.trim(),
          jilha: formData.district.trim(),
          district: formData.district.trim(),
          address: formData.address.trim(),
          phone: formData.phone.trim(),
        },
        user.uid
      );

      toast.success(
        returnTo
          ? "माहिती सेव्ह झाली! आता मागील पेजवर नेत आहोत..."
          : "Profile updated successfully!"
      );
      setTimeout(() => {
        if (returnTo) {
          window.location.assign(returnTo);
        } else {
          window.location.reload();
        }
      }, 700);
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Failed to update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading)
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 animate-pulse">
            Loading Profile...
          </p>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-50">
      <TeacherHeader />
      <TeacherSidebar />

      <main className="lg:pl-0 pt-20 lg:pt-24 min-h-screen pb-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          {/* Back to Dashboard Button */}
          <div className="mb-4">
            <Link
              to="/teacher"
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
            >
              <ArrowLeft className="size-4 text-indigo-600" />
              <span>मुख्य डॅशबोर्डवर मागे जा (Back to Dashboard)</span>
            </Link>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">
              Profile Settings
            </h1>
            <p className="text-slate-500 mt-1">
              Manage your public educator profile and personal information.
            </p>
          </div>

          {(returnTo || missingFields.length > 0) && (
            <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 flex items-start gap-3 shadow-xs">
              <AlertTriangle className="size-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-amber-950">
                <p className="font-black">
                  PDF डाउनलोड करण्यासाठी खालील माहिती भरणे अनिवार्य आहे:
                </p>
                <p className="text-xs sm:text-sm font-semibold text-amber-900">
                  कृपया <strong>शिक्षकाचे नाव</strong>, <strong>मुख्याध्यापकांचे नाव</strong> आणि{" "}
                  <strong>शाळेचे नाव</strong> भरून खालील <strong>Save Changes</strong> बटणावर क्लिक करा.
                  माहिती सेव्ह होताच तुम्ही पुन्हा मागील पेजवर जाल आणि PDF डाउनलोड करू शकाल.
                </p>
              </div>
            </div>
          )}

          <div className="bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 sm:p-10">
              <form onSubmit={handleSave} className="space-y-8">
                {/* Profile Photo Area */}
                <div className="flex items-center gap-6 pb-8 border-b border-slate-100">
                  <div className="relative size-24 sm:size-32 rounded-full bg-slate-100 border-4 border-white shadow-lg overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {formData.photoURL ? (
                      <img
                        src={formData.photoURL}
                        alt="Profile"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="size-12 text-slate-300" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      Profile Picture
                    </h3>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <ImageIcon className="h-4 w-4 text-slate-400" />
                      </div>
                      <input
                        type="url"
                        name="photoURL"
                        value={formData.photoURL}
                        onChange={handleChange}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      Provide a direct URL to your photo. Square images work
                      best.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Full Name / Teacher Name */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <User className="size-4 text-indigo-500" /> Full Name (शिक्षकाचे नाव) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        missingFields.includes("teacherName") && !formData.fullName.trim()
                          ? "bg-amber-50 border-2 border-amber-400"
                          : "bg-slate-50 border border-slate-200"
                      }`}
                    />
                  </div>

                  {/* Principal Name */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <User className="size-4 text-indigo-500" /> Principal Name (मुख्याध्यापकांचे नाव) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="principalName"
                      value={formData.principalName}
                      onChange={handleChange}
                      required
                      placeholder="मुख्याध्यापकांचे नाव"
                      className={`w-full px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        missingFields.includes("headmasterName") && !formData.principalName.trim()
                          ? "bg-amber-50 border-2 border-amber-400"
                          : "bg-slate-50 border border-slate-200"
                      }`}
                    />
                  </div>

                  {/* Email (Readonly) */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={user?.email || ""}
                      disabled
                      className="w-full px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-sm text-slate-500 cursor-not-allowed"
                    />
                    <p className="text-[10px] text-slate-400">
                      Email cannot be changed directly.
                    </p>
                  </div>

                  {/* Phone */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <Phone className="size-4 text-indigo-500" /> Phone Number
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* Subjects */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <BookOpen className="size-4 text-indigo-500" /> Subjects
                      Taught
                    </label>
                    <input
                      type="text"
                      name="subjects"
                      value={formData.subjects}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* School Name */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <School className="size-4 text-indigo-500" /> School Name (शाळेचे नाव) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="schoolName"
                      value={formData.schoolName}
                      onChange={handleChange}
                      required
                      className={`w-full px-4 py-2.5 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all ${
                        missingFields.includes("schoolName") && !formData.schoolName.trim()
                          ? "bg-amber-50 border-2 border-amber-400"
                          : "bg-slate-50 border border-slate-200"
                      }`}
                    />
                  </div>

                  {/* School UDISE Code */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <School className="size-4 text-indigo-500" /> School UDISE Code (यू-डायस कोड)
                    </label>
                    <input
                      type="text"
                      name="udise"
                      value={formData.udise}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-mono"
                    />
                  </div>

                  {/* Center Name */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <School className="size-4 text-indigo-500" /> School Center (केंद्राचे नाव)
                    </label>
                    <input
                      type="text"
                      name="center"
                      value={formData.center}
                      onChange={handleChange}
                      placeholder="उदा. वाळवा"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* Taluka */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <MapPin className="size-4 text-indigo-500" /> Taluka (तालुका)
                    </label>
                    <input
                      type="text"
                      name="taluka"
                      value={formData.taluka}
                      onChange={handleChange}
                      placeholder="उदा. वाळवा"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* District */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <MapPin className="size-4 text-indigo-500" /> District (जिल्हा)
                    </label>
                    <input
                      type="text"
                      name="district"
                      value={formData.district}
                      onChange={handleChange}
                      placeholder="उदा. सांगली"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* Academic Year */}
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <GraduationCap className="size-4 text-indigo-500" /> Academic Year (शैक्षणिक वर्ष)
                    </label>
                    <select
                      name="academicYear"
                      value={formData.academicYear}
                      onChange={handleChange}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-bold text-slate-800"
                    >
                      <option value="2026-27">2026-27</option>
                      <option value="2025-26">2025-26</option>
                      <option value="2024-25">2024-25</option>
                      <option value="2023-24">2023-24</option>
                    </select>
                  </div>

                  {/* School Address (Jurisdiction) */}
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <MapPin className="size-4 text-indigo-500" /> School Address (Jurisdiction)
                    </label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                    />
                  </div>

                  {/* Bio */}
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-bold text-slate-700 flex items-center gap-2">
                      <FileText className="size-4 text-indigo-500" /> About Me
                      (Bio)
                    </label>
                    <textarea
                      name="bio"
                      value={formData.bio}
                      onChange={handleChange}
                      required
                      rows={4}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all resize-y"
                    />
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:shadow-indigo-300 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="size-4 animate-spin" /> Saving...
                      </>
                    ) : (
                      <>
                        <Save className="size-4" /> Save Changes
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
