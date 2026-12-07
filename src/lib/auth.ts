import { eq } from "drizzle-orm";
import { APIError } from "better-auth/api";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements, ownerAc } from "better-auth/plugins/organization/access";
import { db } from "@/db";
import * as schema from "@/db/auth-schema";
import { appUrl, sendMail } from "./email";
import { minimumPasswordLength } from "./password-policy";

const ac = createAccessControl(defaultStatements);
const roles = {
  owner: ac.newRole(ownerAc.statements),
  admin: ac.newRole({ member: ["delete"], invitation: ["create", "cancel"] }),
  member: ac.newRole({}),
};

export const auth = betterAuth({
  appName: "Gathero",
  baseURL: appUrl(),
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  databaseHooks: {
    session: { create: { before: async (session) => {
      const [account] = await db.select({ suspendedAt: schema.user.suspendedAt }).from(schema.user).where(eq(schema.user.id, session.userId));
      if (account?.suspendedAt) throw new APIError("FORBIDDEN", { message: "This account is suspended." });
    } } },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: minimumPasswordLength,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendMail(user.email, "Reset your Gathero password", `Reset your password with this link: ${url}`);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail(user.email, "Verify your Gathero email", `Verify your email with this link: ${url}`);
    },
  },
  rateLimit: { enabled: true, storage: "database", window: 60, max: 45, customRules: {
    "/sign-in/email": { window: 60, max: 8 },
    "/sign-up/email": { window: 60, max: 5 },
    "/request-password-reset": { window: 60, max: 4 },
    "/send-verification-email": { window: 60, max: 4 },
  } },
  advanced: {
    useSecureCookies: appUrl().startsWith("https:"),
    ipAddress: { ipAddressHeaders: process.env.VERCEL === "1" ? ["x-vercel-forwarded-for"] : ["x-forwarded-for"] },
  },
  plugins: [
    organization({
      ac, roles, disableOrganizationDeletion: true, requireEmailVerificationOnInvitation: true,
      async sendInvitationEmail({ id, email, organization }) {
        const link = new URL("/accept-invitation", appUrl());
        link.searchParams.set("id", id);
        await sendMail(email, `Join ${organization.name.replace(/[\r\n]/g, " ")} on Gathero`, `Accept your workspace invitation: ${link}`);
      },
    }),
    nextCookies(),
  ],
});
