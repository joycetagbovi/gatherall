"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { organization, platformActivity, platformAdmins, session, settings, user } from "@/db/schema";
import { AppError, formError, type FormState } from "@/lib/errors";
import { log, requirePlatform } from "./access";

export async function changeOrganizationStatus(id: string, suspended: boolean, _: FormState): Promise<FormState> {
  const actor = await requirePlatform();
  try {
    const organizationId = z.string().min(1).max(150).parse(id);
    await db.transaction(async (tx) => {
      const [org] = await tx.select({ id: organization.id }).from(organization).where(eq(organization.id, organizationId)).for("update");
      if (!org) throw new AppError("Workspace unavailable.");
      const values = { suspendedAt: suspended ? new Date() : null, updatedAt: new Date() };
      await tx.insert(settings).values({ organizationId, ...values }).onConflictDoUpdate({ target: settings.organizationId, set: values });
      await log(tx, organizationId, suspended ? "Workspace suspended" : "Workspace activated", "platform", { userId: actor.id, resourceId: organizationId });
    });
    revalidatePath("/admin", "layout");
    return { success: suspended ? "Workspace suspended." : "Workspace activated." };
  } catch (error) { return formError(error); }
}
export async function changeUserStatus(id: string, suspended: boolean, _: FormState): Promise<FormState> {
  const actor = await requirePlatform();
  try {
    const userId = z.string().min(1).max(150).parse(id);
    await db.transaction(async (tx) => {
      const [admin] = await tx.select().from(platformAdmins).where(eq(platformAdmins.userId, userId));
      if (admin) throw new AppError("Platform operators cannot be suspended here.");
      const [account] = await tx.update(user).set({ suspendedAt: suspended ? new Date() : null, updatedAt: new Date() })
        .where(eq(user.id, userId)).returning({ id: user.id });
      if (!account) throw new AppError("Account unavailable.");
      if (suspended) await tx.delete(session).where(eq(session.userId, userId));
      await tx.insert(platformActivity).values({ actorId: actor.id, action: suspended ? "User suspended" : "User activated", targetId: userId });
    });
    revalidatePath("/admin", "layout");
    return { success: suspended ? "Account suspended." : "Account activated." };
  } catch (error) { return formError(error); }
}
