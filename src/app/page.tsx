import Link from "next/link";
import { ArrowRight, CalendarDays, Check, Mail, Rows3, UsersRound } from "lucide-react";
import { Brand, buttonVariants } from "@/components/ui";

const features = [
  { Icon: Mail, title: "Invitations that feel personal", text: "Share a secure invitation link with each guest. They can respond and update their RSVP from their phone." },
  { Icon: UsersRound, title: "A guest list you can trust", text: "Import your guest list, follow up on pending replies and give your team one place to see who’s coming." },
  { Icon: Rows3, title: "Dinner seating without guesswork", text: "Open tables for self-selection or assign seats yourself. Availability updates as responses come in." },
];
const steps = [
  { title: "Create your event", text: "Add event details, set your RSVP deadline and make the invitation your own." },
  { title: "Send personal links", text: "Add guests individually or import a CSV, then share their invitations." },
  { title: "Plan for the people coming", text: "Track replies, arrange tables and export the final guest list." },
];
function SeatingIllustration() {
  return <div className="relative min-h-[365px] overflow-hidden rounded-[1.75rem] bg-[#384731] p-6 text-white sm:min-h-[450px] sm:p-9">
    <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(#bbc8a6_1px,transparent_1px)] [background-size:19px_19px]" />
    <div className="relative flex h-full flex-col justify-between">
      <div className="flex items-center gap-2.5 text-sm font-medium text-[#e4ebd6]"><CalendarDays size={18} /> Dinner seating</div>
      <div aria-hidden="true" className="relative mx-auto my-5 grid w-full max-w-sm grid-cols-2 gap-x-2 gap-y-4 sm:gap-x-9">
        {[false, true, false, false].map((selected, index) => <div className="relative mx-auto size-28 sm:size-36" key={index}>
          <div className={`absolute inset-[21%] rounded-full border ${selected ? "border-[#e2edbd] bg-[#c2d597] shadow-[0_0_0_8px_#c2d5972b]" : "border-[#85976e] bg-[#4a5b3f]"}`} />
          {selected && <Check className="absolute top-1/2 left-1/2 -translate-1/2 text-[#384731]" size={24} />}
          {Array.from({ length: 8 }, (_, seat) => {
            const angle = seat * Math.PI / 4;
            return <span className={`absolute size-3 -translate-1/2 rounded-full border border-[#a9b692] ${selected || (index === 2 && seat < 5) ? "bg-[#b9cb95]" : "bg-[#46593b]"}`} key={seat} style={{ left: `${50 + Math.cos(angle) * 43}%`, top: `${50 + Math.sin(angle) * 43}%` }} />;
          })}
        </div>)}
      </div>
      <div className="relative flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-[#e4ebd6]"><span className="flex items-center gap-2"><span className="size-2.5 rounded-full border border-[#a9b692]" /> Open seat</span><span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-[#b9cb95]" /> Reserved seat</span></div>
    </div>
  </div>;
}
export default function Home() {
  return <>
    <header className="border-b border-line bg-paper">
      <nav aria-label="Main" className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-3 px-5 sm:px-10">
        <Brand />
        <div className="hidden items-center gap-7 text-sm font-semibold text-muted md:flex"><a href="#features">Features</a><a href="#how">How it works</a></div>
        <div className="flex items-center gap-1 sm:gap-2"><Link className={buttonVariants({ variant: "ghost", className: "px-2 sm:px-4" })} href="/login">Sign in</Link>
          <Link className={buttonVariants({ className: "px-3 sm:px-4" })} href="/register">Get started <ArrowRight size={15} className="hidden sm:block" /></Link></div>
      </nav>
    </header>
    <main id="main">
      <section className="mx-auto grid max-w-7xl items-center gap-9 px-5 py-12 sm:px-10 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div><h1 className="max-w-xl font-display text-[3.5rem] leading-[0.98] tracking-[-0.05em] sm:text-[5.4rem] lg:text-[5.8rem]">Bring everyone <span className="text-[#567049]">to the table.</span></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted sm:text-lg">Send invitations, track RSVPs and arrange dinner seating from one workspace. Built for organisations that bring people together.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link href="/register" className={buttonVariants({ className: "min-h-12 px-5" })}>Create your workspace <ArrowRight size={17} /></Link>
            <a href="#how" className={buttonVariants({ variant: "outline", className: "min-h-12 px-5" })}>See how it works</a></div>
        </div>
        <SeatingIllustration />
      </section>
      <section id="features" className="border-y border-line bg-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-10 sm:py-16">
          <h2 className="mb-9 max-w-xl font-display text-4xl leading-tight tracking-tight sm:text-5xl">Organise the details. Enjoy the event.</h2>
          <div className="grid gap-8 sm:grid-cols-3">{features.map(({ Icon, title, text }) => <article key={title} className="border-t border-line pt-5">
            <div className="grid size-10 place-items-center rounded-lg bg-[#e9eee2] text-brand"><Icon size={19} /></div>
            <h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 max-w-xs text-sm leading-6 text-muted">{text}</p>
          </article>)}</div>
        </div>
      </section>
      <section id="how" className="mx-auto grid max-w-7xl gap-8 px-5 py-12 sm:px-10 sm:py-16 lg:grid-cols-[1fr_1.2fr]">
        <div><h2 className="font-display text-4xl tracking-tight sm:text-5xl">From first invite to final seat.</h2><Link href="/register" className={buttonVariants({ className: "mt-5" })}>Get started <ArrowRight size={16} /></Link></div>
        <ol className="divide-y divide-line">{steps.map(({ title, text }) => <li key={title} className="flex gap-4 py-4 first:pt-0">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e6ecdc] text-brand"><Check size={16} /></span>
          <div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm leading-6 text-muted">{text}</p></div>
        </li>)}</ol>
      </section>
    </main>
    <footer className="border-t border-line"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-10"><Brand /><span className="text-sm text-muted">Event invitations, RSVPs and dinner seating</span></div></footer>
  </>;
}
