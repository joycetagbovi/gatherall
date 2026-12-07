import { and, count, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { activity, events, member, organization, responses, settings, user } from "@/db/schema";

export async function platformStats() {
  const [[orgs], [users], [event], [rsvp], recent] = await Promise.all([
    db.select({ total: count(), suspended: sql<number>`count(${settings.suspendedAt})`.mapWith(Number) })
      .from(organization).leftJoin(settings, eq(organization.id, settings.organizationId)),
    db.select({ total: count() }).from(user),
    db.select({ total: count() }).from(events),
    db.select({ total: count() }).from(responses).where(sql`${responses.status} <> 'pending'`),
    db.select({ id: activity.id, org: organization.name, action: activity.action, createdAt: activity.createdAt })
      .from(activity).innerJoin(organization, eq(organization.id, activity.organizationId))
      .orderBy(desc(activity.createdAt)).limit(10),
  ]);
  return { orgs, users, event, rsvp, recent };
}
export async function platformOrganizations(page: number, search: string, status: string) {
  const where = and(search ? sql`strpos(lower(${organization.name} || ' ' || ${organization.slug}), lower(${search.slice(0, 100)})) > 0` : undefined,
    status === "active" ? isNull(settings.suspendedAt) : status === "suspended" ? isNotNull(settings.suspendedAt) : undefined);
  const [items, [total]] = await Promise.all([
    db.select({ id: organization.id, name: organization.name, slug: organization.slug, createdAt: organization.createdAt,
      suspendedAt: settings.suspendedAt, members: sql<number>`(select count(*) from ${member} m where m.organization_id = "organization"."id")`.mapWith(Number),
      events: sql<number>`(select count(*) from ${events} e where e.organization_id = "organization"."id")`.mapWith(Number),
    }).from(organization).leftJoin(settings, eq(organization.id, settings.organizationId)).where(where)
      .orderBy(desc(organization.createdAt), organization.id).limit(20).offset((page - 1) * 20),
    db.select({ value: count() }).from(organization).leftJoin(settings, eq(organization.id, settings.organizationId)).where(where),
  ]);
  return { items, total: total.value };
}
export async function platformUsers(page: number, search: string) {
  const where = search ? sql`strpos(lower(${user.name} || ' ' || ${user.email}), lower(${search.slice(0, 100)})) > 0` : undefined;
  const [items, [total]] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, verified: user.emailVerified, createdAt: user.createdAt, suspendedAt: user.suspendedAt,
      memberships: sql<number>`(select count(*) from ${member} m where m.user_id = "user"."id")`.mapWith(Number),
    }).from(user).where(where).orderBy(desc(user.createdAt), user.id).limit(20).offset((page - 1) * 20),
    db.select({ value: count() }).from(user).where(where),
  ]);
  return { items, total: total.value };
}
