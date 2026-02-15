import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { signupSchema, signinSchema } from '../utils/validators.js';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET as string;
const JWT_EXPIRY = process.env.JWT_EXPIRY || '15m';
const REFRESH_EXPIRY = process.env.REFRESH_EXPIRY || '7d';

export async function signup(data: any) {
  const parsed = signupSchema.safeParse(data);
  
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    throw new Error(firstError ? firstError.message : 'Validation failed');
  }

  const { email, username, password, firstName, lastName, avatar } = parsed.data;

  // Check duplicates
  const existingUser = await prisma.user.findFirst({ 
    where: { OR: [{ email }, { username }] } 
  });
  if (existingUser) throw new Error('User already exists');

  const hashedPassword = await bcrypt.hash(password, 10);

  // Build data object conditionally to satisfy exactOptionalPropertyTypes
  const userData: {
    firstName: string;
    lastName: string;
    email: string;
    username: string;
    password: string;
    avatar?: string;
  } = {
    firstName,
    lastName,
    email,
    username,
    password: hashedPassword,
  };

  // Only add avatar if it exists (not undefined)
  if (avatar !== undefined) {
    userData.avatar = avatar;
  }

  const user = await prisma.user.create({
    data: userData,
  });

  return generateTokens(user.id);
}

export async function signin(data: any) {
  const parsed = signinSchema.safeParse(data);
  
  if (!parsed.success) {
    const firstError = parsed.error.issues[0];
    throw new Error(firstError ? firstError.message : 'Validation failed');
  }

  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new Error('Invalid credentials');
  }

  return generateTokens(user.id);
}

async function generateTokens(userId: number) {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined');
  }

  const accessToken = jwt.sign(
    { userId }, 
    JWT_SECRET, 
    { expiresIn: JWT_EXPIRY }
  );
  
  const refreshToken = jwt.sign(
    { userId }, 
    JWT_SECRET, 
    { expiresIn: REFRESH_EXPIRY }
  );

  // Store refresh token in DB for revocation
  await prisma.user.update({
    where: { id: userId },
    data: { refreshToken }
  });
  
  return { accessToken, refreshToken };
}

export async function refreshAccessToken(refreshToken: string) {
  if (!JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined');
  }

  try {
    const decoded = jwt.verify(refreshToken, JWT_SECRET) as { userId: number };
    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    
    if (!user || user.refreshToken !== refreshToken) {
      throw new Error('Invalid refresh token');
    }

    const accessToken = jwt.sign(
      { userId: decoded.userId }, 
      JWT_SECRET, 
      { expiresIn: JWT_EXPIRY }
    );
    
    return { accessToken };
  } catch (error) {
    throw new Error('Invalid refresh token');
  }
}

export async function logout(userId: number) {
  await prisma.user.update({ 
    where: { id: userId }, 
    data: { refreshToken: null } 
  });
}