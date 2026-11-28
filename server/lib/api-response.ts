import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";

// Standard success response: { success, message, data }
export function ok<T>(message: string, data?: T, status = 200) {
  return NextResponse.json({ success: true, message, data }, { status });
}

// 201 Created shortcut
export function created<T>(message: string, data?: T) {
  return ok(message, data, 201);
}

// One central place to convert any error into a JSON response.
// Every route calls this inside its catch block.
export function handleApiError(error: unknown) {
  // Validation error from Zod (bad body / query / params) -> 400
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        success: false,
        message: "Validation failed",
        errors: error.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  // Our own errors (404, 409, 401, 403) -> use their status code
  if (error instanceof AppError) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.statusCode },
    );
  }

  // req.json() throws SyntaxError when the body is not valid JSON -> 400
  if (error instanceof SyntaxError) {
    return NextResponse.json(
      { success: false, message: "Invalid JSON body" },
      { status: 400 },
    );
  }

  // Postgres input/constraint errors -> client errors instead of a generic 500
  const pgCode = (error as { code?: unknown } | null)?.code;
  if (typeof pgCode === "string") {
    if (["22P02", "22007", "22008", "22003"].includes(pgCode)) {
      return NextResponse.json(
        { success: false, message: "Invalid input value" },
        { status: 400 },
      );
    }
    if (pgCode === "23503") {
      return NextResponse.json(
        { success: false, message: "Referenced record does not exist or is still in use" },
        { status: 409 },
      );
    }
    if (pgCode === "23505") {
      return NextResponse.json(
        { success: false, message: "A record with these values already exists" },
        { status: 409 },
      );
    }
  }

  // Unknown error: log it on the server, but never leak details to the client
  console.error("[API ERROR]", error);
  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 },
  );
}