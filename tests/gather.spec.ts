import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { expect, test, type Page } from "@playwright/test";

async function mailLink(email: string, subject: string) {
  let result = "";
  await expect.poll(async () => {
    try {
      const paths = await readdir(".email-outbox");
      for (const path of paths) {
        const message = JSON.parse(await readFile(`.email-outbox/${path}`, "utf8"));
        if (message.to === email && message.subject.includes(subject)) result = message.text.match(/https?:\/\/[^\s]+/)?.[0] ?? "";
      }
    } catch { return ""; }
    return result;
  }).not.toBe("");
  return result;
}
const password = "Gather1!";
async function register(page: Page, email: string, name: string, next = "/dashboard") {
  await page.goto(`/register?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("verify your email address");
  await page.goto(await mailLink(email, "Verify"));
}
async function organization(page: Page, name: string, slug: string) {
  await page.getByLabel("Organisation name").fill(name);
  await page.getByLabel("Workspace slug").fill(slug);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(`/dashboard/${slug}/events/new`);
}

test("an organiser publishes an event, imports guests, accepts an RSVP and verifies tenant boundaries", async ({ page, browser }) => {
  const run = randomUUID().slice(0, 8);
  const ownerEmail = `owner-${run}@example.org`;
  const managerEmail = `manager-${run}@example.org`;
  const org = `oak-${run}`;
  const foreign = `maple-${run}`;
  await register(page, ownerEmail, "Event Owner");
  await expect(page).toHaveURL("/onboarding");
  await organization(page, "Oak Foundation", org);
  await page.getByLabel("Event name").fill("Annual Dinner");
  const future = (days: number) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 16);
  await page.getByLabel("Start date and time").fill(future(10));
  await page.getByLabel("RSVP deadline").fill(future(5));
  await page.getByLabel("Venue").fill("Garden Hall");
  await page.getByLabel("Enable dinner table selection").check();
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByRole("heading", { name: "Annual Dinner" })).toBeVisible();
  const publicUrl = await page.getByRole("textbox", { name: "Event URL" }).inputValue();
  const publicPath = new URL(publicUrl).pathname;
  expect(publicPath).toMatch(/\/annual-dinner-[a-f0-9]{20}$/);
  expect((await page.request.get(publicUrl)).status()).toBe(404);
  await page.getByRole("button", { name: "Publish event" }).click();
  await expect(page.getByRole("link", { name: "Public event link" })).toBeVisible();
  const eventPath = new URL(page.url()).pathname;

  await page.getByRole("link", { name: "Dinner tables", exact: true }).click();
  await page.getByLabel("Table name").fill("Orchid");
  await page.getByLabel("Seat capacity").fill("1");
  await page.getByRole("button", { name: "Create tables" }).click();
  await expect(page.getByRole("heading", { name: "Orchid" })).toBeVisible();
  await page.getByRole("link", { name: "Guests", exact: true }).click();
  await page.getByLabel("Guest CSV").setInputFiles({
    name: "guests.csv", mimeType: "text/csv", buffer: Buffer.from("name,email,category\nSana Guest,sana@example.org,Member\n"),
  });
  await page.getByRole("button", { name: "Import CSV" }).click();
  await expect(page.getByText("Sana Guest", { exact: true })).toBeVisible();
  await page.getByText("Guest actions", { exact: true }).click();
  await page.getByRole("button", { name: "Generate invitation link" }).click();
  const link = await page.getByRole("textbox", { name: "Invitation link" }).inputValue();
  expect(link).toContain("#invite=");
  const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const guest = await guestContext.newPage();
  await guest.goto(link);
  await expect(guest.getByText("Will you attend, Sana Guest?")).toBeVisible();
  await expect(guest).toHaveURL(publicUrl);
  await guest.getByRole("radio", { name: "I’ll attend" }).check();
  await guest.getByRole("radio", { name: /Orchid/ }).check();
  await guest.getByRole("button", { name: "Submit RSVP" }).click();
  await expect(guest.getByText("Dinner table: Orchid")).toBeVisible();

  const eventNav = page.getByRole("navigation", { name: "Event", exact: true });
  await eventNav.getByRole("link", { name: "RSVP responses" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Sana Guest" })).toContainText("confirmed");
  await eventNav.getByRole("link", { name: "Dinner tables" }).click();
  await page.getByRole("navigation", { name: "Seating view" }).getByRole("link", { name: "List" }).click();
  await expect(page.getByText("1 of 1 reserved")).toBeVisible();
  await eventNav.getByRole("link", { name: "Reports", exact: true }).click();
  const [download] = await Promise.all([
    page.waitForEvent("download"), page.getByRole("link", { name: "Confirmed attendance" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(publicPath.split("/").at(-1) + "-confirmed.csv");
  expect(await readFile((await download.path())!, "utf8")).toContain("Sana Guest");
  await guest.getByRole("button", { name: "Cancel my RSVP" }).click();
  await expect(guest.getByText("Cancelled", { exact: true })).toBeVisible();
  await guest.getByText("Update your response", { exact: true }).click();
  await guest.getByRole("radio", { name: "I can’t attend" }).check();
  await expect(guest.getByText("Select a dinner table")).toHaveCount(0);
  await guest.getByRole("button", { name: "Submit RSVP" }).click();
  await expect(guest.getByText("Declined", { exact: true })).toBeVisible();
  await guestContext.close();

  const publicContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const publicGuest = await publicContext.newPage();
  await publicGuest.goto(publicUrl);
  await publicGuest.getByLabel("Full name").fill("Public Guest");
  await publicGuest.getByRole("radio", { name: "I’ll attend" }).check();
  await publicGuest.getByRole("radio", { name: /Orchid/ }).check();
  const phone = publicGuest.getByLabel("Phone number");
  await publicGuest.getByRole("button", { name: "Submit RSVP" }).click();
  await expect(phone).toBeFocused();
  await phone.fill("invalid");
  await publicGuest.getByRole("button", { name: "Submit RSVP" }).click();
  await expect(publicGuest.getByRole("main").getByRole("alert")).toHaveText("Enter a valid phone number.");
  await phone.fill("+1 (202) 555-0100");
  await publicGuest.getByRole("button", { name: "Submit RSVP" }).click();
  await expect(publicGuest.getByText("Dinner table: Orchid")).toBeVisible();
  await publicGuest.reload();
  await expect(publicGuest.getByText("RSVP for Public Guest")).toBeVisible();
  await publicContext.close();

  await page.goto(eventPath + "/responses");
  await expect(page.getByRole("row").filter({ hasText: "Public Guest" })).toContainText("confirmed");

  await page.getByRole("link", { name: "Team members", exact: true }).click();
  await page.getByLabel("Email address").fill(managerEmail);
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Invitation sent.", { exact: true })).toBeVisible();
  const managerContext = await browser.newContext();
  const manager = await managerContext.newPage();
  const invite = new URL(await mailLink(managerEmail, "Join Oak Foundation"));
  await register(manager, managerEmail, "Event Manager", invite.pathname + invite.search);
  await manager.getByRole("button", { name: "Accept invitation" }).click();
  await expect(manager).toHaveURL(`/dashboard/${org}`);
  await manager.goto(eventPath + "/guests");
  await expect(manager.getByRole("heading", { name: "Page unavailable" })).toBeVisible();

  await page.goto(eventPath + "/settings");
  await page.getByRole("checkbox", { name: "Guests", exact: true }).check();
  await page.getByRole("button", { name: "Save permissions" }).click();
  await expect(page.getByText("Event permissions saved.")).toBeVisible();
  await manager.goto(eventPath + "/guests");
  await expect(manager.getByText("Sana Guest", { exact: true })).toBeVisible();
  await manager.goto(eventPath + "/tables");
  await expect(manager.getByRole("heading", { name: "Page unavailable" })).toBeVisible();

  await page.goto("/onboarding");
  await organization(page, "Maple Association", foreign);
  await page.getByLabel("Switch organisation").selectOption(org);
  await expect(page).toHaveURL(`/dashboard/${org}`);
  await page.getByLabel("Switch organisation").selectOption(foreign);
  await expect(page).toHaveURL(`/dashboard/${foreign}`);
  await manager.goto(`/dashboard/${foreign}`);
  await expect(manager.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
  const foreignEventPath = eventPath.replace(`/${org}/`, `/${foreign}/`);
  for (const suffix of ["", "/guests", "/tables", "/reports", "/settings"]) {
    await page.goto(foreignEventPath + suffix);
    await expect(page.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
  }
  await managerContext.close();
});

test("a verified account can reset its password and sign in", async ({ page }) => {
  const email = `reset-${randomUUID()}@example.org`;
  await register(page, email, "Password Reset");
  await expect(page).toHaveURL("/onboarding");
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("reset link is on its way");
  await page.goto(await mailLink(email, "Reset your Gathero password"));
  const newPassword = "Gather2!";
  const passwordInput = page.getByLabel("Password", { exact: true });
  await passwordInput.fill(newPassword);
  await expect(passwordInput).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(passwordInput).toHaveAttribute("type", "text");
  await expect(passwordInput).toHaveValue(newPassword);
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(passwordInput).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("status")).toContainText("Your password has been updated");
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/onboarding");
});

test("a platform operator can suspend a workspace and cannot open its private event", async ({ page, browser }) => {
  const id = randomUUID();
  const slug = `suspension-${id.slice(0, 8)}`;
  const email = `operator-${id}@example.org`;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await register(page, email, "Test Platform Operator");
    await expect(page).toHaveURL("/onboarding");
    await pool.query('insert into platform_admins (user_id) select id from "user" where email = $1', [email]);
    await pool.query('insert into organization (id, name, slug, created_at) values ($1, $2, $3, now())', [id, "Suspension Workspace", slug]);
    const result = await pool.query<{ id: string }>(
      "insert into events (organization_id, name, slug, starts_at, timezone, venue, deadline, status, published_at) values ($1, 'Suspension Dinner', 'dinner', now() + interval '3 days', 'UTC', 'Main Hall', now() + interval '2 days', 'published', now()) returning id",
      [id],
    );
    const guestPage = await browser.newPage();
    await guestPage.goto(`/rsvp/${slug}/dinner`);
    await expect(guestPage.getByRole("heading", { name: "Suspension Dinner" })).toBeVisible();
    await page.goto(`/dashboard/${slug}/events/${result.rows[0].id}/guests`);
    await expect(page.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
    await page.goto(`/admin/organizations?search=${slug}`);
    const row = page.getByRole("row").filter({ hasText: "Suspension Workspace" });
    await row.getByRole("button", { name: "Suspend", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Suspend", exact: true }).click();
    await expect(row.getByRole("button", { name: "Activate", exact: true })).toBeVisible();
    await guestPage.reload();
    await expect(guestPage.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
    await row.getByRole("button", { name: "Activate", exact: true }).click();
    await expect(row.getByRole("button", { name: "Suspend", exact: true })).toBeVisible();
    await guestPage.reload();
    await expect(guestPage.getByRole("heading", { name: "Suspension Dinner" })).toBeVisible();
    await guestPage.close();
  } finally {
    await pool.query("delete from organization where id = $1", [id]);
    await pool.query('delete from "user" where email = $1', [email]);
    await pool.end();
  }
});
