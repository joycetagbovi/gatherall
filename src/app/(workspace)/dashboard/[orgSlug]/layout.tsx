import { WorkspaceNav } from "@/components/workspace-nav";
import { isLeadership, memberships, requireTenant } from "@/features/access";
import { signOut } from "@/features/organization-actions";
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const ctx = await requireTenant(orgSlug);
  const orgs = await memberships(ctx.user.id);
  return <WorkspaceNav slug={orgSlug} reports={isLeadership(ctx.member.role)} user={{ name: ctx.user.name, email: ctx.user.email }} orgs={orgs} signout={signOut}>{children}</WorkspaceNav>;
}
