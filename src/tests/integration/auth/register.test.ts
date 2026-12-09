import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import app from "../../../app.ts";
import prisma from "../../../../prisma/client.ts";

describe("POST /auth/register", () => {
  const newUser = {
    username: "test_user",
    email: "test@example.com",
    password: "test_password_12345",
    name: "Test User",
  };

  const JWT_SECRET = process.env.JWT_SECRET!;

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET must be defined for integration tests");
    }

    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany({
      where: {
        OR: [{ username: newUser.username }, { email: newUser.email }],
      },
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        OR: [{ username: newUser.username }, { email: newUser.email }],
      },
    });

    await prisma.$disconnect();
  });

  describe("Successful registration", () => {
    it("should register a new user with valid data", async () => {
      const response = await request(app).post("/auth/register").send(newUser);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        user: {
          id: expect.any(Number),
          username: newUser.username,
          email: newUser.email,
          name: newUser.name,
        },
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      });

      const savedUser = await prisma.user.findUnique({
        where: { email: newUser.email },
      });

      expect(savedUser).not.toBeNull();
      expect(savedUser!.username).toBe(newUser.username);
      expect(savedUser!.name).toBe(newUser.name);
      expect(savedUser!.email).toBe(newUser.email);
    });

    it("should hash the password before saving the user", async () => {
      await request(app).post("/auth/register").send(newUser);

      const savedUser = await prisma.user.findUnique({
        where: { email: newUser.email },
      });

      expect(savedUser).not.toBeNull();
      expect(savedUser!.password).not.toBe(newUser.password);

      expect(await bcrypt.compare(newUser.password, savedUser!.password)).toBe(
        true,
      );
    });

    it("should not expose the password hash in the response", async () => {
      const response = await request(app).post("/auth/register").send(newUser);

      expect(response.status).toBe(201);
      expect(response.body.user).not.toHaveProperty("password");
    });

    it("should generate valid access and refresh tokens", async () => {
      const response = await request(app).post("/auth/register").send(newUser);
      expect(response.status).toBe(201);

      const savedUser = await prisma.user.findUnique({
        where: { email: newUser.email },
      });
      expect(savedUser).not.toBeNull();

      const accessPayload = jwt.verify(
        response.body.accessToken,
        JWT_SECRET,
      ) as jwt.JwtPayload;

      const refreshPayload = jwt.verify(
        response.body.refreshToken,
        JWT_SECRET,
      ) as jwt.JwtPayload;

      expect(Number(accessPayload.sub)).toBe(savedUser!.id);
      expect(Number(refreshPayload.sub)).toBe(savedUser!.id);
    });

    it("should save the refresh token in the database", async () => {
      const response = await request(app).post("/auth/register").send(newUser);
      expect(response.status).toBe(201);

      const savedUser = await prisma.user.findUnique({
        where: { email: newUser.email },
      });
      expect(savedUser).not.toBeNull();

      const savedRefreshToken = await prisma.refreshToken.findUnique({
        where: { userId: savedUser!.id },
      });
      expect(savedRefreshToken).not.toBeNull();
      expect(savedRefreshToken!.token).toBe(response.body.refreshToken);
    });

    it("should set the refresh token as an HttpOnly cookie", async () => {
      const response = await request(app).post("/auth/register").send(newUser);
      expect(response.status).toBe(201);

      const cookies = response.headers["set-cookie"] ?? [];
      const cookieArray = Array.isArray(cookies) ? cookies : [cookies];

      const refreshTokenCookie = cookieArray.find((cookie) =>
        cookie.startsWith("refreshToken="),
      );

      expect(refreshTokenCookie).toBeDefined();
      expect(refreshTokenCookie).toContain("HttpOnly");
      expect(refreshTokenCookie).toContain("SameSite=Strict");
    });
  });

  describe("Request validation", () => {
    it("should return 422 if email is invalid", async () => {
      const response = await request(app)
        .post("/auth/register")
        .send({
          ...newUser,
          email: "invalid-email",
        });

      expect(response.status).toBe(422);

      const savedUser = await prisma.user.findUnique({
        where: { username: newUser.username },
      });

      expect(savedUser).toBeNull();
    });

    it("should return 422 if password is too short", async () => {
      const response = await request(app)
        .post("/auth/register")
        .send({
          ...newUser,
          password: "123",
        });

      expect(response.status).toBe(422);

      const savedUser = await prisma.user.findUnique({
        where: { username: newUser.username },
      });

      expect(savedUser).toBeNull();
    });

    it("should return 422 if required fields are missing", async () => {
      const response = await request(app).post("/auth/register").send({});

      expect(response.status).toBe(422);

      const users = await prisma.user.findMany({
        where: {
          OR: [{ username: newUser.username }, { email: newUser.email }],
        },
      });

      expect(users).toHaveLength(0);
    });
  });

  describe("Business logic", () => {
    it("should return 409 if username is already registered", async () => {
      await prisma.user.create({
        data: {
          username: newUser.username,
          email: "another@example.com",
          name: "Existing User",
          password: "existing_password_hash",
        },
      });

      const response = await request(app).post("/auth/register").send(newUser);
      expect(response.status).toBe(409);

      const users = await prisma.user.findMany({
        where: { username: newUser.username },
      });

      expect(users).toHaveLength(1);
      expect(users[0].email).toBe("another@example.com");
    });

    it("should return 409 if email is already registered", async () => {
      await prisma.user.create({
        data: {
          username: "another_user",
          email: newUser.email,
          name: "Existing User",
          password: "existing_password_hash",
        },
      });

      const response = await request(app).post("/auth/register").send(newUser);

      expect(response.status).toBe(409);

      const users = await prisma.user.findMany({
        where: { email: newUser.email },
      });

      expect(users).toHaveLength(1);
      expect(users[0].username).toBe("another_user");
    });
  });
});
