import { and, eq, isNull, sql, type SQLWrapper } from "drizzle-orm";
import { cache } from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { db, type Transaction } from "@/db";
import { activity, eventMembers, events, member, organization, platformAdmins, settings, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { AppError } from "@/lib/errors";
import { slug, uuid } from "@/lib/validation";

export const permissions = ["event", "guests", "tables", "reports"] as const;
export type Permission = typeof permissions[number];
export const isLeadership = (role: string) => role === "owner" || role === "admin";
export const getUser = cache(async () => {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const [account] = await db.select({ id: user.id }).from(user).where(and(eq(user.id, session.user.id), isNull(user.suspendedAt)));
  return account ? session.user : null;
});
export async function requireUser(next = "/dashboard") {
  const user = await getUser();
  if (!user?.emailVerified) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
export async function memberships(userId: string) {
  return db.select({ id: organization.id, name: organization.name, slug: organization.slug,
    logo: organization.logo, role: member.role, memberId: member.id, suspended: settings.suspendedAt })
    .from(member).innerJoin(organization, eq(organization.id, member.organizationId))
    .leftJoin(settings, eq(settings.organizationId, organization.id))
    .where(eq(member.userId, userId)).orderBy(organization.name);
}
export async function resolveMembership(userId: string, orgSlug: string) {
  if (!slug.safeParse(orgSlug).success) return null;
  return (await db.select({
    org: organization, member, settings,
  }).from(member).innerJoin(organization, eq(organization.id, member.organizationId))
    .leftJoin(settings, eq(settings.organizationId, organization.id))
    .where(and(eq(member.userId, userId), eq(organization.slug, orgSlug), isNull(settings.suspendedAt))).limit(1))[0] ?? null;
}
export const requireTenant = cache(async (orgSlug: string) => {
  const user = await requireUser(`/dashboard/${orgSlug}`);
  const tenant = await resolveMembership(user.id, orgSlug);
  if (!tenant) notFound();
  return { ...tenant, user };
});
export type Tenant = Awaited<ReturnType<typeof requireTenant>>;
export type Scope = { organizationId: string; eventId: string };
export function scoped(table: { organizationId: SQLWrapper; eventId: SQLWrapper }, scope: Scope) {
  return and(eq(table.organizationId, scope.organizationId), eq(table.eventId, scope.eventId));
}
export const eventKey = ({ organizationId, eventId }: Scope) => and(eq(events.organizationId, organizationId), eq(events.id, eventId));

export async function eventPermissions(tenant: Tenant, eventId: string): Promise<readonly string[]> {
  if (isLeadership(tenant.member.role)) return permissions;
  const [assignment] = await db.select({ permissions: eventMembers.permissions }).from(eventMembers)
    .where(and(scoped(eventMembers, { organizationId: tenant.org.id, eventId }), eq(eventMembers.memberId, tenant.member.id)));
  return assignment?.permissions ?? [];
}
export const requireEvent = cache(async (orgSlug: string, eventId: string, permission?: Permission) => {
  const tenant = await requireTenant(orgSlug);
  if (!uuid.safeParse(eventId).success) notFound();
  const scope = { organizationId: tenant.org.id, eventId };
  const [event] = await db.select().from(events).where(eventKey(scope));
  const grants = await eventPermissions(tenant, eventId);
  if (!event || !grants.length || (permission && !grants.includes(permission))) notFound();
  return { ...tenant, event, scope, grants };
});
export function visibleEvents(tenant: Tenant, permission?: Permission) {
  const organizationScope = eq(events.organizationId, tenant.org.id);
  if (isLeadership(tenant.member.role)) return organizationScope;
  const grant = permission ? sql`${permission} = any(${eventMembers.permissions})` : sql`cardinality(${eventMembers.permissions}) > 0`;
  return and(organizationScope, sql`exists (select 1 from ${eventMembers} where ${eventMembers.organizationId} = ${events.organizationId} and ${eventMembers.eventId} = ${events.id} and ${eventMembers.memberId} = ${tenant.member.id} and ${grant})`);
}
export async function assertActive(tx: Transaction, organizationId: string) {
  await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("share");
  const [state] = await tx.select({ suspendedAt: settings.suspendedAt }).from(settings).where(eq(settings.organizationId, organizationId));
  if (state?.suspendedAt) throw new AppError("This workspace is suspended.");
}
export type StaffActor = { userId: string; memberId: string };
export const staffActor = (tenant: Tenant): StaffActor => ({ userId: tenant.user.id, memberId: tenant.member.id });
export async function currentRole(tx: Transaction, organizationId: string, actor: StaffActor) {
  const [current] = await tx.select({ role: member.role }).from(member).where(and(
    eq(member.organizationId, organizationId), eq(member.id, actor.memberId), eq(member.userId, actor.userId),
  ));
  if (!current) throw new AppError("Your workspace membership has changed.");
  return current.role;
}
export async function currentEventGrants(tx: Transaction, scope: Scope, actor: StaffActor) {
  if (isLeadership(await currentRole(tx, scope.organizationId, actor))) return [...permissions];
  const [assignment] = await tx.select({ permissions: eventMembers.permissions }).from(eventMembers)
    .where(and(scoped(eventMembers, scope), eq(eventMembers.memberId, actor.memberId)));
  return assignment?.permissions ?? [];
}
export async function lockEvent(tx: Transaction, scope: Scope, access?: { actor: StaffActor; permission: Permission; leadership?: boolean }) {
  await assertActive(tx, scope.organizationId);
  const [event] = await tx.select().from(events).where(eventKey(scope)).for("update");
  if (!event) throw new AppError("Event unavailable.");
  if (access) {
    const allowed = access.leadership
      ? isLeadership(await currentRole(tx, scope.organizationId, access.actor))
      : (await currentEventGrants(tx, scope, access.actor)).includes(access.permission);
    if (!allowed) throw new AppError("You no longer have permission for this event.");
  }
  return event;
}
export async function requirePlatform() {
  const user = await requireUser("/admin");
  const [admin] = await db.select().from(platformAdmins).where(eq(platformAdmins.userId, user.id));
  if (!admin) notFound();
  return user;
}
export function log(tx: typeof db | Transaction, organizationId: string, action: string, resourceType: string, options: {
  userId?: string; eventId?: string; resourceId?: string; metadata?: Record<string, unknown>;
} = {}) {
  return tx.insert(activity).values({ organizationId, action, resourceType, ...options });
}
