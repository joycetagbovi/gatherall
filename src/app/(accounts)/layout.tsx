import { Brand, Card } from "@/components/ui";
export default function AccountsLayout({ children }: { children: React.ReactNode }) {
  return <main id="main" className="mx-auto grid min-h-screen max-w-md content-center gap-6 px-5 py-12">
    <div><Brand /></div><Card>{children}</Card>
  </main>;
}
