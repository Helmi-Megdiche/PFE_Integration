import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { exchangeBridgeToken } from '@/lib/bridgeClient';
import { clearChildIdMap } from '@/lib/childMapping';
import {
  clearPfeToken,
  getPfeToken,
  savePfeToken,
} from '@/lib/pfeConfig';
import { getToken, deleteToken, getUserId } from '@/lib/TokenManager';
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
    return null;
  }
  try {
    const result = await exchangeBridgeToken(growsafeToken.trim());
    await savePfeToken(result.pfeToken);
    return result.pfeToken;
  } catch (error) {
    if (__DEV__) {
      console.warn('PFE bridge failed — AI features disabled until PFE backend is up:', error);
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
    if (!token) {
      setPfeToken(null);
      setPfeBridgeReady(false);
      return false;
    }
    const exchanged = await tryBridgeExchange(token);
    setPfeToken(exchanged);
    setPfeBridgeReady(!!exchanged);
    return !!exchanged;
  };

  useEffect(() => {
    const loadSession = async () => {
      try {
        const token = await getToken();
        const userId = await getUserId();
        const storedPfe = await getPfeToken();

        if (token && userId) {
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
              setPfeToken(storedPfe);
              setPfeBridgeReady(true);
            } else {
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
    const sessionData: SessionData = {
      parent: data.parent,
      token: data.token,
      timestamp: data.timestamp || new Date().toISOString(),
    };

    await AsyncStorage.setItem('session', JSON.stringify(sessionData));
    setSession(sessionData);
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
