import { api } from './api';
import { SignupData, SigninData, AuthResponse } from './types';
import Cookies from 'js-cookie';

export const authService = {
  signup: async (data: SignupData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/signup/', data);
    return response.data;
  },

  signin: async (data: SigninData): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/signin/', data);
    return response.data;
  },

  logout: async (): Promise<void> => {
    const refreshToken = Cookies.get('refreshToken');
    await api.post('/auth/logout/', { refresh: refreshToken });
    Cookies.remove('accessToken');
    Cookies.remove('refreshToken');
  },

  verify: async () => {
    const response = await api.get('/auth/verify/');
    return response.data;
  },
};