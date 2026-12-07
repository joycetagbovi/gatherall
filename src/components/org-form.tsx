import { Field } from "@/components/forms";
import type { Tenant } from "@/features/access";

export function OrgFields({ tenant }: { tenant?: Tenant }) {
  return <div className="grid gap-4 sm:grid-cols-2">
    <Field label="Organisation name" name="name" required maxLength={100} defaultValue={tenant?.org.name} />
    <Field label="Workspace slug" name="slug" required minLength={2} maxLength={70} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={tenant?.org.slug} hint="Used in your workspace and invitation URLs." />
    <Field label="Logo URL" name="logo" type="url" defaultValue={tenant?.org.logo ?? ""} placeholder="https://" />
    <Field label="Brand colour" name="color" type="color" required defaultValue={tenant?.settings?.color ?? "#3c4b32"} />
    <Field label="Default timezone" name="timezone" required defaultValue={tenant?.settings?.timezone ?? "UTC"} hint="Use an IANA name such as Africa/Accra." />
    <Field label="Public contact information" name="contact" maxLength={200} defaultValue={tenant?.settings?.contact} />
  </div>;
}
