import { FirebaseApp, initializeApp, getApps, getApp } from "firebase/app";
import { Analytics, getAnalytics } from "firebase/analytics";
import { Auth, getAuth } from "firebase/auth";
import {
  Firestore,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "firebase/functions";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration with fallback values for production resilience
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCfVSQggxj-kZ2yJAW2xB0BcupzfCJsowU",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "education-89c54.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "education-89c54",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "education-89c54.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "292663641725",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:292663641725:web:076b161074bb891513d314",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-S4WJTJZ4XC",
};

// Initialize Firebase safely to avoid duplicate app errors in HMR/SSR
const isConfigured = !!firebaseConfig.apiKey;
export const app = isConfigured ? (!getApps().length ? initializeApp(firebaseConfig) : getApp()) : null as any;

export let auth = null as unknown as Auth;
export let db = null as unknown as Firestore;
export let storage: any = null;
export let functions: any = null;

if (app) {
  try {
    auth = getAuth(app);
    try {
      db = initializeFirestore(app, {
        ignoreUndefinedProperties: true,
        ...(typeof window !== "undefined"
          ? {
              localCache: persistentLocalCache({
                tabManager: persistentMultipleTabManager(),
              }),
            }
          : {}),
      });
    } catch {
      db = getFirestore(app);
    }
    storage = getStorage(app);
    // Use explicit region us-central1
    functions = getFunctions(app, "us-central1");
  } catch (error) {
    console.warn("Firebase services failed to initialize:", error);
  }
} else {
  console.warn("Firebase is not configured. Missing API key.");
}

// Connect to emulator in development if specified
if (import.meta.env.DEV) {
  if (import.meta.env.VITE_USE_FIREBASE_EMULATOR === "true") {
    connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  }
  
  // Set max retry time to 10 seconds to prevent infinite hanging on CORS/Network errors
  storage.maxUploadRetryTime = 10000;
}

// Pre-bind the Firebase Callable Function wrapper
export const generateAIResponseCallable = httpsCallable(functions, "generateAIResponse");

export let analytics: Analytics | null = null;

if (typeof window !== "undefined") {
  // Analytics can fail in certain network environments (e.g. firewalls/VPNs)
  try {
    analytics = getAnalytics(app);
  } catch (analyticsError) {
    console.warn("Firebase Analytics failed to initialize:", analyticsError);
  }
}
