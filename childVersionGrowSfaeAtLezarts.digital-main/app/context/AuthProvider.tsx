import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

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

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const storedUser = await AsyncStorage.getItem('user');

        if (storedUser) {
          const parsedUser = JSON.parse(storedUser);
          const normalizedUser = normalizeUser(parsedUser);

          setUser(normalizedUser);
          await AsyncStorage.setItem('user', JSON.stringify(normalizedUser));
        }
      } catch (error) {
        console.log('Erreur loadUser:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, []);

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
    } catch (error) {
      console.log('Erreur login:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);

    try {
      await AsyncStorage.removeItem('user');
      setUser(null);
    } catch (error) {
      console.log('Erreur logout:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, setUser }}>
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