'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authService } from '@/lib/auth';
import { SignupData, SigninData, User } from '@/lib/types';
import Cookies from 'js-cookie';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signup: (data: SignupData) => Promise<void>;
  signin: (data: SigninData) => Promise<void>;
  logout: () => Promise<void>;
  setAuthFromOAuth: (access: string, refresh: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const validateAuth = async () => {
      const accessToken = Cookies.get('accessToken');
      const refreshToken = Cookies.get('refreshToken');

      if (!accessToken && !refreshToken) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      try {
        const data = await authService.verify();
        setUser(data.user);
        setIsAuthenticated(true);
      } catch (error) {
        setIsAuthenticated(false);
        Cookies.remove('accessToken');
        Cookies.remove('refreshToken');
      } finally {
        setIsLoading(false);
      }
    };

    validateAuth();
  }, []);

  const signup = async (data: SignupData) => {
    try {
      const response = await authService.signup(data);
      Cookies.set('accessToken', response.access, { expires: 1 / 96 }); // 15 min
      Cookies.set('refreshToken', response.refresh, { expires: 7 }); // 7 days
      setUser(response.user);
      setIsAuthenticated(true);
      router.push('/dashboard');
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Signup failed');
    }
  };

  const signin = async (data: SigninData) => {
    try {
      const response = await authService.signin(data);
      Cookies.set('accessToken', response.access, { expires: 1 / 96 });
      Cookies.set('refreshToken', response.refresh, { expires: 7 });
      setUser(response.user);
      setIsAuthenticated(true);
      router.push('/dashboard');
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Signin failed');
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      setIsAuthenticated(false);
      router.push('/signin');
    }
  };

  const setAuthFromOAuth = (access: string, refresh: string) => {
    Cookies.set('accessToken', access, { expires: 1 / 96 });
    Cookies.set('refreshToken', refresh, { expires: 7 });
    setIsAuthenticated(true);
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, isLoading, signup, signin, logout, setAuthFromOAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};