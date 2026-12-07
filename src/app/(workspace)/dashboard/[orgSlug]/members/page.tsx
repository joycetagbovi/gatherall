import { and, eq, gt } from "drizzle-orm";
import { Badge, Card, Empty, PageHeading } from "@/components/ui";
import { ActionForm, Field, Select } from "@/components/forms";
import { db } from "@/db";
import { invitation, member, user } from "@/db/schema";
import { isLeadership, requireTenant } from "@/features/access";
import { cancelTeamInvite, changeMember, inviteMember } from "@/features/organization-actions";

const labels: Record<string, string> = { owner: "Owner", admin: "Admin", member: "Event manager" };
export default async function MembersPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const ctx = await requireTenant(orgSlug);
  const lead = isLeadership(ctx.member.role);
  const people = await db.select({ id: member.id, role: member.role, name: user.name, email: user.email }).from(member)
    .innerJoin(user, eq(user.id, member.userId)).where(eq(member.organizationId, ctx.org.id)).orderBy(user.name);
  const pending = lead ? await db.select().from(invitation).where(and(eq(invitation.organizationId, ctx.org.id), eq(invitation.status, "pending"),
    gt(invitation.expiresAt, new Date()), ctx.member.role === "admin" ? eq(invitation.role, "member") : undefined)) : [];
  return <><PageHeading title="Team members" description="Manage who can access this workspace and its events." />
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Card><h2 className="mb-3 font-semibold">Members</h2><ul className="divide-y divide-line">{people.map((person) => {
        const editable = person.id !== ctx.member.id && person.role !== "owner" && (ctx.member.role === "owner" || (ctx.member.role === "admin" && person.role === "member"));
        return <li key={person.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start">
          <div><p className="break-words text-sm font-semibold">{person.name} <Badge>{labels[person.role] || person.role}</Badge></p><p className="break-all text-xs text-muted">{person.email}</p></div>
          {editable && <ActionForm action={changeMember.bind(null, orgSlug, person.id)} variant="outline" submit="Apply change">
            <Select label="Membership action" name="operation">{ctx.member.role === "owner" && <><option value={person.role === "admin" ? "member" : "admin"}>Make {person.role === "admin" ? "event manager" : "admin"}</option><option value="transfer">Transfer ownership</option></>}<option value="remove">Remove member</option></Select>
          </ActionForm>}</li>;
      })}</ul></Card>
      {lead && <div className="space-y-4"><Card><h2 className="mb-4 font-semibold">Invite a teammate</h2>
        <ActionForm action={inviteMember.bind(null, orgSlug)} submit="Send invitation"><Field label="Email address" name="email" type="email" required />
          <Select label="Role" name="role"><option value="member">Event manager</option>{ctx.member.role === "owner" && <option value="admin">Admin</option>}</Select>
        </ActionForm></Card>
        <Card><h2 className="mb-4 font-semibold">Pending invitations</h2>{pending.length ? <ul className="space-y-4">{pending.map((entry) => <li key={entry.id} className="space-y-2 text-sm"><p className="break-all">{entry.email}</p><ActionForm action={cancelTeamInvite.bind(null, orgSlug, entry.id)} submit="Revoke" variant="outline" /></li>)}</ul> : <Empty>No pending invitations.</Empty>}</Card>
      </div>}
    </div>
  </>;
}
