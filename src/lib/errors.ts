import { z } from "zod";

export class AppError extends Error {}
export type FormState = { error?: string; success?: string; link?: string; id?: string };
export function formError(error: unknown): FormState {
  if (error instanceof z.ZodError) return { error: error.issues[0]?.message || "Check the entered values." };
  if (error instanceof AppError) return { error: error.message };
  if (error && typeof error === "object") {
    const code = "code" in error ? error.code : "cause" in error && (error.cause as { code?: string })?.code;
    if (code === "23505") return { error: "That name or identifier is already in use." };
  }
  return { error: "Unable to complete the request. Please try again." };
}
