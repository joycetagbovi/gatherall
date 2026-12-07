import { desc } from "drizzle-orm";
import { Card, Empty, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { platformActivity } from "@/db/schema";
import { requirePlatform } from "@/features/access";
import { platformStats } from "@/features/platform";
import { formatDate } from "@/lib/dates";

export default async function Admin() {
  await requirePlatform();
  const [{ orgs, users, event, rsvp, recent }, operators] = await Promise.all([
    platformStats(),
    db.select({ id: platformActivity.id, action: platformActivity.action, createdAt: platformActivity.createdAt }).from(platformActivity).orderBy(desc(platformActivity.createdAt)).limit(10),
  ]);
  const items = [
    ["Organisations", orgs.total], ["Suspended workspaces", orgs.suspended], ["Registered users", users.total], ["Events", event.total], ["RSVP responses", rsvp.total],
  ];
  const timeline = [...recent, ...operators.map((entry) => ({ ...entry, org: "Platform accounts" }))].sort((a, b) => +b.createdAt - +a.createdAt).slice(0, 10);
  return <><PageHeading title="Platform overview" description="Organisation, account and RSVP activity across Gathero." />
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{items.map(([label, value]) => <Card key={label}><p className="text-sm text-muted">{label}</p><p className="mt-2 text-3xl font-semibold">{value}</p></Card>)}</div>
    <Card className="mt-5"><h2 className="mb-3 font-semibold">Recent platform activity</h2>{timeline.length ? <ul className="divide-y divide-line">{timeline.map((item) => <li className="grid gap-1 py-3 text-sm sm:grid-cols-3" key={item.id}><span className="font-semibold">{item.action}</span><span>{item.org}</span><span className="text-muted">{formatDate(item.createdAt, "UTC")} UTC</span></li>)}</ul> : <Empty>No platform activity yet.</Empty>}</Card>
  </>;
}
