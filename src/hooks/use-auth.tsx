import { useState, useEffect, createContext, useContext } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { clearGlobalTeacherCache } from "@/utils/schoolProfileHelper";
import { invalidateTeacherAccessCache } from "@/utils/firestoreReadCache";

interface UserProfile {
  fullName: string;
  role: "teacher" | "student" | "admin" | "uploader";
  usid?: string;
  email: string;
  class?: string;
  [key: string]: any;
}

interface AuthContextType {
  user:
    | User
    | null
    | {
        email: string;
        uid: string;
        displayName: string;
        photoURL?: string | null;
      };
  profile: UserProfile | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("sqaaf_teacher_profile");
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          return null;
        }
      }
    }
    return null;
  });
  const [loading, setLoading] = useState(true);

  const updateProfileState = (prof: UserProfile | null) => {
    if (typeof window !== "undefined") {
      if (prof) {
        const saved = localStorage.getItem("sqaaf_teacher_profile");
        let merged = { ...prof };
        if (saved) {
          try {
            const parsed = JSON.parse(saved);
            const sameUid = Boolean(parsed?.uid && prof.uid && parsed.uid === prof.uid);
            const sameEmail = Boolean(parsed?.email && prof.email && parsed.email === prof.email);
            if (parsed && (sameUid || sameEmail)) {
              merged = { ...parsed, ...prof };
            }
          } catch (e) {
            console.error("Failed to parse saved teacher profile", e);
          }
        }
        setProfile(merged);
        localStorage.setItem("sqaaf_teacher_profile", JSON.stringify(merged));
      } else {
        setProfile(null);
        localStorage.removeItem("sqaaf_teacher_profile");
      }
    } else {
      setProfile(prof);
    }
  };

  useEffect(() => {
    // Check for hardcoded Super Admin session
    const isSuperAdmin = sessionStorage.getItem("is_super_admin");
    if (isSuperAdmin === "true") {
      setUser({
        email: "superadmin123@gmail.com",
        uid: "superadmin-fix",
        displayName: "Super Admin",
      });
      updateProfileState({
        fullName: "Super Admin",
        role: "admin",
        email: "superadmin123@gmail.com",
      });
      setLoading(false);
      return;
    }

    if (!auth) {
      console.warn("Auth service is not initialized. User will not be logged in.");
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setLoading(true);
        if (typeof window !== "undefined") {
          const prevTeacherId = localStorage.getItem("current_teacher_id");
          if (prevTeacherId && prevTeacherId !== user.uid) {
            clearGlobalTeacherCache();
            invalidateTeacherAccessCache();
          }
          localStorage.setItem("current_teacher_id", user.uid);
        }
        setUser(user);
        try {
          // Try to fetch from 'teachers' collection first, then 'users' (students)
          const teacherDoc = await getDoc(doc(db, "teachers", user.uid));
          if (teacherDoc.exists()) {
            const tData = teacherDoc.data();
            updateProfileState({
              ...tData,
              uid: user.uid,
              id: user.uid,
              fullName: tData.fullName || tData.teacherName || user.displayName || "",
              email: tData.email || user.email || "",
              role: "teacher",
            } as UserProfile);
          } else {
            const studentDoc = await getDoc(doc(db, "users", user.uid));
            if (studentDoc.exists()) {
              const data = studentDoc.data();
              updateProfileState({
                ...data,
                uid: user.uid,
                id: user.uid,
                fullName: data.fullName || data.teacherName || user.displayName || "",
                email: data.email || user.email || "",
                role: data.role || "student",
              } as UserProfile);
            } else {
              // Ensure every logged-in user has a Firestore record so real user count increments automatically
              setDoc(
                doc(db, "users", user.uid),
                {
                  uid: user.uid,
                  email: user.email || "",
                  fullName: user.displayName || "",
                  role: "teacher",
                  createdAt: new Date().toISOString(),
                },
                { merge: true }
              ).catch(() => {});
              updateProfileState({
                uid: user.uid,
                id: user.uid,
                fullName: user.displayName || "Demo User",
                role: "teacher",
                email: user.email || "",
              });
            }
          }
        } catch (error) {
          console.error(
            "Failed to fetch user profile (possible Firestore Rules issue):",
            error,
          );
          // Fallback for showcase if Firestore fails (e.g. missing permissions)
          updateProfileState({
            uid: user.uid,
            id: user.uid,
            fullName: user.displayName || "Demo User",
            role: "teacher",
            email: user.email || "",
          });
        }
      } else {
        setUser(null);
        updateProfileState(null);
        clearGlobalTeacherCache();
        invalidateTeacherAccessCache();
        if (typeof window !== "undefined") {
          try {
            Object.keys(sessionStorage).forEach((key) => {
              if (key.startsWith("unlocked_section_")) {
                sessionStorage.removeItem(key);
              }
            });
          } catch (e) {}
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
