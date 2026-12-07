import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalDatabase = globalThis as typeof globalThis & {
  rsvpPool?: { connectionString: string | undefined; pool: Pool };
};
const connectionString = process.env.DATABASE_URL;
const previous = globalDatabase.rsvpPool;
const reusablePool = previous?.connectionString === connectionString ? previous?.pool : undefined;
const pool = reusablePool ?? new Pool({
  connectionString,
  max: 4,
  connectionTimeoutMillis: 8_000,
  idleTimeoutMillis: 10_000,
  allowExitOnIdle: true,
});
if (!reusablePool) pool.on("error", () => console.error("An idle database connection failed."));
if (process.env.NODE_ENV !== "production") {
  globalDatabase.rsvpPool = { connectionString, pool };
  if (previous?.pool && previous.pool !== pool) {
    void previous.pool.end().catch(() => console.error("The previous database pool could not close."));
  }
}
export const db = drizzle(pool, { schema });
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
