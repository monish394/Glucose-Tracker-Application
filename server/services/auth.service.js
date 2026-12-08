import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';
import AppError from '../utils/AppError.js';
import { signAuthToken } from '../utils/jwt.js';

const SALT_ROUNDS = 12;

export const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

/**
 * Registers a new user with the PATIENT role only.
 */
export const registerUser = async ({ name, email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedName = name.trim();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError('Email is already registered', 409);
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'PATIENT',
    },
    select: PUBLIC_USER_SELECT,
  });

  const token = signAuthToken({ userId: user.id, role: user.role });

  return { user, token };
};

/**
 * Authenticates a user by email and password and issues a JWT.
 */
export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const userRecord = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: {
      ...PUBLIC_USER_SELECT,
      password: true,
    },
  });

  if (!userRecord) {
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, userRecord.password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const { password: _removed, ...user } = userRecord;
  const token = signAuthToken({ userId: user.id, role: user.role });

  return { user, token };
};

/**
 * Retrieves a user profile without exposing the password hash.
 */
export const getUserById = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
};
