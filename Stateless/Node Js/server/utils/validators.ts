import { z } from 'zod';

export const signupSchema = z.object({
  firstName: z.string().min(1, 'First name required'),
  lastName: z.string().min(1, 'Last name required'),
  email: z.string().email('Invalid email'),
  username: z.string().min(3, 'Username too short'),
  password: z.string().min(8, 'Password too short'),
  confirmPassword: z.string(),
  avatar: z.string().url('Invalid URL').optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const signinSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password too short'),
});