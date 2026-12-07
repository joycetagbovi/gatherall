import { ActionForm } from "@/components/forms";
import { Pagination, pageNumber } from "@/components/pagination";
import { Badge, Button, Empty, PageHeading } from "@/components/ui";
import { requirePlatform } from "@/features/access";
import { platformOrganizations } from "@/features/platform";
import { changeOrganizationStatus } from "@/features/platform-actions";
import { formatDate } from "@/lib/dates";

export default async function Organizations({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requirePlatform();
  const query = await searchParams;
  const search = typeof query.search === "string" ? query.search : "";
  const status = typeof query.status === "string" ? query.status : "";
  const page = pageNumber(query.page);
  const { items, total } = await platformOrganizations(page, search, status);
  return <><PageHeading title="Organisations" description="View workspace membership, event counts and access status." />
    <form className="mb-4 flex flex-wrap gap-2"><input className="field w-full sm:w-60" aria-label="Search organisations" name="search" placeholder="Search organisations" maxLength={100} defaultValue={search} />
      <select className="field w-full sm:w-44" name="status" aria-label="Workspace status" defaultValue={status}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select><Button variant="outline">Filter</Button></form>
    {items.length ? <div className="overflow-x-auto rounded-xl border border-line bg-surface"><table className="w-full min-w-[680px]">
      <thead className="bg-paper"><tr><th>Organisation</th><th>Status</th><th>Members</th><th>Events</th><th>Created</th><th>Access</th></tr></thead><tbody>
        {items.map((org) => <tr key={org.id}><td><p className="font-semibold">{org.name}</p><p className="text-xs text-muted">{org.slug}</p></td>
          <td><Badge tone={org.suspendedAt ? "red" : "green"}>{org.suspendedAt ? "Suspended" : "Active"}</Badge></td>
          <td>{org.members}</td><td>{org.events}</td><td>{formatDate(org.createdAt, "UTC", false)}</td>
          <td><ActionForm action={changeOrganizationStatus.bind(null, org.id, !org.suspendedAt)} variant={org.suspendedAt ? "outline" : "danger"} submit={org.suspendedAt ? "Activate" : "Suspend"} /></td></tr>)}
      </tbody></table></div> : <Empty>No organisations match this view.</Empty>}
    <Pagination page={page} total={total} size={20} filters={{ search, status }} />
  </>;
}
