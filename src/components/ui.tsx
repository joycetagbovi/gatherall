import type { ComponentProps, ReactNode } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { cva } from "class-variance-authority";
import Link from "next/link";
import { Aperture } from "lucide-react";

export function cn(...values: ClassValue[]) {
  return twMerge(clsx(values));
}
export const buttonVariants = cva("inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:pointer-events-none disabled:opacity-50", {
  variants: {
    variant: {
      primary: "bg-brand text-on-brand hover:bg-brand-hover",
      outline: "border border-line bg-surface text-ink hover:bg-paper",
      ghost: "text-ink hover:bg-paper",
      danger: "bg-red-50 text-red-800 hover:bg-red-100",
    },
  },
  defaultVariants: { variant: "primary" },
});
export function Button({ className, variant, ...props }: ComponentProps<"button"> & { variant?: "primary" | "outline" | "ghost" | "danger" }) {
  return <button className={cn(buttonVariants({ variant }), className)} {...props} />;
}
export function Brand({ href = "/" }: { href?: string }) {
  return <Link href={href} className="inline-flex items-center gap-2.5 text-2xl font-semibold tracking-[-.055em]">
    <span className="grid size-9 place-items-center rounded-[10px] bg-brand text-on-brand"><Aperture size={21} aria-hidden /></span>
    <span>Gather<span className="text-sage">.</span></span>
  </Link>;
}
export function PageHeading({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-3xl font-semibold tracking-[-.045em] text-title sm:text-[2.15rem]">{title}</h1>
      {description && <p className="mt-2 text-sm text-muted">{description}</p>}</div>
    {children}
  </header>;
}
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("min-w-0 rounded-xl border border-line bg-surface p-5 sm:p-6", className)}>{children}</section>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line bg-paper/50 p-8 text-center text-sm text-muted">{children}</div>;
}
export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "green" | "amber" | "red" }) {
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize", {
    neutral: "bg-stone-100 text-stone-700", green: "bg-green-100 text-green-900",
    amber: "bg-amber-100 text-amber-900", red: "bg-red-100 text-red-900",
  }[tone])}>{children}</span>;
}

export function MetricStrip({ items }: { items: { label: string; value: number; detail?: string }[] }) {
  return <dl className={cn("metric-strip", items.length === 3 ? "sm:grid-cols-3" : "lg:grid-cols-4")}>
    {items.map(({ label, value, detail }) => <div className="metric" key={label}>
      <dt>{label}</dt><dd>{value.toLocaleString("en")}</dd>
      {detail && <dd className="metric-detail">{detail}</dd>}
    </div>)}
  </dl>;
}
