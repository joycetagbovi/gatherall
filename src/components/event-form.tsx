import { Field, TextArea } from "@/components/forms";
import type { events } from "@/db/schema";
import { localDate } from "@/lib/dates";

export function EventFields({ event, timezone }: { event?: typeof events.$inferSelect; timezone: string }) {
  return <div className="space-y-7">
    <fieldset className="min-w-0"><legend className="mb-4 w-full border-b border-line pb-2 font-semibold">Event details</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Event name" name="name" required maxLength={150} defaultValue={event?.name} />
        <Field label="Event slug" name="slug" required={!!event} pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} maxLength={70} defaultValue={event?.slug} hint={event ? "Changing this updates the event link." : "Leave blank to generate a unique link."} />
        <Field label="Event type" name="type" required defaultValue={event?.type ?? "Dinner"} />
        <Field label="Venue" name="venue" required defaultValue={event?.venue} />
        <Field label="Address or location" name="location" defaultValue={event?.location} />
        <TextArea label="Description" name="description" defaultValue={event?.description} />
      </div>
    </fieldset>
    <fieldset className="min-w-0"><legend className="mb-4 w-full border-b border-line pb-2 font-semibold">Schedule and attendance</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Timezone" name="timezone" required defaultValue={timezone} />
        <Field label="RSVP deadline" name="deadline" type="datetime-local" required defaultValue={event ? localDate(event.deadline, timezone) : undefined} />
        <Field label="Start date and time" name="startsAt" type="datetime-local" required defaultValue={event ? localDate(event.startsAt, timezone) : undefined} />
        <Field label="End date and time" name="endsAt" type="datetime-local" defaultValue={event?.endsAt ? localDate(event.endsAt, timezone) : undefined} />
        <Field label="Attendance limit" name="capacity" type="number" min={1} max={100000} defaultValue={event?.capacity ?? undefined} />
        <Field label="Enable dinner table selection" name="seating" type="checkbox" defaultChecked={event?.seating} />
        <div>
          <Field label="Allow RSVPs from the public event link" name="publicRsvp" type="checkbox" defaultChecked={event?.publicRsvp ?? true} />
          <p className="text-xs text-muted">Anyone with the link can respond after you publish.</p>
        </div>
      </div>
    </fieldset>
    <fieldset className="min-w-0"><legend className="mb-4 w-full border-b border-line pb-2 font-semibold">Guest invitation</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Event banner URL" name="banner" type="url" placeholder="https://" defaultValue={event?.banner ?? ""} />
        <Field label="Event brand colour" name="color" placeholder="Inherit workspace colour" pattern="#[A-Fa-f0-9]{6}" defaultValue={event?.color ?? ""} />
        <Field label="Dress code" name="dressCode" defaultValue={event?.dressCode} />
        <TextArea label="Guest instructions" name="instructions" defaultValue={event?.instructions} />
      </div>
    </fieldset>
  </div>;
}
