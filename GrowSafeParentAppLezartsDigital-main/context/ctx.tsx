import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { exchangeBridgeToken } from '@/lib/bridgeClient';
import { clearChildIdMap } from '@/lib/childMapping';
import { debugLog, summarizeJwt } from '@/lib/debugLog';
import {
  clearPfeToken,
  getPfeToken,
  savePfeToken,
} from '@/lib/pfeConfig';
import { getToken, deleteToken, getUserId } from '@/lib/TokenManager';
import { isJwtExpired } from '@/lib/jwtUtils';
import { getParentById } from '@/service/auth';

export interface SessionData {
  parent: Record<string, unknown>;
  token: string;
  timestamp: string;
}

interface SessionContextValue {
  session: SessionData | null;
  pfeToken: string | null;
  pfeBridgeReady: boolean;
  isLoading: boolean;
  signIn: (data: SessionData) => Promise<void>;
  signOut: () => Promise<void>;
  updateSession: (parentData: Record<string, unknown>) => Promise<void>;
  refreshSession: () => Promise<SessionData | undefined>;
  syncPfeBridge: (growsafeToken?: string) => Promise<boolean>;
}

const AuthContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useSession must be used within SessionProvider');
  }
  return ctx;
}

async function tryBridgeExchange(growsafeToken: string): Promise<string | null> {
  if (!growsafeToken?.trim()) {
    debugLog.authWarn('bridge skipped — no GrowSafe token');
    return null;
  }
  try {
    const result = await exchangeBridgeToken(growsafeToken.trim());
    await savePfeToken(result.pfeToken);
    debugLog.auth('bridge ready', {
      role: result.role,
      pfeUserId: result.pfeUserId,
      pfeChildId: result.pfeChildId ?? null,
    });
    return result.pfeToken;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/401|Invalid GrowSafe token/i.test(message)) {
      await clearPfeToken();
      debugLog.authWarn('bridge rejected GrowSafe JWT — logout and login again', {
        growsafeJwt: summarizeJwt(growsafeToken),
        error: message,
      });
    } else if (/409|different role/i.test(message)) {
      debugLog.authWarn('bridge email/role conflict — PFE backend should use bridge-scoped email', {
        growsafeJwt: summarizeJwt(growsafeToken),
        error: message,
      });
    } else {
      debugLog.authWarn('bridge failed — AI features disabled', {
        growsafeJwt: summarizeJwt(growsafeToken),
        error: message,
      });
    }
    return null;
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [pfeToken, setPfeToken] = useState<string | null>(null);
  const [pfeBridgeReady, setPfeBridgeReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const syncPfeBridge = async (growsafeToken?: string): Promise<boolean> => {
    const token = growsafeToken ?? session?.token ?? (await getToken());
    debugLog.auth('syncPfeBridge', {
      source: growsafeToken ? 'argument' : session?.token ? 'session' : 'secure-store',
      hasToken: !!token,
      growsafeJwt: summarizeJwt(token),
    });
    if (!token) {
      setPfeToken(null);
      setPfeBridgeReady(false);
      return false;
    }
    const exchanged = await tryBridgeExchange(token);
    setPfeToken(exchanged);
    setPfeBridgeReady(!!exchanged);
    debugLog.auth('syncPfeBridge result', { ready: !!exchanged });
    return !!exchanged;
  };

  useEffect(() => {
    const loadSession = async () => {
      try {
        const token = await getToken();
        const userId = await getUserId();
        const storedPfe = await getPfeToken();

        if (token && userId) {
          if (isJwtExpired(token)) {
            debugLog.authWarn('session restore blocked — GrowSafe JWT expired', {
              userId,
              growsafeJwt: summarizeJwt(token),
            });
            await AsyncStorage.removeItem('session');
            await deleteToken();
            await clearPfeToken();
            await clearChildIdMap();
            setSession(null);
            setPfeToken(null);
            setPfeBridgeReady(false);
            return;
          }

          try {
            const userData = await getParentById(userId);
            const sessionData: SessionData = {
              parent: userData,
              token,
              timestamp: new Date().toISOString(),
            };

            await AsyncStorage.setItem('session', JSON.stringify(sessionData));
            setSession(sessionData);

            if (storedPfe) {
              debugLog.auth('restored cached PFE token', {
                pfeJwt: summarizeJwt(storedPfe),
              });
              setPfeToken(storedPfe);
              setPfeBridgeReady(true);
            } else {
              debugLog.auth('no cached PFE token — running bridge exchange');
              await syncPfeBridge(token);
            }
          } catch (error) {
            console.error('Failed to fetch user data:', error);
            const saved = await AsyncStorage.getItem('session');
            if (saved) {
              const parsed = JSON.parse(saved) as SessionData;
              setSession(parsed);
              if (storedPfe) {
                setPfeToken(storedPfe);
                setPfeBridgeReady(true);
              } else if (parsed.token) {
                await syncPfeBridge(parsed.token);
              }
            }
          }
        } else {
          await AsyncStorage.removeItem('session');
          setSession(null);
          setPfeToken(null);
          setPfeBridgeReady(false);
        }
      } catch (error) {
        console.error('Error loading session:', error);
        setSession(null);
        setPfeToken(null);
        setPfeBridgeReady(false);
      } finally {
        setIsLoading(false);
      }
    };

    void loadSession();
  }, []);

  const signIn = async (data: SessionData) => {
    debugLog.auth('signIn', {
      userId: (data.parent as { idp?: number })?.idp,
      growsafeJwt: summarizeJwt(data.token),
    });
    const sessionData: SessionData = {
      parent: data.parent,
      token: data.token,
      timestamp: data.timestamp || new Date().toISOString(),
    };

    await AsyncStorage.setItem('session', JSON.stringify(sessionData));
    setSession(sessionData);
    await clearPfeToken();
    await syncPfeBridge(sessionData.token);
  };

  const updateSession = async (parentData: Record<string, unknown>) => {
    const updated: SessionData = {
      parent: {
        ...(session?.parent || {}),
        ...parentData,
      },
      token: session?.token ?? '',
      timestamp: session?.timestamp ?? new Date().toISOString(),
    };
    await AsyncStorage.setItem('session', JSON.stringify(updated));
    setSession(updated);
  };

  const refreshSession = async () => {
    const userId = await getUserId();
    if (userId && session?.token) {
      const userData = await getParentById(userId);
      const updated: SessionData = {
        parent: userData,
        token: session.token,
        timestamp: new Date().toISOString(),
      };
      await AsyncStorage.setItem('session', JSON.stringify(updated));
      setSession(updated);
      return updated;
    }
    return undefined;
  };

  const signOut = async () => {
    debugLog.auth('signOut');
    await AsyncStorage.removeItem('session');
    await deleteToken();
    await clearPfeToken();
    await clearChildIdMap();
    setSession(null);
    setPfeToken(null);
    setPfeBridgeReady(false);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        pfeToken,
        pfeBridgeReady,
        signIn,
        signOut,
        updateSession,
        refreshSession,
        syncPfeBridge,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
