import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "../src/db";
import { account, activity, dinnerTables, eventMembers, events, guests, member, organization, platformAdmins, responses, settings, user } from "../src/db/schema";

const seedPassword = process.env.SEED_PASSWORD;
if (process.env.ALLOW_DEVELOPMENT_SEED !== "1" || !seedPassword || seedPassword.length < 12) {
  throw new Error("Set ALLOW_DEVELOPMENT_SEED=1 and a SEED_PASSWORD of at least 12 characters for a development database.");
}
const developmentPassword = seedPassword;

async function seed() {
  const now = new Date();
  const password = await hashPassword(developmentPassword);
  const result = await db.transaction(async (tx) => {
    const people = [
      { name: "Ama Mensah", email: "owner@gather.example" },
      { name: "Kofi Boateng", email: "manager@gather.example" },
      { name: "Platform Operator", email: "platform@gather.example" },
    ];
    const ids: string[] = [];
    for (const person of people) {
      await tx.insert(user).values({ id: randomUUID(), ...person, emailVerified: true }).onConflictDoNothing({ target: user.email });
      const [saved] = await tx.select().from(user).where(eq(user.email, person.email));
      ids.push(saved.id);
      await tx.insert(account).values({ id: randomUUID(), accountId: saved.id, providerId: "credential", userId: saved.id, password })
        .onConflictDoNothing({ target: [account.providerId, account.accountId] });
    }
    await tx.insert(platformAdmins).values({ userId: ids[2] }).onConflictDoNothing();
    const seeded: string[] = [];
    for (const [index, org] of [
      { name: "Cedar Foundation", slug: "cedar-foundation", event: "Founders’ Dinner", venue: "The Garden Room", color: "#526747" },
      { name: "Coastline Association", slug: "coastline-association", event: "Members’ Reception", venue: "Ocean View Hall", color: "#405c65" },
    ].entries()) {
      const [existing] = await tx.select().from(organization).where(eq(organization.slug, org.slug));
      if (existing) continue;
      const organizationId = randomUUID();
      await tx.insert(organization).values({ id: organizationId, name: org.name, slug: org.slug, createdAt: now });
      await tx.insert(settings).values({ organizationId, color: org.color, timezone: "Africa/Accra" });
      await tx.insert(member).values({ id: randomUUID(), organizationId, userId: ids[0], role: "owner", createdAt: now });
      const managerId = randomUUID();
      await tx.insert(member).values({ id: managerId, organizationId, userId: ids[1], role: "member", createdAt: now });
      const [event] = await tx.insert(events).values({ organizationId, name: org.event, slug: index ? "members-reception" : "founders-dinner",
        description: "Join us for an evening of good food and conversation.", venue: org.venue, location: "Accra, Ghana",
        deadline: new Date(+now + 14 * 86400000), startsAt: new Date(+now + 21 * 86400000), timezone: "Africa/Accra",
        dressCode: "Smart casual", instructions: "Please let the organiser know about dietary requirements.",
        seating: true, status: "published", publishedAt: now, capacity: 32, createdBy: ids[0],
      }).returning();
      const scope = { organizationId, eventId: event.id };
      await tx.insert(eventMembers).values({ ...scope, memberId: managerId, permissions: ["guests", "tables", "reports"] });
      const [table] = await tx.insert(dinnerTables).values([
        { ...scope, name: "Table 1", capacity: 8, displayOrder: 1 },
        { ...scope, name: "Table 2", capacity: 8, displayOrder: 2 },
        { ...scope, name: "Head table", capacity: 6, status: "restricted", displayOrder: 3, shape: "rectangular" },
      ]).returning();
      const names = index ? ["Esi Ofori", "Kwame Owusu", "Lydia Addo"] : ["Nana Asare", "Akua Badu", "Kojo Osei", "Abena Agyeman"];
      const records = await tx.insert(guests).values(names.map((name) => ({ ...scope, name, category: "Member" }))).returning();
      await tx.insert(responses).values([
        { ...scope, guestId: records[0].id, tableId: table.id, status: "confirmed" },
        { ...scope, guestId: records[1].id, status: "declined" },
      ]);
      await tx.insert(activity).values({ ...scope, userId: ids[0], action: "Event published", resourceType: "event", resourceId: event.id });
      seeded.push(org.slug);
    }
    return seeded;
  });
  console.info(result.length ? `Created development workspaces: ${result.join(", ")}.` : "Development workspaces already exist.");
}
seed().catch((error: unknown) => {
  console.error("Development seed failed.", error instanceof Error ? error.name : "");
  process.exitCode = 1;
});
