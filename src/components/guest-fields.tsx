import { Field } from "@/components/forms";

export function GuestFields({ guest }: { guest?: { name: string; email: string | null; phone: string | null; category: string | null } }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <Field label="Full name" name="name" required maxLength={150} defaultValue={guest?.name} />
    <Field label="Email" name="email" type="email" maxLength={254} defaultValue={guest?.email ?? ""} />
    <Field label="Phone" name="phone" type="tel" maxLength={60} defaultValue={guest?.phone ?? ""} />
    <Field label="Category" name="category" maxLength={100} defaultValue={guest?.category ?? ""} />
  </div>;
}
