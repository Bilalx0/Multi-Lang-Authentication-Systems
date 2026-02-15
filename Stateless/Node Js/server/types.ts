export interface SignupData {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  avatar?: string;
}

export interface SigninData {
  email: string;
  password: string;
}
