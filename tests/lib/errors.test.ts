import { describe, expect, it } from "vitest";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/server/lib/errors";

describe("custom errors", () => {
  it("AppError defaults to status 500 and keeps the message", () => {
    const err = new AppError("boom");
    expect(err).toBeInstanceOf(Error);
    expect(err.message).toBe("boom");
    expect(err.statusCode).toBe(500);
    expect(err.name).toBe("AppError");
  });

  it("AppError accepts a custom status code", () => {
    expect(new AppError("bad", 400).statusCode).toBe(400);
  });

  it.each([
    [NotFoundError, 404, "Resource not found", "NotFoundError"],
    [ConflictError, 409, "Resource already exists", "ConflictError"],
    [UnauthorizedError, 401, "Unauthorized", "UnauthorizedError"],
    [ForbiddenError, 403, "Forbidden", "ForbiddenError"],
  ] as const)(
    "%o has status %i and a default message",
    (ErrorClass, status, defaultMessage, name) => {
      const err = new ErrorClass();
      expect(err).toBeInstanceOf(AppError);
      expect(err.statusCode).toBe(status);
      expect(err.message).toBe(defaultMessage);
      expect(err.name).toBe(name);
      expect(new ErrorClass("custom").message).toBe("custom");
    },
  );
});
