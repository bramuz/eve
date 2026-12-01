import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';

// Firebase Auth se descarga aparte: la página de inicio se pinta sin esperarlo
// (en celulares con datos son decenas de KB menos antes de ver algo).
const loadAuthModule = () => import('../firebase/auth');

const signInWithEmail = async (email: string, password: string) =>
  (await loadAuthModule()).signInWithEmail(email, password);
const signUpWithEmail = async (email: string, password: string, displayName: string) =>
  (await loadAuthModule()).signUpWithEmail(email, password, displayName);
const signInWithGoogle = async () => (await loadAuthModule()).signInWithGoogle();
const signOutUser = async () => (await loadAuthModule()).signOutUser();
const resetPassword = async (email: string) => (await loadAuthModule()).resetPassword(email);

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ user: User | null; error: string | null }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ user: User | null; error: string | null }>;
  signInGoogle: () => Promise<{ user: User | null; error: string | null }>;
  signOut: () => Promise<{ error: string | null }>;
  resetUserPassword: (email: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    let fallback: ReturnType<typeof setTimeout> | undefined;

    Promise.all([import('firebase/auth'), import('../firebase/app')])
      .then(([{ onAuthStateChanged }, { auth }]) => {
        if (!active) return;
        // En algunos navegadores internos (Instagram, Facebook) el almacenamiento de la sesión
        // nunca responde y la app se quedaría cargando: tras unos segundos se muestra sin sesión.
        // Cuenta desde que llegó el código, para no sacar a nadie de su sesión por una red lenta.
        fallback = setTimeout(() => {
          console.warn('[AuthProvider] Auth state timeout, continuing without session');
          setLoading(false);
        }, 4000);
        unsubscribe = onAuthStateChanged(auth, (user) => {
          clearTimeout(fallback);
          setCurrentUser(user);
          setLoading(false);
        });
      })
      .catch((error) => {
        console.error('[AuthProvider] No se pudo cargar Firebase Auth:', error);
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearTimeout(fallback);
      unsubscribe?.();
    };
  }, []);

  const value: AuthContextType = {
    currentUser,
    loading,
    signIn: signInWithEmail,
    signUp: signUpWithEmail,
    signInGoogle: signInWithGoogle,
    signOut: signOutUser,
    resetUserPassword: resetPassword
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
