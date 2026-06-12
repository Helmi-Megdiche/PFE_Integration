import { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getToken, deleteToken, getUserId } from '@/lib/TokenManager';
import { getCurrentUser, getParentById } from '@/service/auth';

const AuthContext = createContext<any>(null);

export function useSession() {
  return useContext(AuthContext);
}

export function SessionProvider({ children }: any) {
  const [session, setSession] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load session from storage and verify with backend
  useEffect(() => {
    const loadSession = async () => {
      try {
        // Check if we have a token
        const token = await getToken();
        const userId = await getUserId();
        
        if (token && userId) {
          // Try to fetch fresh user data
          try {
            const userData = await getParentById(userId);
            // FIXED: Use consistent session structure
            const sessionData = {
              parent: userData,
              token: token,
              timestamp: new Date().toISOString()
            };
            
            await AsyncStorage.setItem('session', JSON.stringify(sessionData));
            setSession(sessionData);
          } catch (error) {
            console.error("Failed to fetch user data:", error);
            // If fetch fails, try to load from local storage
            const saved = await AsyncStorage.getItem('session');
            if (saved) {
              setSession(JSON.parse(saved));
            }
          }
        } else {
          // No token, clear everything
          await AsyncStorage.removeItem('session');
          setSession(null);
        }
      } catch (error) {
        console.error("Error loading session:", error);
        setSession(null);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadSession();
  }, []);

  const signIn = async (data: any) => {
    try {
      // FIXED: Ensure data has proper structure
      const sessionData = {
        parent: data.parent,
        token: data.token,
        timestamp: data.timestamp || new Date().toISOString()
      };
      
      await AsyncStorage.setItem('session', JSON.stringify(sessionData));
      setSession(sessionData);
    } catch (error) {
      console.error("Error signing in:", error);
      throw error;
    }
  };

  const updateSession = async (parentData: any) => {
    try {
      const updated = {
        parent: {
          ...(session?.parent || {}),
          ...parentData,
        },
        token: session?.token,
        timestamp: session?.timestamp
      };
      await AsyncStorage.setItem('session', JSON.stringify(updated));
      setSession(updated);
    } catch (error) {
      console.error("Error updating session:", error);
      throw error;
    }
  };

  const refreshSession = async () => {
    try {
      const userId = await getUserId();
      if (userId && session?.token) {
        const userData = await getParentById(userId);
        const updated = {
          parent: userData,
          token: session.token,
          timestamp: new Date().toISOString()
        };
        await AsyncStorage.setItem('session', JSON.stringify(updated));
        setSession(updated);
        return updated;
      }
    } catch (error) {
      console.error("Error refreshing session:", error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await AsyncStorage.removeItem('session');
      await deleteToken();
      setSession(null);
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider
      value={{ 
        session, 
        signIn, 
        signOut, 
        updateSession, 
        refreshSession,
        isLoading 
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}