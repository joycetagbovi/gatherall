"use server";

import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { invitation, member, organization, settings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { AppError, formError, type FormState } from "@/lib/errors";
import { color, imageUrl, slug, timezone } from "@/lib/validation";
import { assertActive, isLeadership, log, requireTenant, requireUser } from "./access";

const orgInput = z.object({
  name: z.string().trim().min(2).max(100), slug, color, timezone, logo: imageUrl,
  contact: z.string().trim().max(200),
});
const parseOrg = (data: FormData) => orgInput.parse(Object.fromEntries(data));
function branding(input: z.infer<typeof orgInput>) {
  return { color: input.color, contact: input.contact, timezone: input.timezone, updatedAt: new Date() };
}
export async function createOrganization(_: FormState, data: FormData): Promise<FormState> {
  const user = await requireUser("/onboarding");
  let destination: string;
  try {
    const input = parseOrg(data);
    const org = await auth.api.createOrganization({
      headers: await headers(), body: { name: input.name, slug: input.slug, logo: input.logo ?? undefined },
    });
    if (!org) throw new AppError("Unable to create the workspace.");
    await db.transaction(async (tx) => {
      await tx.insert(settings).values({ organizationId: org.id, ...branding(input) });
      await log(tx, org.id, "Workspace created", "organization", { userId: user.id, resourceId: org.id });
    });
    destination = `/dashboard/${org.slug}/events/new`;
  } catch (error) { return formError(error); }
  redirect(destination);
}
export async function updateOrganization(orgSlug: string, _: FormState, data: FormData): Promise<FormState> {
  const tenant = await requireTenant(orgSlug);
  if (tenant.member.role !== "owner") return { error: "Only the owner can edit workspace settings." };
  let nextSlug: string;
  try {
    const input = parseOrg(data);
    nextSlug = input.slug;
    await db.transaction(async (tx) => {
      await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, tenant.org.id)).for("update");
      await assertActive(tx, tenant.org.id);
      const [actor] = await tx.select({ role: member.role }).from(member).where(and(eq(member.id, tenant.member.id), eq(member.organizationId, tenant.org.id)));
      if (actor?.role !== "owner") throw new AppError("Only the owner can edit workspace settings.");
      await tx.update(organization).set({ name: input.name, slug: input.slug, logo: input.logo }).where(eq(organization.id, tenant.org.id));
      await tx.insert(settings).values({ organizationId: tenant.org.id, ...branding(input) }).onConflictDoUpdate({
        target: settings.organizationId, set: branding(input),
      });
      await log(tx, tenant.org.id, "Workspace settings updated", "organization", { userId: tenant.user.id, resourceId: tenant.org.id });
    });
  } catch (error) { return formError(error); }
  if (nextSlug !== orgSlug) redirect(`/dashboard/${nextSlug}/settings`);
  revalidatePath(`/dashboard/${orgSlug}`, "layout");
  return { success: "Workspace settings saved." };
}
export async function inviteMember(orgSlug: string, _: FormState, data: FormData): Promise<FormState> {
  const tenant = await requireTenant(orgSlug);
  try {
    const input = z.object({ email: z.email().max(254), role: z.enum(["admin", "member"]) }).parse(Object.fromEntries(data));
    if (!isLeadership(tenant.member.role) || (tenant.member.role !== "owner" && input.role === "admin")) throw new AppError("You cannot invite members with this role.");
    const result = await auth.api.createInvitation({
      headers: await headers(), body: { ...input, organizationId: tenant.org.id, resend: true },
    });
    await log(db, tenant.org.id, "Team invitation sent", "invitation", { userId: tenant.user.id, resourceId: result.id });
    revalidatePath(`/dashboard/${orgSlug}/members`);
    return { success: "Invitation sent." };
  } catch (error) { return formError(error); }
}
export async function acceptMember(invitationId: string, _: FormState): Promise<FormState> {
  const user = await requireUser(`/accept-invitation?id=${encodeURIComponent(invitationId)}`);
  let destination: string;
  try {
    const [invite] = await db.select({ slug: organization.slug, organizationId: organization.id, suspended: settings.suspendedAt })
      .from(invitation).innerJoin(organization, eq(organization.id, invitation.organizationId))
      .leftJoin(settings, eq(settings.organizationId, organization.id))
      .where(and(eq(invitation.id, z.string().min(10).max(150).parse(invitationId)), eq(invitation.email, user.email.toLowerCase())));
    if (!invite || invite.suspended) throw new AppError("This invitation is unavailable.");
    await auth.api.acceptInvitation({ headers: await headers(), body: { invitationId } });
    await log(db, invite.organizationId, "Team invitation accepted", "invitation", { userId: user.id, resourceId: invitationId });
    destination = `/dashboard/${invite.slug}`;
  } catch (error) { return formError(error); }
  redirect(destination);
}
export async function changeMember(orgSlug: string, memberId: string, _: FormState, data: FormData): Promise<FormState> {
  const tenant = await requireTenant(orgSlug);
  try {
    const action = z.enum(["admin", "member", "remove", "transfer"]).parse(data.get("operation"));
    if (!isLeadership(tenant.member.role) || tenant.member.id === memberId) throw new AppError("This team change is unavailable.");
    await db.transaction(async (tx) => {
      await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, tenant.org.id)).for("update");
      await assertActive(tx, tenant.org.id);
      const key = (id: string) => and(eq(member.organizationId, tenant.org.id), eq(member.id, id));
      const [actor] = await tx.select().from(member).where(key(tenant.member.id));
      const [target] = await tx.select().from(member).where(key(memberId));
      if (!actor || !target || !isLeadership(actor.role) || target.role === "owner" ||
          (actor.role === "admin" && (target.role !== "member" || action !== "remove"))) throw new AppError("You cannot make this team change.");
      if (action === "remove") await tx.delete(member).where(key(memberId));
      else if (action === "transfer") {
        await tx.update(member).set({ role: "owner" }).where(key(memberId));
        await tx.update(member).set({ role: "admin" }).where(key(actor.id));
      } else await tx.update(member).set({ role: action }).where(key(memberId));
      await log(tx, tenant.org.id, action === "transfer" ? "Ownership transferred" : "Team membership updated", "member", { userId: tenant.user.id, resourceId: memberId, metadata: { action } });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: "Team membership updated." };
  } catch (error) { return formError(error); }
}
export async function cancelTeamInvite(orgSlug: string, invitationId: string, _: FormState): Promise<FormState> {
  const tenant = await requireTenant(orgSlug);
  try {
    const [target] = await db.select().from(invitation).where(and(eq(invitation.organizationId, tenant.org.id), eq(invitation.id, invitationId)));
    if (!target || !isLeadership(tenant.member.role) || (tenant.member.role === "admin" && target.role !== "member")) throw new AppError("This invitation is unavailable.");
    await auth.api.cancelInvitation({ headers: await headers(), body: { invitationId } });
    await log(db, tenant.org.id, "Team invitation revoked", "invitation", { userId: tenant.user.id, resourceId: invitationId });
    revalidatePath(`/dashboard/${orgSlug}/members`);
    return { success: "Invitation revoked." };
  } catch (error) { return formError(error); }
}
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/");
}
