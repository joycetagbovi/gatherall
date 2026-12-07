import { ActionForm } from "@/components/forms";
import { OrgFields } from "@/components/org-form";
import { Card, PageHeading } from "@/components/ui";
import { requireTenant } from "@/features/access";
import { updateOrganization } from "@/features/organization-actions";

export default async function SettingsPage({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  return <><PageHeading title="Workspace settings" description="Manage your organisation profile and invitation branding." /><Card className="max-w-3xl">
    {tenant.member.role === "owner" ? <ActionForm action={updateOrganization.bind(null, orgSlug)} submit="Save settings"><OrgFields tenant={tenant} /></ActionForm>
      : <dl className="grid gap-4 text-sm"><div><dt className="text-muted">Organisation</dt><dd>{tenant.org.name}</dd></div><div><dt className="text-muted">Timezone</dt><dd>{tenant.settings?.timezone ?? "UTC"}</dd></div><div><dt className="text-muted">Public contact</dt><dd>{tenant.settings?.contact || "—"}</dd></div></dl>}
  </Card></>;
}
