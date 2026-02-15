import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/auth';
import { SignupData, SigninData } from '../types/auth';
import { api } from '../services/api';

interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  signup: (data: SignupData) => Promise<void>;
  signin: (data: SigninData) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const validateAuth = async () => {
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');

      // If no tokens at all, user is not authenticated
      if (!accessToken && !refreshToken) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      // If we have a refresh token but no access token, try to refresh
      if (!accessToken && refreshToken) {
        try {
          const response = await authService.refreshToken(refreshToken);
          localStorage.setItem('accessToken', response.accessToken);
          setIsAuthenticated(true);
        } catch (error) {
          // Refresh failed, clear everything
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          setIsAuthenticated(false);
        }
        setIsLoading(false);
        return;
      }

      // If we have an access token, verify it's valid by making a test request
      if (accessToken) {
        try {
          // Make a simple request to verify token
          await api.get('/auth/verify'); // We'll create this endpoint
          setIsAuthenticated(true);
        } catch (error) {
          // Token invalid, but axios interceptor should auto-refresh
          // If interceptor fails, user will be logged out
          setIsAuthenticated(!!localStorage.getItem('accessToken'));
        }
      }

      setIsLoading(false);
    };

    validateAuth();
  }, []);

  const signup = async (data: SignupData) => {
    try {
      const response = await authService.signup(data);
      localStorage.setItem('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);
      setIsAuthenticated(true);
      navigate('/dashboard');
    } catch (error: any) {
      throw new Error(error.response?.data?.message || 'Signup failed');
    }
  };

  const signin = async (data: SigninData) => {
    try {
      const response = await authService.signin(data);
      localStorage.setItem('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);
      setIsAuthenticated(true);
      navigate('/dashboard');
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
      setIsAuthenticated(false);
      navigate('/signin');
    }
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading, signup, signin, logout }}>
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