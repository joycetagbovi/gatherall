import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { OrgFields } from "@/components/org-form";
import { Brand, Card, PageHeading } from "@/components/ui";
import { requireUser } from "@/features/access";
import { createOrganization } from "@/features/organization-actions";

export default async function Onboarding() {
  await requireUser("/onboarding");
  return <main id="main" className="mx-auto max-w-2xl px-5 py-14">
    <div className="mb-10"><Brand /><Link className="float-right text-sm text-brand" href="/dashboard">Workspaces</Link></div>
    <PageHeading title="Create your workspace" description="Add your organisation details and branding, then create your first event." />
    <Card><ActionForm action={createOrganization} submit="Create workspace"><OrgFields /></ActionForm></Card>
  </main>;
}
