import { sql } from "drizzle-orm";
import { boolean, check, foreignKey, index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { member, organization, user } from "./auth-schema";

export * from "./auth-schema";

const stamp = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const timestamps = {
  createdAt: stamp("created_at").defaultNow().notNull(),
  updatedAt: stamp("updated_at").defaultNow().notNull(),
};
export const eventStatus = pgEnum("event_status", ["draft", "published", "closed", "completed", "cancelled"]);
export const attendanceStatus = pgEnum("attendance_status", ["pending", "confirmed", "declined", "cancelled"]);
export const tableStatus = pgEnum("table_status", ["available", "restricted", "disabled"]);
export const tableShape = pgEnum("table_shape", ["round", "rectangular"]);
export const settings = pgTable("organization_settings", {
  organizationId: text("organization_id").primaryKey().references(() => organization.id, { onDelete: "cascade" }),
  color: text("color").notNull().default("#3c4b32"),
  contact: text("contact").notNull().default(""),
  timezone: text("timezone").notNull().default("UTC"),
  suspendedAt: stamp("suspended_at"),
  ...timestamps,
});
export const events = pgTable("events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  description: text("description").notNull().default(""),
  banner: text("banner"),
  color: text("color"),
  type: text("type").notNull().default("Dinner"),
  startsAt: stamp("starts_at").notNull(),
  endsAt: stamp("ends_at"),
  timezone: text("timezone").notNull(),
  venue: text("venue").notNull(),
  location: text("location").notNull().default(""),
  dressCode: text("dress_code").notNull().default(""),
  deadline: stamp("deadline").notNull(),
  instructions: text("instructions").notNull().default(""),
  capacity: integer("capacity"),
  seating: boolean("seating").notNull().default(false),
  publicRsvp: boolean("public_rsvp").notNull().default(false),
  status: eventStatus("status").notNull().default("draft"),
  archivedAt: stamp("archived_at"),
  publishedAt: stamp("published_at"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  ...timestamps,
}, (t) => [
  unique().on(t.organizationId, t.slug), unique().on(t.organizationId, t.id),
  index("events_org_start_idx").on(t.organizationId, t.startsAt),
  check("positive_event_capacity", sql`${t.capacity} > 0`),
  check("event_date_order", sql`${t.deadline} <= ${t.startsAt} and (${t.endsAt} is null or ${t.endsAt} >= ${t.startsAt})`),
]);
export const eventMembers = pgTable("event_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull(),
  eventId: uuid("event_id").notNull(),
  memberId: text("member_id").notNull(),
  permissions: text("permissions").array().notNull(),
}, (t) => [
  unique().on(t.organizationId, t.eventId, t.memberId),
  foreignKey({ columns: [t.organizationId, t.eventId], foreignColumns: [events.organizationId, events.id] }).onDelete("cascade"),
  foreignKey({ columns: [t.organizationId, t.memberId], foreignColumns: [member.organizationId, member.id] }).onDelete("cascade"),
  index("event_members_member_idx").on(t.organizationId, t.memberId),
]);
export const guests = pgTable("guests", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull(),
  eventId: uuid("event_id").notNull(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  category: text("category"),
  tokenHash: text("token_hash").unique(),
  tokenExpiresAt: stamp("token_expires_at"),
  revokedAt: stamp("revoked_at"),
  ...timestamps,
}, (t) => [
  unique().on(t.organizationId, t.eventId, t.id),
  index("guest_event_name_idx").on(t.organizationId, t.eventId, t.name),
  foreignKey({ columns: [t.organizationId, t.eventId], foreignColumns: [events.organizationId, events.id] }).onDelete("cascade"),
]);
export const dinnerTables = pgTable("dinner_tables", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull(),
  eventId: uuid("event_id").notNull(),
  name: text("name").notNull(),
  capacity: integer("capacity").notNull(),
  shape: tableShape("shape").notNull().default("round"),
  category: text("category"),
  displayOrder: integer("display_order").notNull().default(0),
  status: tableStatus("status").notNull().default("available"),
  ...timestamps,
}, (t) => [
  unique().on(t.organizationId, t.eventId, t.id), unique().on(t.organizationId, t.eventId, t.name),
  foreignKey({ columns: [t.organizationId, t.eventId], foreignColumns: [events.organizationId, events.id] }).onDelete("cascade"),
  check("valid_table_capacity", sql`${t.capacity} between 1 and 100`),
]);
export const responses = pgTable("rsvp_responses", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull(),
  eventId: uuid("event_id").notNull(),
  guestId: uuid("guest_id").notNull(),
  tableId: uuid("dinner_table_id"),
  status: attendanceStatus("status").notNull(),
  respondedAt: stamp("responded_at").defaultNow().notNull(),
  ...timestamps,
}, (t) => [
  unique().on(t.organizationId, t.eventId, t.guestId),
  foreignKey({ columns: [t.organizationId, t.eventId, t.guestId], foreignColumns: [guests.organizationId, guests.eventId, guests.id] }).onDelete("cascade"),
  foreignKey({ columns: [t.organizationId, t.eventId, t.tableId], foreignColumns: [dinnerTables.organizationId, dinnerTables.eventId, dinnerTables.id] }),
  index("rsvp_event_status_idx").on(t.organizationId, t.eventId, t.status),
  index("rsvp_event_table_idx").on(t.organizationId, t.eventId, t.tableId),
  check("only_confirmed_can_have_table", sql`${t.tableId} is null or ${t.status} = 'confirmed'`),
]);
export const activity = pgTable("activity_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: text("organization_id").notNull().references(() => organization.id, { onDelete: "cascade" }),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  eventId: uuid("event_id"),
  action: text("action").notNull(),
  resourceType: text("resource_type").notNull(),
  resourceId: text("resource_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: stamp("created_at").defaultNow().notNull(),
}, (t) => [
  index("activity_org_date_idx").on(t.organizationId, t.createdAt),
  foreignKey({ columns: [t.organizationId, t.eventId], foreignColumns: [events.organizationId, events.id] }).onDelete("cascade"),
]);
export const platformAdmins = pgTable("platform_admins", {
  userId: text("user_id").primaryKey().references(() => user.id, { onDelete: "cascade" }),
  createdAt: stamp("created_at").defaultNow().notNull(),
});
export const publicLimits = pgTable("public_limits", {
  key: text("key").primaryKey(),
  bucket: integer("bucket").notNull(),
  hits: integer("hits").notNull(),
}, (t) => [index("public_limits_bucket_idx").on(t.bucket)]);

export const platformActivity = pgTable("platform_activity", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  targetId: text("target_id").notNull(),
  createdAt: stamp("created_at").defaultNow().notNull(),
}, (t) => [index("platform_activity_created_idx").on(t.createdAt)]);
