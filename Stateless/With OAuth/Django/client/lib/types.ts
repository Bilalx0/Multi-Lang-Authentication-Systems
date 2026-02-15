export interface User {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar?: string;
  provider?: string;
}

export interface SignupData {
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  password: string;
  confirm_password: string;
  avatar?: string;
}

export interface SigninData {
  email: string;
  password: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  access: string;
  refresh: string;
}