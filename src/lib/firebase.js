import { initializeApp, getApps, deleteApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import bundledAppletConfig from '../../firebase-applet-config.json' with { type: 'json' };
import { stripDangerousKeys } from './security.js';

export const RUNTIME_FIREBASE_KEY = 'royal_ai_v18_firebase_cfg';

export const appId =
  import.meta.env?.VITE_APP_ID ||
  (typeof globalThis.__app_id !== 'undefined' ? globalThis.__app_id : 'royal-ai-hub-v18');

export let firebaseApp = null;
export let firebaseAuth = null;
export let firebaseDb = null;
export let activeConfigMeta = { configured: false, source: 'none', projectId: '', authDomain: '', databaseId: '(default)' };

function parseConfigCandidate(raw) {
  if (!raw) return null;
  const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const clean = stripDangerousKeys(obj);
  if (!clean || typeof clean !== 'object') return null;
  const apiKey = String(clean.apiKey || '').trim();
  const projectId = String(clean.projectId || '').trim();
  if (!apiKey || !projectId) return null;
  return {
    apiKey,
    authDomain: String(clean.authDomain || `${projectId}.firebaseapp.com`).trim(),
    projectId,
    storageBucket: clean.storageBucket ? String(clean.storageBucket).trim() : undefined,
    messagingSenderId: clean.messagingSenderId ? String(clean.messagingSenderId).trim() : undefined,
    appId: clean.appId ? String(clean.appId).trim() : undefined,
    firestoreDatabaseId: clean.firestoreDatabaseId ? String(clean.firestoreDatabaseId).trim() : '',
  };
}

function readInitialConfig() {
  try {
    const envRaw =
      import.meta.env?.VITE_FIREBASE_CONFIG ||
      (typeof globalThis.__firebase_config !== 'undefined' ? globalThis.__firebase_config : '');
    const parsedEnv = parseConfigCandidate(envRaw);
    if (parsedEnv) return { config: parsedEnv, source: 'env' };
  } catch {
    // Ignore malformed env config
  }
  try {
    const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(RUNTIME_FIREBASE_KEY) : '';
    const parsedLocal = parseConfigCandidate(stored);
    if (parsedLocal) return { config: parsedLocal, source: 'local' };
  } catch {
    // Ignore malformed localStorage config
  }
  try {
    const parsedBundled = parseConfigCandidate(bundledAppletConfig);
    if (parsedBundled) return { config: parsedBundled, source: 'firebase-applet-config' };
  } catch {
    // Ignore malformed bundled config
  }
  return { config: null, source: 'none' };
}

function initFromConfig(config, source) {
  if (!config) {
    firebaseApp = null;
    firebaseAuth = null;
    firebaseDb = null;
    activeConfigMeta = { configured: false, source: 'none', projectId: '', authDomain: '', databaseId: '(default)' };
    return false;
  }
  firebaseApp = getApps().length ? getApps()[0] : initializeApp(config);
  firebaseAuth = getAuth(firebaseApp);
  firebaseDb = config.firestoreDatabaseId
    ? getFirestore(firebaseApp, config.firestoreDatabaseId)
    : getFirestore(firebaseApp);
  activeConfigMeta = {
    configured: true,
    source,
    projectId: config.projectId,
    authDomain: config.authDomain,
    databaseId: config.firestoreDatabaseId || '(default)',
  };
  return true;
}

try {
  const { config, source } = readInitialConfig();
  initFromConfig(config, source);
} catch {
  // Runs cleanly offline-first if runtime config is absent or malformed
}

export function isFirebaseReady() {
  return Boolean(firebaseAuth && firebaseDb);
}

export function getFirebaseMeta() {
  return { ...activeConfigMeta };
}

export async function saveRuntimeFirebaseConfig(rawInput) {
  const parsed = parseConfigCandidate(rawInput);
  if (!parsed) {
    throw new Error('Valid Firebase config needs at least apiKey and projectId.');
  }
  try {
    const existing = getApps()[0];
    if (existing) await deleteApp(existing);
  } catch {
    // Safe ignore if no active app
  }
  localStorage.setItem(RUNTIME_FIREBASE_KEY, JSON.stringify(parsed));
  initFromConfig(parsed, 'local');
  return getFirebaseMeta();
}

export async function clearRuntimeFirebaseConfig() {
  try {
    if (firebaseAuth) await signOut(firebaseAuth).catch(() => {});
    const existing = getApps()[0];
    if (existing) await deleteApp(existing);
  } catch {
    // Safe ignore
  }
  localStorage.removeItem(RUNTIME_FIREBASE_KEY);
  const { config, source } = readInitialConfig();
  initFromConfig(config, source);
  return getFirebaseMeta();
}

export function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google sign-in popup closed before completing.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Auth. Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In provider is disabled. Enable Google in Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while reaching Google Sign-In. Check your internet connection.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'Firebase apiKey is invalid. Double-check your pasted Web App config.';
  }
  return err?.message || 'Google Sign-In failed.';
}

export function buildGoogleProvider() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

export async function signInWithGoogle() {
  if (!firebaseAuth) {
    throw new Error('Connect a Firebase project first to enable live Google Sign-In.');
  }
  const provider = buildGoogleProvider();
  try {
    const cred = await signInWithPopup(firebaseAuth, provider);
    return { user: cred.user, redirected: false };
  } catch (err) {
    if (err?.code === 'auth/popup-blocked') {
      await signInWithRedirect(firebaseAuth, provider);
      return { user: null, redirected: true };
    }
    throw new Error(formatAuthError(err));
  }
}

export async function handleAuthRedirectResult() {
  if (!firebaseAuth) return null;
  try {
    const res = await getRedirectResult(firebaseAuth);
    return res?.user || null;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function signInAsGuest() {
  if (!firebaseAuth) {
    throw new Error('Connect a Firebase project first to use cloud Guest Auth.');
  }
  try {
    const cred = await signInAnonymously(firebaseAuth);
    return cred.user;
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function signOutAccount() {
  if (!firebaseAuth) return;
  await signOut(firebaseAuth);
}
