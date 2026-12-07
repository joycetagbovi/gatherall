import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, CalendarDays, ChevronDown, CircleCheck, Clock3, MailOpen, MapPin } from "lucide-react";
import { Brand, buttonVariants } from "@/components/ui";
import styles from "./landing.module.css";

const steps = [
  ["Create your event", "Set the date, venue and RSVP deadline. Add your organisation’s branding to the invitation."],
  ["Invite your guests", "Add guests individually or import a CSV, then share a personal invitation link with each guest."],
  ["Set the table", "Track replies, arrange dinner tables and export the final guest list for your team."],
];

const questions = [
  ["Do guests need an account?", "No. Each guest can open their personal invitation link on a phone or computer to respond."],
  ["Can guests choose their dinner table?", "Yes. Enable table selection for an event and guests who confirm can choose a table with an available seat. Organisers can also assign tables."],
  ["Can I manage more than one organisation?", "Yes. Switch between your organisations from the workspace sidebar. Each organisation has its own events, guest lists and team permissions."],
  ["Can a guest change their RSVP?", "Guests can return to their personal invitation link to update their response before the RSVP deadline."],
];

function EventPreview() {
  return <figure className={styles.heroPhoto} aria-label="Sample event overview">
    <Image src="/images/garden-dinner.jpg" alt="A garden dinner set beneath olive trees" fill preload sizes="(max-width: 780px) 94vw, (max-width: 1280px) 51vw, 640px" />
    <figcaption className={styles.preview}>
      <div className={styles.previewTop}><span><CalendarDays size={15} /> Event overview</span><span className={styles.published}><i />Published</span></div>
      <h2>Summer garden dinner</h2>
      <p className={styles.venue}><MapPin size={13} /> The Olive Courtyard</p>
      <div className={styles.stats}><div><b>48</b><span>Invited</span></div><div><b>36</b><span>Confirmed</span></div><div><b>12</b><span>Pending</span></div></div>
      <div className={styles.previewBar} aria-hidden="true"><i /></div>
    </figcaption>
  </figure>;
}

function FeatureArt({ kind }: { kind: "invite" | "guests" | "tables" }) {
  if (kind === "invite") return <div className={`${styles.art} ${styles.inviteArt}`} aria-hidden="true">
    <div className={styles.envelope}><div className={styles.paper}><MailOpen size={16} /><span>You’re invited</span><i /></div><div className={styles.pocket} /></div>
  </div>;
  if (kind === "guests") return <div className={`${styles.art} ${styles.guestArt}`} aria-hidden="true">
    <div className={styles.guestSlip}>{[["EL", "Ellis Lane", "Confirmed"], ["AO", "Ari Owen", "Pending"]].map(([initials,name,status]) => <div key={name}><i>{initials}</i><b>{name}</b><span>{status === "Confirmed" ? <CircleCheck size={11} /> : <Clock3 size={11} />}{status}</span></div>)}</div>
  </div>;
  return <div className={`${styles.art} ${styles.tableArt}`} aria-hidden="true">
    {[1,2].map(table => <div className={styles.roundTable} key={table}><b>T{table}</b>{Array.from({length:8}, (_,i) => <i key={i} className={i + table < 7 ? styles.occupied : ""} style={{transform:`rotate(${i*45}deg) translateY(-39px)`}} />)}</div>)}
  </div>;
}

export default function Home() {
  return <div className={styles.landing}>
    <header className={styles.header}><nav aria-label="Main" className={styles.nav}>
      <Brand /><div className={styles.navLinks}><a href="#features">Features</a><a href="#how">How it works</a><a href="#faq">FAQ</a></div>
      <div className={styles.actions}><Link className={buttonVariants({variant:"ghost"})} href="/login">Sign in</Link><Link className={buttonVariants()} href="/register">Get started <ArrowRight size={15}/></Link></div>
    </nav></header>
    <main id="main">
      <section className={styles.hero}><div className={styles.intro}>
        <h1>Bring everyone<br/>to the table.</h1>
        <p>Manage invitations, track RSVPs and arrange dinner seating in one shared workspace.</p>
        <div className={styles.heroActions}><Link href="/register" className={buttonVariants()}>Create your workspace <ArrowRight size={16}/></Link>
          <a href="#how" className={buttonVariants({variant:"outline"})}>How it works <ArrowDown size={15}/></a></div>
      </div><EventPreview /></section>
      <section className={styles.features} id="features"><div className={styles.inner}>
        <h2 className={styles.sectionTitle}>From first invite to final seat.</h2>
        <div className={styles.featureGrid}>{([
          ["invite","Personal invitations","Give every guest a personal RSVP link they can open on their phone."],
          ["guests","A shared guest list","See who’s coming, who’s declined and who still needs to reply."],
          ["tables","Dinner table planning","Assign guests to tables or let them choose an available seat."],
        ] as const).map(([kind,title,copy]) => <article key={kind}><FeatureArt kind={kind}/><h3>{title}</h3><p>{copy}</p></article>)}</div>
      </div></section>
      <section className={styles.lower} id="how"><div><h2 className={styles.sectionTitle}>How Gathero works</h2><Link className={styles.textLink} href="/register">Create your workspace <ArrowRight size={16}/></Link></div>
        <ol>{steps.map(([title,copy],i) => <li key={title}><span>{i+1}</span><div><h3>{title}</h3><p>{copy}</p></div></li>)}</ol>
      </section>
      <section className={styles.faq} id="faq"><div className={styles.lower}><h2 className={styles.sectionTitle}>Common questions</h2><div>{questions.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={16}/></summary><p>{a}</p></details>)}</div></div></section>
    </main>
    <footer className={styles.footer}><Brand/><div><a href="#features">Features</a><a href="#faq">FAQ</a><Link href="/login">Sign in</Link></div></footer>
  </div>;
}
