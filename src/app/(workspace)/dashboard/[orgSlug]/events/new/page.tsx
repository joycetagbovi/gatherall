import { notFound } from "next/navigation";
import { ActionForm } from "@/components/forms";
import { EventFields } from "@/components/event-form";
import { Card, PageHeading } from "@/components/ui";
import { isLeadership, requireTenant } from "@/features/access";
import { createEvent } from "@/features/event-actions";

export default async function NewEvent({ params }: { params: Promise<{ orgSlug: string }> }) {
  const { orgSlug } = await params;
  const tenant = await requireTenant(orgSlug);
  if (!isLeadership(tenant.member.role)) notFound();
  return <><PageHeading title="New event" description="Create a draft, then add guests, seating and publish when ready." />
    <Card className="max-w-4xl"><ActionForm action={createEvent.bind(null, orgSlug)} submit="Create event"><EventFields timezone={tenant.settings?.timezone ?? "UTC"} /></ActionForm></Card>
  </>;
}
