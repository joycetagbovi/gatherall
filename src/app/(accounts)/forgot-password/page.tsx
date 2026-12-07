import { AccountForm } from "@/components/account-form";
import { safeRedirect } from "@/lib/validation";
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; token?: string }> }) {
  const query = await searchParams;
  return <AccountForm mode="forgot-password" next={safeRedirect(typeof query.next === "string" ? query.next : undefined)} token={typeof query.token === "string" ? query.token : undefined} />;
}
