import Link from "next/link";
import { redirect } from "next/navigation";
import { Brand, Badge, Card, PageHeading, buttonVariants } from "@/components/ui";
import { memberships, requireUser } from "@/features/access";
import { signOut } from "@/features/organization-actions";

export default async function WorkspaceIndex() {
  const user = await requireUser();
  const list = await memberships(user.id);
  if (!list.length) redirect("/onboarding");
  if (list.length === 1 && !list[0].suspended) redirect(`/dashboard/${list[0].slug}`);
  return <main id="main" className="mx-auto max-w-2xl px-5 py-14">
    <div className="mb-10 flex justify-between"><Brand /><form action={signOut}><button className={buttonVariants({ variant: "ghost" })}>Sign out</button></form></div>
    <PageHeading title="Your workspaces" />
    <div className="grid gap-3">{list.map((org) => <Card key={org.id}><div className="flex items-center justify-between gap-3">
      <span>{org.name}</span>{org.suspended ? <Badge tone="red">Suspended</Badge> : <Link className={buttonVariants({ variant: "outline" })} href={`/dashboard/${org.slug}`}>Open workspace</Link>}</div></Card>)}</div>
    <Link className={buttonVariants({ className: "mt-5" })} href="/onboarding">Create workspace</Link>
  </main>;
}
