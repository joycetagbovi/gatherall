import { inArray } from "drizzle-orm";
import { ActionForm } from "@/components/forms";
import { Pagination, pageNumber } from "@/components/pagination";
import { Badge, Button, Empty, PageHeading } from "@/components/ui";
import { db } from "@/db";
import { platformAdmins } from "@/db/schema";
import { requirePlatform } from "@/features/access";
import { platformUsers } from "@/features/platform";
import { changeUserStatus } from "@/features/platform-actions";
import { formatDate } from "@/lib/dates";

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePlatform();
  const query = await searchParams;
  const search = typeof query.search === "string" ? query.search : "";
  const page = pageNumber(query.page);
  const { items, total } = await platformUsers(page, search);
  const admins = items.length ? await db.select({ id: platformAdmins.userId }).from(platformAdmins).where(inArray(platformAdmins.userId, items.map((item) => item.id))) : [];
  const operators = new Set(admins.map((admin) => admin.id));
  return <><PageHeading title="Platform users" description="Review account verification and workspace memberships." />
    <form className="mb-4 flex flex-wrap gap-2"><input className="field w-full sm:w-64" aria-label="Search accounts" name="search" placeholder="Search name or email" maxLength={100} defaultValue={search} /><Button variant="outline">Search</Button></form>
    {items.length ? <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[690px]">
      <thead className="bg-paper"><tr><th>Account</th><th>Email verification</th><th>Workspaces</th><th>Registered</th><th>Access</th></tr></thead><tbody>
        {items.map((user) => <tr key={user.id}><td><p className="font-semibold">{user.name}</p><p className="text-xs text-muted">{user.email}</p></td>
          <td><Badge tone={user.verified ? "green" : "amber"}>{user.verified ? "Verified" : "Pending"}</Badge></td><td>{user.memberships}</td><td>{formatDate(user.createdAt, "UTC", false)}</td>
          <td>{operators.has(user.id) ? <Badge>Platform operator</Badge> : <ActionForm action={changeUserStatus.bind(null, user.id, !user.suspendedAt)} variant={user.suspendedAt ? "outline" : "danger"} submit={user.suspendedAt ? "Reactivate account" : "Suspend account"} />}</td></tr>)}
      </tbody></table></div> : <Empty>No accounts match this view.</Empty>}
    <Pagination page={page} total={total} size={20} filters={{ search }} />
  </>;
}
