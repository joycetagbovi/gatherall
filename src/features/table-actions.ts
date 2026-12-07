"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { dinnerTables } from "@/db/schema";
import { AppError, formError, type FormState } from "@/lib/errors";
import { lockEvent, log, requireEvent, scoped, staffActor } from "./access";
import { tableOccupancy } from "./reservations";

const tableSchema = z.object({
  name: z.string().trim().min(1).max(100), category: z.string().trim().max(100).transform((value) => value || null),
  capacity: z.coerce.number().int().min(1).max(100),
  shape: z.enum(["round", "rectangular"]), status: z.enum(["available", "restricted", "disabled"]),
  displayOrder: z.coerce.number().int().min(0).max(100000),
});
export async function saveTable(orgSlug: string, eventId: string, tableId: string | null, _: FormState, data: FormData): Promise<FormState> {
  const ctx = await requireEvent(orgSlug, eventId, "tables");
  try {
    const input = tableSchema.parse(Object.fromEntries(data));
    const operation = data.get("operation") === "remove" ? "remove" : "save";
    const quantity = tableId ? 1 : z.coerce.number().int().min(1).max(100).parse(data.get("quantity") || 1);
    if (quantity > 1 && input.name.length > 95) throw new AppError("Use a shorter name for a group of tables.");
    if (operation === "remove" && !tableId) throw new AppError("Select a table to remove.");
    await db.transaction(async (tx) => {
      await lockEvent(tx, ctx.scope, { actor: staffActor(ctx), permission: "tables" });
      if (tableId) {
        const id = z.uuid().parse(tableId);
        const where = and(scoped(dinnerTables, ctx.scope), eq(dinnerTables.id, id));
        const [table] = await tx.select().from(dinnerTables).where(where);
        if (!table) throw new AppError("Dinner table unavailable.");
        const occupied = await tableOccupancy(tx, ctx.scope, id);
        if (operation === "remove") {
          if (occupied) throw new AppError("Move the assigned guests before removing this table.");
          await tx.delete(dinnerTables).where(where);
        } else {
          if (input.capacity < occupied) throw new AppError("Capacity cannot be reduced below the number of reservations.");
          await tx.update(dinnerTables).set({ ...input, updatedAt: new Date() }).where(where);
        }
      } else {
        await tx.insert(dinnerTables).values(Array.from({ length: quantity }, (_, index) => ({
          ...ctx.scope, ...input, name: quantity === 1 ? input.name : `${input.name} ${index + 1}`,
          displayOrder: input.displayOrder + index,
        })));
      }
      await log(tx, ctx.org.id, operation === "remove" ? "Dinner table removed" : tableId ? "Dinner table updated" : "Dinner tables created", "dinner_table",
        { userId: ctx.user.id, eventId, resourceId: tableId ?? undefined, metadata: { quantity } });
    });
    revalidatePath(`/dashboard/${orgSlug}`, "layout");
    return { success: operation === "remove" ? "Table removed." : tableId ? "Table saved." : `${quantity} table${quantity === 1 ? "" : "s"} created.` };
  } catch (error) { return formError(error); }
}
