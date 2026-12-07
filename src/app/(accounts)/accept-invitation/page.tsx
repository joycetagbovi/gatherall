import Link from "next/link";
import { ActionForm } from "@/components/forms";
import { buttonVariants } from "@/components/ui";
import { getUser } from "@/features/access";
import { acceptMember } from "@/features/organization-actions";

export default async function AcceptPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const query = await searchParams;
  const id = typeof query.id === "string" ? query.id : "";
  const user = await getUser();
  const next = encodeURIComponent(`/accept-invitation?id=${encodeURIComponent(id)}`);
  return <><h1 className="mb-3 text-2xl font-semibold">Workspace invitation</h1>
    {!id ? <p>This invitation link is incomplete.</p> : user?.emailVerified
      ? <><p className="mb-5 text-sm text-muted">Accept as {user.email}.</p><ActionForm action={acceptMember.bind(null, id)} submit="Accept invitation" /></>
      : <><p className="mb-5 text-sm text-muted">Sign in with the email address that received the invitation.</p><div className="flex flex-wrap gap-2"><Link href={`/login?next=${next}`} className={buttonVariants()}>Sign in</Link><Link href={`/register?next=${next}`} className={buttonVariants({ variant: "outline" })}>Create account</Link></div></>}
  </>;
}
