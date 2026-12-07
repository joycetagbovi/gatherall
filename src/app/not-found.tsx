import Link from "next/link";
import { Brand, buttonVariants } from "@/components/ui";
export default function NotFound() {
  return <main id="main" className="mx-auto max-w-lg px-5 py-20">
    <Brand /><h1 className="mt-9 text-3xl font-semibold tracking-tight">Page unavailable</h1>
    <p className="mt-3 text-sm text-muted">Check the address or ask the organiser for an updated link.</p>
    <Link href="/" className={buttonVariants({ className: "mt-5" })}>Back to Gathero</Link>
  </main>;
}
