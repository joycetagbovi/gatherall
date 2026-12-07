"use client";

import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { z } from "zod";
import { authClient } from "@/lib/auth-client";
import { minimumPasswordLength } from "@/lib/password-policy";
import { Button } from "./ui";
import { Field } from "./forms";

const emailSchema = z.email();
type Mode = "login" | "register" | "forgot-password" | "reset-password";
const headings: Record<Mode, string> = {
  login: "Welcome back", register: "Create your account", "forgot-password": "Reset your password", "reset-password": "Choose a new password",
};

function PasswordField({ current }: { current: boolean }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return <div className="grid gap-1.5 text-sm">
    <label htmlFor={id} className="font-medium">Password</label>
    <div className="relative">
      <input id={id} name="password" type={visible ? "text" : "password"} className="field pr-12"
        autoComplete={current ? "current-password" : "new-password"} required maxLength={128}
        minLength={current ? undefined : minimumPasswordLength} aria-describedby={current ? undefined : id + "-hint"} />
      <button type="button" aria-label={visible ? "Hide password" : "Show password"} aria-controls={id}
        onClick={() => setVisible(!visible)}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted hover:bg-tint hover:text-ink focus-visible:-outline-offset-3">
        <Icon size={18} aria-hidden="true" />
      </button>
    </div>
    {!current && <p id={id + "-hint"} className="text-xs text-muted">Use at least {minimumPasswordLength} characters.</p>}
  </div>;
}

export function AccountForm({ mode, next, token }: { mode: Mode; next: string; token?: string }) {
  const [address, setAddress] = useState("");
  const [state, action, pending] = useActionState(async (_: { error?: string; success?: string; resend?: boolean }, data: FormData) => {
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const operation = data.get("operation");
    if (mode !== "reset-password" && !emailSchema.safeParse(email).success) return { error: "Enter a valid email address." };
    try {
      if (operation === "resend") {
        const { error } = await authClient.sendVerificationEmail({ email, callbackURL: next });
        if (error) return {
          error: error.status === 429
            ? "Too many requests. Wait a minute before trying again."
            : "Unable to send a verification email. Please try again.",
          resend: true,
        };
        return { success: "If your email address still needs verification, check your inbox for a link.", resend: true };
      }
      if (mode === "register") {
        const name = String(data.get("name") ?? "").trim();
        if (!name || name.length > 100) return { error: "Enter your name." };
        const { error } = await authClient.signUp.email({ name, email, password, callbackURL: next });
        return error ? { error: error.message || "Registration failed." } : { success: "Check your inbox to verify your email address.", resend: true };
      }
      if (mode === "login") {
        const { error } = await authClient.signIn.email({ email, password, callbackURL: next });
        if (error) return { error: error.message || "Unable to sign in.", resend: error.status === 403 };
        window.location.assign(next);
        return {};
      }
      if (mode === "forgot-password") {
        await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        return { success: "If an account exists for that address, a reset link is on its way." };
      }
      if (!token) return { error: "This reset link is invalid or expired." };
      const { error } = await authClient.resetPassword({ newPassword: password, token });
      return error ? { error: "This reset link is invalid or expired, or the password did not meet the requirements." } : { success: "Your password has been updated. You can now sign in." };
    } catch { return { error: "Unable to complete your request. Please try again." }; }
  }, {});
  const reset = mode === "reset-password";
  return <>
    <h1 className="mb-6 font-display text-[2rem] leading-tight tracking-[-.045em] text-title">{headings[mode]}</h1>
    <form action={action} className="space-y-4">
      {mode === "register" && <Field label="Full name" name="name" autoComplete="name" required maxLength={100} />}
      {!reset && <Field label="Email address" name="email" type="email" autoComplete="email" value={address} onChange={(event) => setAddress(event.target.value)} required />}
      {mode !== "forgot-password" && <PasswordField current={mode === "login"} />}
      {state.error && <p role="alert" className="text-sm text-red-800">{state.error}</p>}
      {state.success && <p role="status" className="text-sm text-green-800">{state.success}</p>}
      <Button disabled={pending} className="w-full">{pending ? "Working…" : { login: "Sign in", register: "Create account", "forgot-password": "Send reset link", "reset-password": "Update password" }[mode]}</Button>
      {(state.resend || mode === "login") && <Button variant="ghost" type="submit" name="operation" value="resend" formNoValidate disabled={pending} className="w-full">Resend verification email</Button>}
    </form>
    <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-sm text-brand">
      {mode === "login" ? <><Link href={`/register?next=${encodeURIComponent(next)}`}>Create account</Link><Link href="/forgot-password">Forgot password?</Link></> : <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>}
    </div>
  </>;
}
