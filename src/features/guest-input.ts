import { parse } from "csv-parse/sync";
import { z } from "zod";
import { AppError } from "@/lib/errors";

const optional = (schema: z.ZodString) => z.union([schema, z.literal("")]).optional().transform((value) => value || null);
export const guestInput = z.object({
  name: z.string().trim().min(1, "Enter a guest name.").max(150),
  email: optional(z.string().trim().max(254).email()),
  phone: optional(z.string().trim().max(60)),
  category: optional(z.string().trim().max(100)),
});
export const importTemplate = "name,email,phone,category\r\n";
export function parseGuests(source: string) {
  let rows: Record<string, string>[];
  try {
    rows = parse(source, {
      bom: true, trim: true, skip_empty_lines: true, max_record_size: 2048,
      columns: (headers: string[]) => {
        const normalized = headers.map((header) => header.toLowerCase());
        if (!normalized.includes("name") || new Set(normalized).size !== normalized.length ||
          normalized.some((header) => !["name", "email", "phone", "category"].includes(header))) throw new Error();
        return normalized;
      },
    });
  } catch { throw new AppError("Use the CSV template and check that all rows use the same columns."); }
  if (rows.length < 1 || rows.length > 1000) throw new AppError("Upload a CSV with 1 to 1,000 guest rows.");
  return rows.map((row, index) => {
    const result = guestInput.safeParse(row);
    if (!result.success) throw new AppError(`Guest row ${index + 1}: ${result.error.issues[0]?.message ?? "Invalid guest details."}`);
    return result.data;
  });
}
