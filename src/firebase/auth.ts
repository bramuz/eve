import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './app';
import { errorCode as codeOf, errorMessage as messageOf } from '../utils/errors';

// Sign up with email and password
export const signUpWithEmail = async (
  email: string,
  password: string,
  displayName: string
) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    // Update user profile with display name
    if (userCredential.user) {
      await updateProfile(userCredential.user, { displayName });
    }

    return { user: userCredential.user, error: null };
  } catch (error) {
    return { user: null, error: messageOf(error) };
  }
};

// Sign in with email and password
export const signInWithEmail = async (email: string, password: string) => {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );
    return { user: userCredential.user, error: null };
  } catch (error) {
    return { user: null, error: messageOf(error) };
  }
};

// Sign in with Google - SOLO POPUP (funciona y es más simple)
export const signInWithGoogle = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    prompt: 'select_account'
  });

  try {
    
    // Use popup for all devices (simpler and more reliable)
    const result = await signInWithPopup(auth, provider);
    
    return { user: result.user, error: null };
  } catch (error) {
    console.error('[signInWithGoogle] ❌ ERROR:', codeOf(error), messageOf(error));
    
    // User closed popup - not an error
    if (codeOf(error) === 'auth/popup-closed-by-user' || codeOf(error) === 'auth/cancelled-popup-request') {
      return { user: null, error: null };
    }
    
    // Popup blocked by browser
    if (codeOf(error) === 'auth/popup-blocked') {
      return {
        user: null,
        error: 'El navegador bloqueó la ventana emergente. Permite popups para este sitio.'
      };
    }
    
    // Domain not authorized
    if (codeOf(error) === 'auth/unauthorized-domain') {
      return { 
        user: null, 
        error: `Dominio no autorizado: ${window.location.hostname}. Agrégalo en Firebase Console.` 
      };
    }
    
    return { user: null, error: messageOf(error) };
  }
};



// Sign out
export const signOutUser = async () => {
  try {
    await signOut(auth);
    return { error: null };
  } catch (error) {
    return { error: messageOf(error) };
  }
};

// Send password reset email
export const resetPassword = async (email: string) => {
  try {
    await sendPasswordResetEmail(auth, email);
    return { error: null };
  } catch (error) {
    return { error: messageOf(error) };
  }
};

// Get current user
export const getCurrentUser = (): User | null => {
  return auth.currentUser;
};
