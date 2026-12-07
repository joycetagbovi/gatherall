import { Brand } from "@/components/ui";

export default function AccountsLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-paper">
    <header className="border-b border-line px-5 py-4 sm:px-10"><Brand /></header>
    <main id="main" className="mx-auto max-w-[460px] px-4 py-12 sm:py-20">
      <section className="rounded-2xl border border-line bg-surface p-6 sm:p-9">{children}</section>
    </main>
  </div>;
}
