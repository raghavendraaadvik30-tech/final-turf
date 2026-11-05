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

  // Unknown error: log it on the server, but never leak details to the client
  console.error("[API ERROR]", error);
  return NextResponse.json(
    { success: false, message: "Internal server error" },
    { status: 500 },
  );
}