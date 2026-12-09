import { describe, it, expect } from "vitest";
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  meSchema,
  userSchema,
  tokensSchema,
} from "../../../validators/authValidator.ts";

describe("Test Schema: auth register schema", () => {
  it("should validate a valid register input", () => {
    const validInput = {
      username: "test_user",
      email: "test@example.com",
      password: "test_password_12345",
      name: "Test User",
    };

    const result = registerSchema.safeParse(validInput);

    expect(result.success).toBe(true);
  });

  it("should fail validation when username is too short", () => {
    const invalidInput = {
      username: "t",
      email: "test@example.com",
      password: "test_password_12345",
      name: "Test User",
    };

    const result = registerSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("username");
    expect(result.error?.issues[0].code).toBe("too_small");
  });

  it("should fail validation when email has incorrect format", () => {
    const invalidInput = {
      username: "test_user",
      email: "test.example.com",
      password: "test_password_12345",
      name: "Test User",
    };

    const result = registerSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("email");
    expect(result.error?.issues[0].code).toBe("invalid_format");
  });

  it("should fail validation when password is too short", () => {
    const invalidInput = {
      username: "test_user",
      email: "test@example.com",
      password: "test",
      name: "Test User",
    };

    const result = registerSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("password");
    expect(result.error?.issues[0].code).toBe("too_small");
  });

  it("should fail validation when name is too long", () => {
    const invalidInput = {
      username: "test_user",
      email: "test@example.com",
      password: "test_password_12345",
      name: "T".repeat(51),
    };

    const result = registerSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("name");
    expect(result.error?.issues[0].code).toBe("too_big");
  });
});

describe("Test Schema: auth login schema", () => {
  it("should validate a valid login input", () => {
    const validInput = {
      username: "test_user",
      password: "test_password_12345",
    };

    const result = loginSchema.safeParse(validInput);

    expect(result.success).toBe(true);
  });

  it("should fail validation when additinal param is present", () => {
    const invalidInput = {
      username: "test_user",
      password: "test_password_12345",
      email: "test@example.com",
    };

    const result = loginSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("should fail validation when username is too short", () => {
    const invalidInput = {
      username: "t",
      password: "test_password_12345",
    };

    const result = loginSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("username");
    expect(result.error?.issues[0].code).toBe("too_small");
  });

  it("should fail validation when password is too short", () => {
    const invalidInput = {
      username: "test_user",
      password: "test",
    };

    const result = loginSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("password");
    expect(result.error?.issues[0].code).toBe("too_small");
  });
});

describe("Test Schema: auth refresh schema", () => {
  it("should validate a valid refresh input", () => {
    const validInput = {
      refreshToken: "test_token_12345",
    };

    const result = refreshSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("should fail validation when token has incorrect format", () => {
    const invalidInput = {
      refreshToken: 12345,
    };

    const result = refreshSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });
});

describe("Test Schema: auth me schema", () => {
  it("should validate a valid me input", () => {
    const validInput = {
      id: 1,
      username: "test_user",
      email: "test@example.com",
      name: "Test User",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    };

    const result = meSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("should fail validation when password is present", () => {
    const invalidInput = {
      id: 1,
      username: "test_user",
      email: "test@example.com",
      name: "Test User",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      password: "test_password_12345",
    };

    const result = meSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("should fail validation when createdAt is not a date", () => {
    const invalidInput = {
      id: 1,
      username: "test_user",
      email: "test@example.com",
      name: "Test User",
      createdAt: "some_string",
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    };

    const result = meSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("createdAt");
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });
});

describe("Test Schema: auth user schema", () => {
  it("should validate a valid user input", () => {
    const validInput = {
      user: {
        id: 1,
        username: "test_user",
        email: "test@example.com",
        name: "Test User",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      accessToken: "test_access_token_12345",
      refreshToken: "test_refresh_token_12345",
    };

    const result = userSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("should fail validation when password is present", () => {
    const invalidInput = {
      user: {
        id: 1,
        username: "test_user",
        email: "test@example.com",
        name: "Test User",
        password: "test_password_12345",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      accessToken: "test_access_token_12345",
      refreshToken: "test_refresh_token_12345",
    };
    const result = userSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("should fail validation when no accessToken provided", () => {
    const invalidInput = {
      user: {
        id: 1,
        username: "test_user",
        email: "test@example.com",
        name: "Test User",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      refreshToken: "test_refresh_token_12345",
    };

    const result = userSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("accessToken");
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });

  it("should fail validation when no refreshToken provided", () => {
    const invalidInput = {
      user: {
        id: 1,
        username: "test_user",
        email: "test@example.com",
        name: "Test User",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      accessToken: "test_access_token_12345",
    };

    const result = userSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("refreshToken");
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });
});

describe("Test Schema: auth tokens schema", () => {
  it("should validate a valid tokens input", () => {
    const validInput = {
      accessToken: "test_access_token_12345",
      refreshToken: "test_refresh_token_12345",
    };

    const result = tokensSchema.safeParse(validInput);
    expect(result.success).toBe(true);
  });

  it("should fail validation when user is present", () => {
    const invalidInput = {
      user: {
        id: 1,
        username: "test_user",
        email: "test@example.com",
        name: "Test User",
        password: "test_password_12345",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      accessToken: "test_access_token_12345",
      refreshToken: "test_refresh_token_12345",
    };
    const result = tokensSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe("unrecognized_keys");
  });

  it("should fail validation when no accessToken provided", () => {
    const invalidInput = {
      refreshToken: "test_refresh_token_12345",
    };

    const result = tokensSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("accessToken");
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });

  it("should fail validation when no refreshToken provided", () => {
    const invalidInput = {
      accessToken: "test_access_token_12345",
    };

    const result = tokensSchema.safeParse(invalidInput);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path[0]).toBe("refreshToken");
    expect(result.error?.issues[0].code).toBe("invalid_type");
  });
});
