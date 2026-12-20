import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL } from '../../shared/domain';
import { auth, db, googleProvider } from '../lib/firebase';
import {
  fetchAdminCredentialRecord,
  fetchUserProfile,
  saveAdminCredentialRecord,
  type AdminCredentialPayload,
  type UserProfileRecord,
} from '../lib/washoService';

export type AdminCredentialSource = 'env' | 'claimed' | 'unclaimed';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfileRecord | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminRole: 'super_admin' | 'operator' | null;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  // Sesi Username & Password Admin (disimpan hanya di memori React)
  adminSessionToken: string | null;
  adminSessionActive: boolean;
  adminUsername: string | null;
  adminConfigured: boolean;
  adminSource: AdminCredentialSource;
  adminStatusReady: boolean;
  refreshAdminStatus: () => Promise<void>;
  bootstrapAdminCredentials: (username: string, password: string) => Promise<void>;
  loginAdminWithCredentials: (username: string, password: string) => Promise<void>;
  updateAdminCredentials: (
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ) => Promise<void>;
  logoutAdminCredentials: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [adminRole, setAdminRole] = useState<'super_admin' | 'operator' | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState(false);
  const [adminSource, setAdminSource] = useState<AdminCredentialSource>('unclaimed');
  const [adminStatusReady, setAdminStatusReady] = useState(false);

  const pendingCredentialPayloadRef = useRef<AdminCredentialPayload | null>(null);
  const hydratedOnceRef = useRef(false);

  const refreshAdminStatus = useCallback(async (tokenOverride?: string | null) => {
    const tokenToCheck = tokenOverride !== undefined ? tokenOverride : adminSessionToken;
    try {
      const res = await fetch('/api/admin/status', {
        headers: tokenToCheck ? { Authorization: `Bearer ${tokenToCheck}` } : undefined,
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        configured: boolean;
        source: AdminCredentialSource;
        authenticated: boolean;
        username: string | null;
      };
      setAdminConfigured(Boolean(data.configured));
      setAdminSource(data.source ?? 'unclaimed');
      if (data.authenticated && data.username) {
        setAdminUsername(data.username);
      } else if (tokenToCheck) {
        setAdminSessionToken(null);
        setAdminUsername(null);
      }
    } catch {
      // Keep prior state gracefully
    } finally {
      setAdminStatusReady(true);
    }
  }, [adminSessionToken]);

  useEffect(() => {
    void refreshAdminStatus(null);
  }, []);

  const loadUserContext = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setProfile(null);
      setAdminRole(null);
      return;
    }

    try {
      const userProfile = await fetchUserProfile(firebaseUser.uid);
      setProfile(userProfile);
    } catch {
      setProfile(null);
    }

    if (firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      setAdminRole('super_admin');
      return;
    }

    if (firebaseUser.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminSnap.exists()) {
          const role = adminSnap.data().role;
          setAdminRole(role === 'super_admin' ? 'super_admin' : 'operator');
          return;
        }
      } catch {
        // Non-admin user receives permission denied when checking unrelated admin docs; ignore safely
      }
    }
    setAdminRole(null);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      await loadUserContext(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserContext]);

  const isAdmin = adminRole !== null;
  const isSuperAdmin = adminRole === 'super_admin';

  // Sinkronkan hash kredensial admin dengan Firestore bila akun Google Super Admin terhubung
  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;

    let cancelled = false;
    const syncAdminCredentials = async () => {
      const actorEmail = user.email || 'admin';
      if (pendingCredentialPayloadRef.current) {
        try {
          await saveAdminCredentialRecord(pendingCredentialPayloadRef.current, actorEmail);
          pendingCredentialPayloadRef.current = null;
        } catch {
          // Best-effort Firestore backup
        }
      }

      if (!hydratedOnceRef.current && adminStatusReady && !adminConfigured && isSuperAdmin) {
        hydratedOnceRef.current = true;
        try {
          const stored = await fetchAdminCredentialRecord();
          if (!stored || cancelled) return;
          const idToken = await user.getIdToken();
          const res = await fetch('/api/admin/hydrate', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify(stored),
          });
          if (res.ok && !cancelled) {
            await refreshAdminStatus();
          }
        } catch {
          // Ignore if no stored credential yet
        }
      }
    };

    void syncAdminCredentials();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAdmin, isSuperAdmin, adminStatusReady, adminConfigured, refreshAdminStatus]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const token = await cred.user.getIdToken();
      await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menyelesaikan proses masuk.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(message);
      }
    }
  }, []);

  const bootstrapAdminCredentials = useCallback(
    async (username: string, password: string) => {
      const res = await fetch('/api/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        source?: AdminCredentialSource;
        credentialPayload?: AdminCredentialPayload;
        error?: string;
      };
      if (!res.ok || !data.token || !data.username) {
        throw new Error(data.error || 'Gagal membuat username dan password admin.');
      }

      setAdminSessionToken(data.token);
      setAdminUsername(data.username);
      setAdminConfigured(true);
      setAdminSource(data.source ?? 'claimed');

      if (data.credentialPayload) {
        if (user && isAdmin) {
          await saveAdminCredentialRecord(data.credentialPayload, user.email || 'admin').catch(
            () => {
              pendingCredentialPayloadRef.current = data.credentialPayload ?? null;
            }
          );
        } else {
          pendingCredentialPayloadRef.current = data.credentialPayload;
        }
      }
    },
    [user, isAdmin]
  );

  const loginAdminWithCredentials = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username.trim(), password }),
    });
    const data = (await res.json()) as {
      token?: string;
      username?: string;
      source?: AdminCredentialSource;
      error?: string;
    };
    if (!res.ok || !data.token || !data.username) {
      throw new Error(data.error || 'Username atau password admin tidak sesuai.');
    }
    setAdminSessionToken(data.token);
    setAdminUsername(data.username);
    setAdminConfigured(true);
    setAdminSource(data.source ?? 'claimed');
  }, []);

  const updateAdminCredentials = useCallback(
    async (currentPassword: string, newUsername: string, newPassword: string) => {
      if (!adminSessionToken) {
        throw new Error('Sesi admin tidak aktif. Silakan masuk ulang terlebih dahulu.');
      }
      const res = await fetch('/api/admin/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSessionToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: newUsername.trim(),
          newPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        username?: string;
        source?: AdminCredentialSource;
        credentialPayload?: AdminCredentialPayload;
        error?: string;
      };
      if (!res.ok || !data.token || !data.username) {
        throw new Error(data.error || 'Gagal memperbarui username dan password admin.');
      }

      setAdminSessionToken(data.token);
      setAdminUsername(data.username);
      setAdminSource(data.source ?? 'claimed');

      if (data.credentialPayload && user && isAdmin) {
        await saveAdminCredentialRecord(data.credentialPayload, user.email || 'admin').catch(
          () => {
            pendingCredentialPayloadRef.current = data.credentialPayload ?? null;
          }
        );
      }
    },
    [adminSessionToken, user, isAdmin]
  );

  const logoutAdminCredentials = useCallback(async () => {
    const currentToken = adminSessionToken;
    setAdminSessionToken(null);
    setAdminUsername(null);
    if (currentToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => {});
    }
  }, [adminSessionToken]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await logoutAdminCredentials();
    if (user) {
      await signOut(auth);
    }
  }, [logoutAdminCredentials, user]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadUserContext(user);
    }
  }, [user, loadUserContext]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        isAdmin,
        isSuperAdmin,
        adminRole,
        authError,
        signInWithGoogle,
        signOutUser,
        refreshProfile,
        adminSessionToken,
        adminSessionActive: Boolean(adminSessionToken),
        adminUsername,
        adminConfigured,
        adminSource,
        adminStatusReady,
        refreshAdminStatus: () => refreshAdminStatus(),
        bootstrapAdminCredentials,
        loginAdminWithCredentials,
        updateAdminCredentials,
        logoutAdminCredentials,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
