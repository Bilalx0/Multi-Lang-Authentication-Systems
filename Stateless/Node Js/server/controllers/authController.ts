import { type Request, type Response } from 'express';
import * as authService from '../services/authService';

export async function signup(req: Request, res: Response) {
  try {
    const tokens = await authService.signup(req.body);
    res.status(201).json({ message: 'User created', ...tokens });
  } catch (error: any) {
    res.status(400).json({ message: error.message });
  }
}

export async function signin(req: Request, res: Response) {
  try {
    const tokens = await authService.signin(req.body);
    res.json({ message: 'Signed in', ...tokens });
  } catch (error: any) {
    res.status(401).json({ message: error.message });
  }
}

export async function refresh(req: Request, res: Response) {
  try {
    const { refreshToken } = req.body;
    const newToken = await authService.refreshAccessToken(refreshToken);
    res.json(newToken);
  } catch (error: any) {
    res.status(401).json({ message: error.message });
  }
}

export async function logout(req: Request, res: Response) {
  try {
    await authService.logout(req.user!.id);
    res.json({ message: 'Logged out' });
  } catch {
    res.status(500).json({ message: 'Error logging out' });
  }
}

// Add this new function
export async function verify(req: Request, res: Response) {
  try {
    res.json({ valid: true, userId: req.user!.id });
  } catch (error: any) {
    res.status(401).json({ message: 'Invalid token' });
  }
}