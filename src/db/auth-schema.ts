import { pgTable, text, timestamp, boolean, integer, bigint, unique, index } from "drizzle-orm/pg-core";

const stamp = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  suspendedAt: stamp("suspended_at"),
  createdAt: stamp("created_at").defaultNow().notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
});
export const organization = pgTable("organization", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  metadata: text("metadata"),
  createdAt: stamp("created_at").notNull(),
});
export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: stamp("expires_at").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  activeOrganizationId: text("active_organization_id").references(() => organization.id, { onDelete: "set null" }),
}, (t) => [index("session_user_idx").on(t.userId)]);
export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: stamp("access_token_expires_at"),
  refreshTokenExpiresAt: stamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: stamp("created_at").defaultNow().notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
}, (t) => [index("account_user_idx").on(t.userId), unique().on(t.providerId, t.accountId)]);
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: stamp("expires_at").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);
export const member = pgTable("member", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull().default("member"),
  createdAt: stamp("created_at").defaultNow().notNull(),
}, (t) => [unique().on(t.organizationId, t.id), unique().on(t.organizationId, t.userId), index("member_user_idx").on(t.userId)]);
export const invitation = pgTable("invitation", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
  inviterId: text("inviter_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role"),
  status: text("status").notNull().default("pending"),
  expiresAt: stamp("expires_at").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
}, (t) => [index("invitation_org_idx").on(t.organizationId), index("invitation_email_idx").on(t.email)]);
export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
