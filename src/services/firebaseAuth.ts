import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { app, auth } from './firebaseClient';

export const DEFAULT_FIREBASE_APP_NAME = '[DEFAULT]';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account consent',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// In-memory per-account OAuth access token cache (never persisted to localStorage/sessionStorage)
const accountAccessTokens = new Map<string, string>();

function getOrCreateSlotApp(slotName: string): FirebaseApp {
  if (!slotName || slotName === DEFAULT_FIREBASE_APP_NAME) {
    return app;
  }
  const existing = getApps().find((a) => a.name === slotName);
  return existing ?? initializeApp(firebaseConfig, slotName);
}

function getSlotAuth(slotName: string): Auth {
  return getAuth(getOrCreateSlotApp(slotName));
}

function buildReadOnlyGmailProvider(options?: {
  loginHint?: string;
  scopeMode?: 'readonly' | 'modify';
}): GoogleAuthProvider {
  const gmailProvider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    gmailProvider.addScope(scope);
  }
  if (options?.scopeMode === 'modify') {
    gmailProvider.addScope('https://www.googleapis.com/auth/gmail.modify');
  }
  const customParams: Record<string, string> = {
    prompt: options?.loginHint ? 'consent' : 'select_account consent',
  };
  if (options?.loginHint) {
    customParams.login_hint = options.loginHint;
  }
  gmailProvider.setCustomParameters(customParams);
  return gmailProvider;
}

export function formatFirebaseOAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in window was closed before completing permission. No Gmail account was connected.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for VaaniSetu and try again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled because another Google sign-in window was opened.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Google. Check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized in Google OAuth settings for sign-in.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is currently not enabled in the Firebase OAuth configuration.';
    case 'auth/account-exists-with-different-credential':
      return 'This email is linked with a different sign-in method in this configuration.';
    default:
      if (err instanceof Error && err.message.trim()) {
        return err.message;
      }
      return 'Could not connect this Gmail account. Please try again.';
  }
}

export const getAccountAccessToken = (accountId: string): string | null => {
  return accountAccessTokens.get(accountId) ?? null;
};

export const setAccountAccessToken = (accountId: string, token: string): void => {
  if (accountId && token) {
    accountAccessTokens.set(accountId, token);
  }
};

export const clearAccountAccessToken = (accountId: string): void => {
  accountAccessTokens.delete(accountId);
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        accountAccessTokens.set(user.uid, cachedAccessToken);
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain read-only Gmail access token from Google.');
    }
    cachedAccessToken = credential.accessToken;
    accountAccessTokens.set(result.user.uid, credential.accessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (err) {
    throw new Error(formatFirebaseOAuthError(err));
  } finally {
    isSigningIn = false;
  }
};

export const connectGmailAccountOAuth = async (options?: {
  slotName?: string;
  loginHint?: string;
  scopeMode?: 'readonly' | 'modify';
}): Promise<{
  accountId: string;
  email: string;
  displayName?: string;
  slotName: string;
  accessToken: string;
}> => {
  const targetSlot =
    options?.slotName ??
    (!auth.currentUser
      ? DEFAULT_FIREBASE_APP_NAME
      : `gmail-slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  const targetAuth = getSlotAuth(targetSlot);
  const gmailProvider = buildReadOnlyGmailProvider({
    loginHint: options?.loginHint,
    scopeMode: options?.scopeMode,
  });

  try {
    if (targetSlot === DEFAULT_FIREBASE_APP_NAME) {
      isSigningIn = true;
    }
    const result = await signInWithPopup(targetAuth, gmailProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google did not return a read-only Gmail access token. Please ensure Gmail read-only permission is checked.'
      );
    }

    const email = result.user.email?.trim();
    if (!email) {
      throw new Error('Google did not return an email address for this account.');
    }

    if (targetSlot === DEFAULT_FIREBASE_APP_NAME) {
      cachedAccessToken = credential.accessToken;
    }
    accountAccessTokens.set(result.user.uid, credential.accessToken);

    return {
      accountId: result.user.uid,
      email,
      displayName: result.user.displayName ?? undefined,
      slotName: targetSlot,
      accessToken: credential.accessToken,
    };
  } catch (err) {
    throw new Error(formatFirebaseOAuthError(err));
  } finally {
    if (targetSlot === DEFAULT_FIREBASE_APP_NAME) {
      isSigningIn = false;
    }
  }
};

export const disconnectGmailAccountAuth = async (
  slotName: string,
  accountId: string
): Promise<void> => {
  accountAccessTokens.delete(accountId);
  if (!slotName || slotName === DEFAULT_FIREBASE_APP_NAME) {
    cachedAccessToken = null;
    try {
      await auth.signOut();
    } catch {
      // Ignore sign-out errors if session was already cleared
    }
    return;
  }

  const existingApp = getApps().find((a) => a.name === slotName);
  if (existingApp) {
    try {
      await getAuth(existingApp).signOut();
    } catch {
      // Ignore secondary slot sign-out errors
    }
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const logoutGoogle = async (): Promise<void> => {
  cachedAccessToken = null;
  if (auth.currentUser?.uid) {
    accountAccessTokens.delete(auth.currentUser.uid);
  }
  await auth.signOut();
};

export const subscribeAuthUser = (
  onUserChange: (identity: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
    user: User | null;
  }) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      onUserChange({
        uid: user.uid,
        email: user.email ?? undefined,
        emailVerified: user.emailVerified,
        user,
      });
    } else {
      onUserChange({ uid: null, email: undefined, emailVerified: false, user: null });
    }
  });
};


