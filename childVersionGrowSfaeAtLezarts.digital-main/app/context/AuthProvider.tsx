import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setupAuthenticatedApi } from '../../src/auth/setupApiClient';
import { tokenStorage } from '../../src/auth/tokenStorage';
import { getApiBaseUrl } from '../../src/config/apiConfig';
import { exchangeBridgeToken } from '../../src/services/bridgeClient';
import {
  attachChildIpSync,
  bootstrapChildDeviceServices,
  detachChildIpSync,
  syncChildIpWithBackend,
} from '../../src/services/childDeviceBootstrap';

interface User {
  idenf: number;
  nom: string;
  email: string;
  prenom: string;
  image?: string;
  motpasse: string;
  ip: string;
  uniqueCode: string;
  idp: number;
  token: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  pfeToken: string | null;
  pfeChildId: string | null;
  login: (
    idenf: number,
    nom: string,
    prenom: string,
    email: string,
    image: string,
    motpasse: string,
    ip: string,
    uniqueCode: string,
    idp: number,
    token: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const cleanUniqueCode = (value: any) => {
  if (value === null || value === undefined) return '';

  const stringValue = String(value).trim();

  if (
    stringValue === '' ||
    stringValue === '0' ||
    stringValue.toLowerCase() === 'null' ||
    stringValue.toLowerCase() === 'undefined'
  ) {
    return '';
  }

  return stringValue;
};

const normalizeUser = (data: any): User => {
  const source = data?.enfant || data?.user || data || {};

  return {
    idenf: Number(source?.idenf ?? source?.id ?? 0),
    nom: String(source?.nom ?? ''),
    prenom: String(source?.prenom ?? ''),
    email: String(source?.email ?? ''),
    image: source?.image ?? '',
    motpasse: String(source?.motpasse ?? ''),
    ip: String(source?.ip ?? ''),
    uniqueCode: cleanUniqueCode(
      source?.uniqueCode ?? source?.uniquecode ?? data?.uniqueCode ?? data?.uniquecode
    ),
    idp: Number(source?.idp ?? 0),
    token: String(data?.token ?? source?.token ?? ''),
  };
};

async function syncPfeBridgeToken(growsafeToken: string): Promise<{
  pfeToken: string | null;
  pfeChildId: string | null;
}> {
  if (!growsafeToken?.trim()) {
    return { pfeToken: null, pfeChildId: null };
  }

  try {
    const result = await exchangeBridgeToken(growsafeToken.trim());
    await tokenStorage.setToken(result.pfeToken);
    if (result.pfeChildId) {
      await tokenStorage.setChildId(String(result.pfeChildId));
    }
    setupAuthenticatedApi({
      baseUrl: getApiBaseUrl(),
      getAccessToken: () => tokenStorage.getToken(),
    });
    if (__DEV__) {
      console.log('[bridge] PFE token exchanged', {
        role: result.role,
        pfeChildId: result.pfeChildId ?? null,
      });
    }
    return {
      pfeToken: result.pfeToken,
      pfeChildId: result.pfeChildId ? String(result.pfeChildId) : null,
    };
  } catch (error) {
    if (__DEV__) {
      console.warn('[bridge] exchange failed (SafeGuard AI disabled until PFE backend is up):', error);
    }
    return { pfeToken: null, pfeChildId: null };
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pfeToken, setPfeToken] = useState<string | null>(null);
  const [pfeChildId, setPfeChildId] = useState<string | null>(null);

  useEffect(() => {
    const loadUser = async () => {
      try {
        await bootstrapChildDeviceServices();
        const storedUser = await AsyncStorage.getItem('user');

        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          const normalizedUser = normalizeUser(parsedUser);

          setUser(normalizedUser);
          await AsyncStorage.setItem('user', JSON.stringify(normalizedUser));

          if (normalizedUser.idenf && normalizedUser.token) {
            void syncChildIpWithBackend(
              normalizedUser.idenf,
              normalizedUser.token,
              normalizedUser.ip,
            ).then((ip) => {
              if (ip && ip !== normalizedUser.ip) {
                setUser((prev) => (prev ? { ...prev, ip } : prev));
              }
            });
          }

          // Do not block the app shell — bridge can hang if PFE backend is down.
          void syncPfeBridgeToken(normalizedUser.token).then((bridge) => {
            setPfeToken(bridge.pfeToken);
            setPfeChildId(bridge.pfeChildId);
          });
        }
      } catch (error) {
        console.log('Erreur loadUser:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
    return () => {
      detachChildIpSync();
    };
  }, []);

  useEffect(() => {
    if (!user?.idenf || !user.token) {
      detachChildIpSync();
      return;
    }

    attachChildIpSync(
      () => (user ? { idenf: user.idenf, token: user.token, ip: user.ip } : null),
      (ip) => {
        setUser((prev) => (prev ? { ...prev, ip } : prev));
      },
    );

    return () => {
      detachChildIpSync();
    };
  }, [user?.idenf, user?.token]);

  useEffect(() => {
    const persistUser = async () => {
      try {
        if (user) {
          await AsyncStorage.setItem('user', JSON.stringify(user));
        }
      } catch (error) {
        console.log('Erreur persistUser:', error);
      }
    };

    persistUser();
  }, [user]);

  const login = async (
    idenf: number,
    nom: string,
    prenom: string,
    email: string,
    image: string,
    motpasse: string,
    ip: string,
    uniqueCode: string,
    idp: number,
    token: string
  ) => {
    setIsLoading(true);

    try {
      const newUser = normalizeUser({
        idenf,
        nom,
        prenom,
        email,
        image,
        motpasse,
        ip,
        uniqueCode,
        idp,
        token,
      });

      await AsyncStorage.setItem('user', JSON.stringify(newUser));
      setUser(newUser);
      setIsLoading(false);

      void bootstrapChildDeviceServices().then((ip) => {
        if (ip && ip !== newUser.ip) {
          void syncChildIpWithBackend(newUser.idenf, newUser.token, newUser.ip).then((synced) => {
            if (synced) {
              setUser((prev) => (prev ? { ...prev, ip: synced } : prev));
            }
          });
        }
      });

      void syncPfeBridgeToken(token).then((bridge) => {
        setPfeToken(bridge.pfeToken);
        setPfeChildId(bridge.pfeChildId);
      });
    } catch (error) {
      console.log('Erreur login:', error);
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);

    try {
      await AsyncStorage.removeItem('user');
      await tokenStorage.clearToken();
      setUser(null);
      setPfeToken(null);
      setPfeChildId(null);
    } catch (error) {
      console.log('Erreur logout:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, pfeToken, pfeChildId, login, logout, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
};
