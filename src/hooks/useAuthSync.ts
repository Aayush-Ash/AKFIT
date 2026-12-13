import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import type {
  SyncResolutionChoice,
  SyncSideSummary,
} from '../components/SyncConflictModal';
import type { SplitExercise } from '../data/fitnessData';
import type { AssessmentProfile } from '../utils/assessmentScoring';
import {
  auth,
  fetchUserProfile,
  isUserVerifiedForFirestore,
  syncUserProfileToCloud,
} from '../lib/firebase';
import { loadLocalSplit, mergeSplitsUnique } from './useSplit';

export const STORAGE_KEY_PROFILE = 'akf_assessment_profile_v1';

export function loadLocalProfile(): AssessmentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AssessmentProfile;
    if (parsed && Array.isArray(parsed.matrixValues) && parsed.answers) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export interface SyncConflictState {
  user: User;
  localData: SyncSideSummary;
  cloudData: SyncSideSummary;
}

interface UseAuthSyncParams {
  savedSplit: SplitExercise[];
  setSavedSplit: (next: SplitExercise[]) => void;
  onNotify: (msg: string) => void;
}

export function useAuthSync({
  savedSplit,
  setSavedSplit,
  onNotify,
}: UseAuthSyncParams) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncingCloud, setSyncingCloud] = useState(false);
  const [profile, setProfile] = useState<AssessmentProfile | null>(loadLocalProfile);
  const [syncConflict, setSyncConflict] = useState<SyncConflictState | null>(null);

  const cloudHydratedRef = useRef(false);
  const debounceSyncRef = useRef<number | null>(null);

  // Subscribe to Firebase Auth state without ever blocking initial render
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        cloudHydratedRef.current = false;
        setSyncConflict(null);
        return;
      }

      setSyncingCloud(true);
      const localProfile = loadLocalProfile();
      const localSplit = loadLocalSplit();

      try {
        const cloudRecord = await fetchUserProfile(nextUser.uid);
        const cloudAssessment = cloudRecord?.assessment ?? null;
        const cloudSplit = cloudRecord?.savedSplit ?? [];

        const hasLocal = Boolean(localProfile || localSplit.length > 0);
        const hasCloud = Boolean(cloudAssessment || cloudSplit.length > 0);

        if (!hasCloud && hasLocal) {
          cloudHydratedRef.current = true;
          if (isUserVerifiedForFirestore(nextUser)) {
            await syncUserProfileToCloud(nextUser, {
              assessment: localProfile,
              savedSplit: localSplit,
            });
            onNotify('Synced your local progress to your account');
          }
        } else if (hasCloud && !hasLocal) {
          if (cloudAssessment) {
            setProfile(cloudAssessment);
            try {
              localStorage.setItem(
                STORAGE_KEY_PROFILE,
                JSON.stringify(cloudAssessment)
              );
            } catch {
              // Ignore storage errors
            }
          }
          if (cloudSplit.length > 0) {
            setSavedSplit(cloudSplit);
          }
          cloudHydratedRef.current = true;
        } else if (hasCloud && hasLocal) {
          const assessmentsDiffer =
            Boolean(localProfile && cloudAssessment) &&
            localProfile!.completedAt !== cloudAssessment!.completedAt;
          const localNames = localSplit.map((s) => s.name).join('|');
          const cloudNames = cloudSplit.map((s) => s.name).join('|');
          const splitsDiffer =
            localSplit.length > 0 && cloudSplit.length > 0 && localNames !== cloudNames;

          if (assessmentsDiffer || splitsDiffer) {
            cloudHydratedRef.current = false;
            setSyncConflict({
              user: nextUser,
              localData: { assessment: localProfile, savedSplit: localSplit },
              cloudData: { assessment: cloudAssessment, savedSplit: cloudSplit },
            });
          } else {
            const mergedAssessment = cloudAssessment ?? localProfile;
            const mergedSplit = cloudSplit.length > 0 ? cloudSplit : localSplit;

            if (mergedAssessment) {
              setProfile(mergedAssessment);
              try {
                localStorage.setItem(
                  STORAGE_KEY_PROFILE,
                  JSON.stringify(mergedAssessment)
                );
              } catch {
                // Ignore storage errors
              }
            }
            setSavedSplit(mergedSplit);
            cloudHydratedRef.current = true;

            const needsUpload =
              (!cloudAssessment && Boolean(localProfile)) ||
              (cloudSplit.length === 0 && localSplit.length > 0);
            if (needsUpload && isUserVerifiedForFirestore(nextUser)) {
              await syncUserProfileToCloud(nextUser, {
                assessment: mergedAssessment,
                savedSplit: mergedSplit,
              });
            }
          }
        } else {
          cloudHydratedRef.current = true;
        }
      } catch (err) {
        console.warn('Cloud profile sync unavailable, keeping local data.', err);
        cloudHydratedRef.current = true;
      } finally {
        setSyncingCloud(false);
      }
    });

    return () => unsub();
  }, [onNotify, setSavedSplit]);

  const resolveSyncConflict = useCallback(
    async (choice: SyncResolutionChoice) => {
      if (!syncConflict) return;
      const { user: conflictUser, localData, cloudData } = syncConflict;

      let chosenAssessment: AssessmentProfile | null = cloudData.assessment;
      let chosenSplit: SplitExercise[] = cloudData.savedSplit;

      if (choice === 'local') {
        chosenAssessment = localData.assessment;
        chosenSplit = localData.savedSplit;
      } else if (choice === 'merge') {
        if (localData.assessment && cloudData.assessment) {
          const localTime = Date.parse(localData.assessment.completedAt) || 0;
          const cloudTime = Date.parse(cloudData.assessment.completedAt) || 0;
          chosenAssessment =
            localTime >= cloudTime ? localData.assessment : cloudData.assessment;
        } else {
          chosenAssessment = localData.assessment ?? cloudData.assessment;
        }
        chosenSplit = mergeSplitsUnique(cloudData.savedSplit, localData.savedSplit);
      }

      setProfile(chosenAssessment);
      setSavedSplit(chosenSplit);
      try {
        if (chosenAssessment) {
          localStorage.setItem(
            STORAGE_KEY_PROFILE,
            JSON.stringify(chosenAssessment)
          );
        } else {
          localStorage.removeItem(STORAGE_KEY_PROFILE);
        }
      } catch {
        // Ignore storage errors
      }

      setSyncConflict(null);
      cloudHydratedRef.current = true;

      if (choice !== 'cloud' && isUserVerifiedForFirestore(conflictUser)) {
        try {
          await syncUserProfileToCloud(conflictUser, {
            assessment: chosenAssessment,
            savedSplit: chosenSplit,
          });
        } catch (err) {
          console.warn('Could not persist merged profile to cloud:', err);
        }
      }

      onNotify(
        choice === 'merge'
          ? 'Merged local and cloud training profiles'
          : choice === 'local'
            ? 'Synced this device to your cloud account'
            : 'Loaded your cloud account profile'
      );
    },
    [syncConflict, onNotify, setSavedSplit]
  );

  // Debounced Firestore sync for verified signed-in users
  useEffect(() => {
    if (!authReady || !user || !cloudHydratedRef.current || syncConflict) return;
    if (!isUserVerifiedForFirestore(user)) return;

    if (debounceSyncRef.current) {
      window.clearTimeout(debounceSyncRef.current);
    }

    debounceSyncRef.current = window.setTimeout(() => {
      syncUserProfileToCloud(user, {
        assessment: profile,
        savedSplit,
      }).catch((err) => {
        console.warn('Background split sync deferred:', err);
      });
    }, 1200);

    return () => {
      if (debounceSyncRef.current) {
        window.clearTimeout(debounceSyncRef.current);
      }
    };
  }, [authReady, user, profile, savedSplit, syncConflict]);

  const saveAssessmentProfile = useCallback(
    (nextProfile: AssessmentProfile, nextSplit: SplitExercise[]) => {
      setProfile(nextProfile);
      try {
        localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(nextProfile));
      } catch {
        // Ignore storage errors
      }

      if (user && isUserVerifiedForFirestore(user)) {
        syncUserProfileToCloud(user, {
          assessment: nextProfile,
          savedSplit: nextSplit,
        }).catch((err) => {
          console.warn('Assessment cloud sync deferred:', err);
        });
      }
    },
    [user]
  );

  const signOutAccount = useCallback(async () => {
    try {
      await signOut(auth);
      onNotify('Signed out — local data stays available on this device');
      return true;
    } catch {
      onNotify('Could not sign out right now');
      return false;
    }
  }, [onNotify]);

  const accountLabel =
    user?.displayName ||
    user?.email?.split('@')[0] ||
    user?.phoneNumber ||
    null;

  return {
    authReady,
    user,
    setUser,
    accountLabel,
    syncingCloud,
    profile,
    syncConflict,
    resolveSyncConflict,
    saveAssessmentProfile,
    signOutAccount,
  };
}
