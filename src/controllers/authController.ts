import { type Request, type Response } from "express";
import createHttpError from "http-errors";
import bcrypt from "bcrypt";

import prisma from "../../prisma/client.ts";

import {
  createTokens,
  setRefreshTokenCookie,
  verifyToken,
} from "../services/authService.ts";

export const register = async (req: Request, res: Response) => {
  const { username, email, password } = req.body;

  const userWithUsername = await prisma.user.findUnique({
    where: { username },
  });

  if (userWithUsername) {
    req.log.warn(`Registration failed: username ${username} already taken`);
    throw createHttpError(409, `Username or email already taken.`);
  }

  const userWithEmail = await prisma.user.findUnique({
    where: { email },
  });

  if (userWithEmail) {
    req.log.warn(`Registration failed: email ${email} already taken`);
    throw createHttpError(409, `Username or email already taken.`);
  }

  const hashPassword = await bcrypt.hash(password, 10);
  const newUser = await prisma.user.create({
    data: {
      ...req.body,
      password: hashPassword,
    },
    omit: {
      password: true,
    },
  });

  req.log.info(`User ${newUser.id} registered successfully.`);

  const { accessToken, refreshToken } = await createTokens(newUser.id);
  setRefreshTokenCookie(res, refreshToken);

  res.status(201).json({
    user: newUser,
    accessToken,
    refreshToken,
  });
};

export const login = async (req: Request, res: Response) => {
  const { username, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { username },
  });

  if (!user) {
    req.log.warn("Login failed: invalid credentials");
    throw createHttpError(401, `Invalid credentials.`);
  }

  const { password: dbUserPassword, ...userData } = user;
  const isPasswordValid = await bcrypt.compare(password, dbUserPassword);
  if (!isPasswordValid) {
    req.log.warn("Login failed: invalid credentials");
    throw createHttpError(401, `Invalid credentials.`);
  }

  const { accessToken, refreshToken } = await createTokens(user.id);
  setRefreshTokenCookie(res, refreshToken);

  req.log.info(`User ${user.id} logged in successfully.`);

  res.json({
    user: userData,
    accessToken,
    refreshToken,
  });
};

export const refresh = async (req: Request, res: Response) => {
  const refreshToken = req.cookies.refreshToken || req.body?.refreshToken;
  if (!refreshToken) {
    throw createHttpError(401, "Refresh token is not provided");
  }

  const { data, error } = verifyToken(refreshToken);
  if (error || !data) {
    await prisma.refreshToken.deleteMany({
      where: {
        token: refreshToken,
      },
    });

    throw createHttpError(401, "Refresh token is not valid");
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(data.sub) },
  });

  if (!user) {
    req.log.warn("Refresh failed: user not found");
    throw createHttpError(401, `User not found.`);
  }

  const { accessToken, refreshToken: newRefreshToken } = await createTokens(
    Number(user.id),
  );
  setRefreshTokenCookie(res, newRefreshToken);

  res.json({
    accessToken,
    refreshToken: newRefreshToken,
  });
};

export const getMe = async (req: Request, res: Response) => {
  res.json({
    ...req.user,
  });
};

export const logout = async (req: Request, res: Response) => {
  await prisma.refreshToken.deleteMany({
    where: {
      userId: req.user!.id,
    },
  });

  req.log.info(`User ${req.user!.id} logged out successfully.`);

  res.status(204).send();
};
