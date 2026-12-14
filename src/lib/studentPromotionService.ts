import { db } from "@/lib/firebase";
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { HpcStageId } from "@/hpc/types/hpc";
import { getHpcSchoolSettings } from "@/hpc/services/hpcService";
import { getCurrentAcademicYear } from "@/hpc/utils/academicYear";
// @ts-ignore
import { matchStudentClassAndMedium, normalizeClassKey } from "@/result/firestoreMarksHelper";
// @ts-ignore
import { getTeacherId, matchStudentTeacherClassAndMedium } from "@/lib/teacherIsolationHelper";

export const CLASS_OPTIONS = [
  { id: "1st", label: "इयत्ता १ ली (1st)", shortLabel: "इयत्ता १ ली", stageId: "foundational" as HpcStageId },
  { id: "2nd", label: "इयत्ता २ री (2nd)", shortLabel: "इयत्ता २ री", stageId: "foundational" as HpcStageId },
  { id: "3rd", label: "इयत्ता ३ री (3rd)", shortLabel: "इयत्ता ३ री", stageId: "preparatory" as HpcStageId },
  { id: "4th", label: "इयत्ता ४ थी (4th)", shortLabel: "इयत्ता ४ थी", stageId: "preparatory" as HpcStageId },
  { id: "5th", label: "इयत्ता ५ वी (5th)", shortLabel: "इयत्ता ५ वी", stageId: "preparatory" as HpcStageId },
  { id: "6th", label: "इयत्ता ६ वी (6th)", shortLabel: "इयत्ता ६ वी", stageId: "middle" as HpcStageId },
  { id: "7th", label: "इयत्ता ७ वी (7th)", shortLabel: "इयत्ता ७ वी", stageId: "middle" as HpcStageId },
  { id: "8th", label: "इयत्ता ८ वी (8th)", shortLabel: "इयत्ता ८ वी", stageId: "middle" as HpcStageId },
];

export const TARGET_CLASS_OPTIONS = [
  ...CLASS_OPTIONS,
  { id: "Alumni", label: "उत्तीर्ण / शाळा सोडलेले (Passed Out / Alumni)", shortLabel: "उत्तीर्ण (Alumni)", stageId: "middle" as HpcStageId },
];

export function getNextClassId(currentClass: string): string {
  const norm = normalizeClassKey(currentClass);
  const idx = CLASS_OPTIONS.findIndex((c) => c.id === norm);
  if (idx === -1) return "2nd";
  if (idx < CLASS_OPTIONS.length - 1) return CLASS_OPTIONS[idx + 1].id;
  return "Alumni";
}

export function getStageForClass(classId: string): HpcStageId {
  const norm = normalizeClassKey(classId);
  const found = CLASS_OPTIONS.find((c) => c.id === norm);
  return found?.stageId || "foundational";
}

export function getStageLabelMarathi(stageId: HpcStageId): string {
  if (stageId === "foundational") return "पायाभूत स्तर (Foundational: १ ते २)";
  if (stageId === "preparatory") return "पूर्वतयारी स्तर (Preparatory: ३ ते ५)";
  return "मध्यम स्तर (Middle: ६ ते ८)";
}

export function getClassLabelMarathi(classId: string): string {
  if (classId === "Alumni") return "उत्तीर्ण (Alumni)";
  const norm = normalizeClassKey(classId);
  return CLASS_OPTIONS.find((c) => c.id === norm)?.shortLabel || classId;
}

export function getNextAcademicYearString(currentYear: string): string {
  const m = String(currentYear || "").match(/(\d{4})\s*[-–/]\s*(\d{2,4})/);
  if (m) {
    const start = parseInt(m[1], 10);
    const nextStart = start + 1;
    const nextEnd = nextStart + 1;
    return `${nextStart}-${nextEnd}`;
  }
  const cur = getCurrentAcademicYear();
  const [s] = cur.split("-");
  const startNum = parseInt(s, 10) || new Date().getFullYear();
  return `${startNum + 1}-${startNum + 2}`;
}

export interface PromotableStudent {
  id: string;
  name: string;
  fullName: string;
  rollNo: string;
  division: string;
  gender: string;
  photoUrl: string;
  currentClass: string;
  academicYear: string;
  medium: string;
  saralId?: string;
}

export interface PromoteStudentsRequest {
  teacherId?: string;
  sourceClass: string;
  sourceYear: string;
  targetClass: string;
  targetYear: string;
  targetDivision?: string; // "" = keep existing
  renumberRollNos: boolean;
  medium: string;
  students: PromotableStudent[];
}

export interface PromoteStudentsResult {
  promotedCount: number;
  skippedCount: number;
  targetClass: string;
  targetYear: string;
  targetStageId: HpcStageId;
}

export async function fetchPromotableStudents(opts: {
  teacherId?: string;
  classId: string;
  medium: string;
  division?: string;
}): Promise<PromotableStudent[]> {
  const resolvedTeacherId = opts.teacherId || getTeacherId();
  const q = query(collection(db, "users"), where("role", "==", "student"));
  const snap = await getDocs(q);

  const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
  const matched = raw.filter((s) => {
    if (s.status === "passed_out" || s.class === "Alumni" || s.currentClass === "Alumni") {
      return false;
    }
    if (resolvedTeacherId && resolvedTeacherId !== "default_teacher") {
      return matchStudentTeacherClassAndMedium(s, resolvedTeacherId, opts.classId, opts.medium);
    }
    return matchStudentClassAndMedium(s, opts.classId, opts.medium);
  });

  const detailsMap: Record<string, any> = {};
  if (matched.length > 0) {
    const detSnaps = await Promise.allSettled(
      matched.map((s) => getDoc(doc(db, "student_details", s.id)))
    );
    detSnaps.forEach((res) => {
      if (res.status === "fulfilled" && res.value.exists()) {
        detailsMap[res.value.id] = res.value.data();
      }
    });
  }

  let list: PromotableStudent[] = matched.map((s) => {
    const d = detailsMap[s.id] || {};
    const div = String(d.division || s.division || "अ").trim();
    return {
      id: s.id,
      name: String(s.fullName || s.name || "विद्यार्थी").trim(),
      fullName: String(s.fullName || s.name || "विद्यार्थी").trim(),
      rollNo: String(s.rollNo || d.rollNo || "0").trim(),
      division: div,
      gender: String(s.gender || d.gender || "Male"),
      photoUrl: String(s.photoUrl || d.photoUrl || ""),
      currentClass: String(s.class || s.currentClass || opts.classId),
      academicYear: String(s.academicYear || ""),
      medium: String(s.medium || opts.medium || "marathi"),
      saralId: String(d.studentId || s.studentId || s.saralId || ""),
    };
  });

  if (opts.division && opts.division !== "all") {
    list = list.filter((s) => s.division === opts.division);
  }

  list.sort((a, b) => (parseInt(a.rollNo, 10) || 999) - (parseInt(b.rollNo, 10) || 999));
  return list;
}

function stripUndefined(obj: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) out[k] = v;
  });
  return out;
}

export async function promoteStudentsBatch(
  req: PromoteStudentsRequest
): Promise<PromoteStudentsResult> {
  const resolvedTeacherId = req.teacherId || getTeacherId();
  const isAlumni = req.targetClass === "Alumni";
  const targetStageId = getStageForClass(isAlumni ? req.sourceClass : req.targetClass);
  const nowIso = new Date().toISOString();
  const schoolSettings = await getHpcSchoolSettings().catch(() => ({} as any));

  let promotedCount = 0;
  let skippedCount = 0;

  for (let i = 0; i < req.students.length; i++) {
    const st = req.students[i];
    const newRollNo = req.renumberRollNos ? String(i + 1) : (st.rollNo || String(i + 1));
    const newDivision = req.targetDivision?.trim() ? req.targetDivision.trim() : (st.division || "अ");

    // Prevent redundant promotion if already in exact same target class & year
    const curNorm = normalizeClassKey(st.currentClass);
    const tgtNorm = normalizeClassKey(req.targetClass);
    if (!isAlumni && curNorm === tgtNorm && st.academicYear === req.targetYear) {
      skippedCount++;
      continue;
    }

    const historyEntry = {
      fromClass: st.currentClass || req.sourceClass,
      fromYear: req.sourceYear,
      toClass: req.targetClass,
      toYear: req.targetYear,
      previousRollNo: st.rollNo || "",
      newRollNo,
      previousDivision: st.division || "",
      newDivision,
      promotedAt: nowIso,
      promotedBy: resolvedTeacherId,
    };

    // 1. Update primary master record (`users/{id}`)
    const userRef = doc(db, "users", st.id);
    const userSnap = await getDoc(userRef);
    const existingUser = userSnap.exists() ? userSnap.data() : {};

    await setDoc(
      userRef,
      {
        class: req.targetClass,
        currentClass: req.targetClass,
        className: req.targetClass,
        academicYear: req.targetYear,
        division: newDivision,
        rollNo: newRollNo,
        srNo: newRollNo,
        status: isAlumni ? "passed_out" : "active",
        promotedAt: nowIso,
        promotionHistory: arrayUnion(historyEntry),
        updatedAt: nowIso,
      },
      { merge: true }
    );

    // 2. Update `student_details/{id}`
    const detRef = doc(db, "student_details", st.id);
    const detSnap = await getDoc(detRef);
    const existingDetails = detSnap.exists() ? detSnap.data() : {};

    await setDoc(
      detRef,
      {
        class: req.targetClass,
        currentClass: req.targetClass,
        academicYear: req.targetYear,
        division: newDivision,
        rollNo: newRollNo,
        status: isAlumni ? "passed_out" : "active",
        updatedAt: nowIso,
      },
      { merge: true }
    );

    // 3. Update secondary `students` or `cce_students` doc ONLY if it already exists
    for (const colName of ["students", "cce_students"]) {
      try {
        const secRef = doc(db, colName, st.id);
        const secSnap = await getDoc(secRef);
        if (secSnap.exists()) {
          await setDoc(
            secRef,
            {
              class: req.targetClass,
              currentClass: req.targetClass,
              academicYear: req.targetYear,
              division: newDivision,
              rollNo: newRollNo,
              status: isAlumni ? "passed_out" : "active",
              updatedAt: nowIso,
            },
            { merge: true }
          );
        }
      } catch {
        // Ignore if optional secondary collection isn't present
      }
    }

    // 4. For active class promotions (not Alumni), initialize fresh HPC profile for new class & year
    if (!isAlumni) {
      const oldHpcProfileSnap = await getDoc(
        doc(db, "hpc_student_profiles", `${st.id}_${req.sourceYear}`)
      ).catch(() => null);
      const oldProf = oldHpcProfileSnap?.exists() ? oldHpcProfileSnap.data() : {};

      const newProfileDocId = `${st.id}_${req.targetYear}`;
      const seededProfile = stripUndefined({
        studentId: st.id,
        academicYear: req.targetYear,
        stageId: targetStageId,
        classId: req.targetClass,
        class: req.targetClass,
        division: newDivision,
        rollNo: newRollNo,
        fullName: oldProf.fullName || st.fullName || existingUser.fullName || "",
        englishName: oldProf.englishName || "",
        gender: oldProf.gender || st.gender || existingDetails.gender || "Male",
        dob: oldProf.dob || existingDetails.dob || existingUser.dob || "",
        bloodGroup: oldProf.bloodGroup || existingDetails.bloodGroup || "",
        caste: oldProf.caste || existingDetails.caste || "",
        category: oldProf.category || existingDetails.category || "",
        religion: oldProf.religion || existingDetails.religion || "",
        minority: oldProf.minority || "",
        cwsn: oldProf.cwsn || "",
        bpl: oldProf.bpl || "",
        birthPlace: oldProf.birthPlace || "",
        saralId: oldProf.saralId || existingDetails.saralId || existingDetails.studentId || "",
        aadhaar: oldProf.aadhaar || existingDetails.aadhar || "",
        aparId: oldProf.aparId || existingDetails.aparId || "",
        penNo: oldProf.penNo || "",
        udidNo: oldProf.udidNo || "",
        regNo: oldProf.regNo || existingDetails.registrationNo || "",
        grNo: oldProf.grNo || existingDetails.grNo || "",
        motherName: oldProf.motherName || existingDetails.motherName || "",
        motherEducation: oldProf.motherEducation || existingDetails.motherEducation || "",
        motherOccupation: oldProf.motherOccupation || existingDetails.motherOccupation || "",
        motherPhone: oldProf.motherPhone || "",
        fatherName: oldProf.fatherName || existingDetails.fatherName || "",
        fatherEducation: oldProf.fatherEducation || existingDetails.fatherEducation || "",
        fatherOccupation: oldProf.fatherOccupation || existingDetails.fatherOccupation || "",
        fatherPhone: oldProf.fatherPhone || existingDetails.phone || "",
        parentName: oldProf.parentName || existingDetails.fatherName || "",
        parentPhone: oldProf.parentPhone || existingDetails.phone || "",
        parentOccupation: oldProf.parentOccupation || existingDetails.fatherOccupation || "",
        parentEducation: oldProf.parentEducation || existingDetails.fatherEducation || "",
        guardianName: oldProf.guardianName || "",
        guardianRelation: oldProf.guardianRelation || "",
        addressLine1: oldProf.addressLine1 || existingDetails.address || "",
        addressLine2: oldProf.addressLine2 || "",
        homeAddress: oldProf.homeAddress || existingDetails.address || "",
        villageOrWard: oldProf.villageOrWard || "",
        studentTaluka: oldProf.studentTaluka || existingDetails.taluka || "",
        studentDistrict: oldProf.studentDistrict || existingDetails.district || "",
        motherTongue: oldProf.motherTongue || existingDetails.motherTongue || "",
        areaType: oldProf.areaType || "",
        photoUrl: oldProf.photoUrl || st.photoUrl || existingDetails.photoUrl || "",
        schoolName: oldProf.schoolName || schoolSettings.schoolName || "",
        udiseNumber: oldProf.udiseNumber || schoolSettings.udise || "",
        cluster: oldProf.cluster || schoolSettings.cluster || "",
        taluka: oldProf.taluka || schoolSettings.taluka || "",
        district: oldProf.district || schoolSettings.district || "",
        headmasterName: oldProf.headmasterName || schoolSettings.headMaster || "",
        teacherName: oldProf.teacherName || schoolSettings.teacherName || "",
        // Reset yearly / class-specific measurements & attendance so teacher fills new class data
        term1Height: "",
        term1Weight: "",
        term2Height: "",
        term2Weight: "",
        monthlyAttendance: {},
        interestsHobbies: "",
        generalObservations: "",
        promotedFrom: {
          classId: req.sourceClass,
          academicYear: req.sourceYear,
          promotedAt: nowIso,
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      if (req.sourceYear === req.targetYear) {
        await setDoc(doc(db, "hpc_student_profiles", newProfileDocId), seededProfile);
      } else {
        await setDoc(doc(db, "hpc_student_profiles", newProfileDocId), seededProfile, { merge: true });
      }

      // 5. If promoted within the SAME academicYear, archive old-class Part B/C & reset so new class starts clean
      if (req.sourceYear === req.targetYear) {
        const s1Id = `${st.id}_${req.targetYear}_session1`;
        const s2Id = `${st.id}_${req.targetYear}_session2`;
        const annId = `${st.id}_${req.targetYear}`;

        try {
          const [s1Snap, s2Snap, annSnap] = await Promise.all([
            getDoc(doc(db, "hpc_assessments", s1Id)),
            getDoc(doc(db, "hpc_assessments", s2Id)),
            getDoc(doc(db, "hpc_annual_summaries", annId)),
          ]);

          const archivePayload: Record<string, any> = {
            studentId: st.id,
            classId: req.sourceClass,
            academicYear: req.sourceYear,
            archivedAt: nowIso,
          };
          if (s1Snap.exists()) archivePayload.session1 = s1Snap.data();
          if (s2Snap.exists()) archivePayload.session2 = s2Snap.data();
          if (annSnap.exists()) archivePayload.annualSummary = annSnap.data();

          if (s1Snap.exists() || s2Snap.exists() || annSnap.exists()) {
            await setDoc(
              doc(db, "hpc_archived_records", `${st.id}_${req.sourceYear}_${req.sourceClass}`),
              archivePayload,
              { merge: true }
            );
          }

          await Promise.all([
            s1Snap.exists() ? deleteDoc(doc(db, "hpc_assessments", s1Id)) : Promise.resolve(),
            s2Snap.exists() ? deleteDoc(doc(db, "hpc_assessments", s2Id)) : Promise.resolve(),
            annSnap.exists() ? deleteDoc(doc(db, "hpc_annual_summaries", annId)) : Promise.resolve(),
          ]);

          if (typeof localStorage !== "undefined") {
            localStorage.removeItem(`hpc_assessment_${s1Id}`);
            localStorage.removeItem(`hpc_assessment_${s2Id}`);
          }
        } catch (archErr) {
          console.warn("HPC archive/reset notice during same-year promotion:", archErr);
        }
      }
    }

    promotedCount++;
  }

  return {
    promotedCount,
    skippedCount,
    targetClass: req.targetClass,
    targetYear: req.targetYear,
    targetStageId,
  };
}
