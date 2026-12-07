import Link from "next/link";
import { buttonVariants } from "./ui";

export function pageNumber(value: unknown) {
  const page = typeof value === "string" && /^\d{1,6}$/.test(value) ? Number(value) : 1;
  return Math.max(1, page);
}
export function Pagination({ page, total, size, filters }: { page: number; total: number; size: number; filters: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (number: number) => {
    const params = new URLSearchParams({ page: String(number) });
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    return "?" + params;
  };
  if (pages === 1 && page === 1) return null;
  return <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
    <span>Page {page} of {pages} · {total} results</span>
    <div className="flex gap-2">
      {page > 1 && <Link href={href(Math.min(pages, page - 1))} className={buttonVariants({ variant: "outline" })}>Previous</Link>}
      {page < pages && <Link href={href(page + 1)} className={buttonVariants({ variant: "outline" })}>Next</Link>}
    </div>
  </nav>;
}
