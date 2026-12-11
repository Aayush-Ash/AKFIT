import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { SplitExercise } from '../data/fitnessData';
import type { AssessmentProfile } from '../utils/assessmentScoring';

const app = initializeApp(firebaseConfig);

// CRITICAL: Always pass the explicit provisioned firestoreDatabaseId
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity test (required by Firebase integration contract)
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function isUserVerifiedForFirestore(user: User | null): boolean {
  if (!user) return false;
  return Boolean(user.emailVerified || (user.phoneNumber && user.phoneNumber.length >= 6));
}

export function detectAuthMethod(user: User): 'google' | 'email' | 'phone' {
  const providers = user.providerData.map((p) => p.providerId);
  if (providers.includes('google.com')) return 'google';
  if (providers.includes('phone') || user.phoneNumber) return 'phone';
  return 'email';
}

export interface CloudUserRecord {
  uid: string;
  displayName: string;
  authMethod: 'google' | 'email' | 'phone';
  hasAssessment: boolean;
  assessment: AssessmentProfile | null;
  savedSplit: SplitExercise[];
}

function sanitizeDisplayName(user: User): string {
  const raw =
    user.displayName ||
    (user.email ? user.email.split('@')[0] : '') ||
    user.phoneNumber ||
    'Athlete';
  return raw.trim().slice(0, 80) || 'Athlete';
}

function sanitizeSplit(split: SplitExercise[]): SplitExercise[] {
  return split.slice(0, 25).map((item) => ({
    id: String(item.id).slice(0, 64),
    name: String(item.name).slice(0, 120),
    setsReps: String(item.setsReps).slice(0, 48),
    cue: String(item.cue).slice(0, 200),
    restSeconds: Math.max(10, Math.min(600, Number(item.restSeconds) || 90)),
    done: Boolean(item.done),
  }));
}

export async function fetchUserProfile(
  uid: string
): Promise<CloudUserRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      displayName: String(data.displayName ?? 'Athlete'),
      authMethod: (data.authMethod as 'google' | 'email' | 'phone') ?? 'google',
      hasAssessment: Boolean(data.hasAssessment),
      assessment: (data.assessment as AssessmentProfile) ?? null,
      savedSplit: Array.isArray(data.savedSplit)
        ? (data.savedSplit as SplitExercise[])
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncUserProfileToCloud(
  user: User,
  payload: {
    assessment: AssessmentProfile | null;
    savedSplit: SplitExercise[];
  }
): Promise<void> {
  if (!isUserVerifiedForFirestore(user)) return;

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const cleanSplit = sanitizeSplit(payload.savedSplit);
  const cleanName = sanitizeDisplayName(user);
  const authMethod = detectAuthMethod(user);

  try {
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      await setDoc(docRef, {
        uid: user.uid,
        displayName: cleanName,
        authMethod,
        hasAssessment: Boolean(payload.assessment),
        assessment: payload.assessment ?? null,
        savedSplit: cleanSplit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName: cleanName,
        authMethod,
        hasAssessment: Boolean(payload.assessment),
        assessment: payload.assessment ?? null,
        savedSplit: cleanSplit,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
