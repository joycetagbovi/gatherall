# Gathero

Gathero is a multi-tenant event invitation, RSVP and dinner seating application. Organisations manage their own events and staff while guests respond through public event links or personal invitations. See [the architecture and implementation plan](ARCHITECTURE.md) for the data model, permissions and workflows.

## Local setup

Use Node.js 22 or later, pnpm 12 and a PostgreSQL database. Use the pnpm version pinned in `package.json`. If you use Corepack, make sure it supports pnpm 12. A Neon development branch or a dedicated local PostgreSQL database both work.

```sh
pnpm install --frozen-lockfile
openssl rand -base64 48
```

Use [`.env.schema`](.env.schema) as the configuration reference. In a gitignored `.env.local`, set `BETTER_AUTH_SECRET` to the generated value and `DATABASE_URL` to your development PostgreSQL connection string. `BETTER_AUTH_URL` defaults to `http://localhost:3000` in development. The local outbox is enabled by default for development and writes verification, password reset and workspace invitation emails to `.email-outbox/`. To send real email locally, set `LOCAL_EMAIL_OUTBOX=0`, `RESEND_API_KEY` and a verified `MAIL_FROM` sender.

```sh
pnpm env:check
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Verify your email, create a workspace and create a draft event. Workspace invitees use the link in their invitation email. Guest invitations can be copied from the guest list.

### Secrets and Codex

Next.js loads Varlock automatically. The migration and seed scripts use `varlock run`. Use `pnpm env:check` for a redacted validation report and to regenerate the TypeScript declarations in `env.d.ts`. Use `pnpm exec varlock scan --staged` to check staged files for secret values.

For device-local encryption, run `pnpm exec varlock encrypt --file .env.local` from your terminal. Keep that file gitignored. Varlock decrypts supported values when the app or database scripts start. [Varlock local encryption](https://varlock.dev/guides/local-encryption/)

The repository includes the Varlock skill for Codex. Codex can use its existing sign-in. If you use API-key-based Codex automation, manage its credentials separately from Gathero's application secrets. [Varlock Codex guide](https://varlock.dev/guides/ai-tools/codex/)

To seed two development organisations, set `ALLOW_DEVELOPMENT_SEED=1` and a `SEED_PASSWORD` of at least 12 characters in `.env.local`, then run `pnpm db:seed`. Sign in as one of the following accounts with that password.

| Account | Access |
| --- | --- |
| `owner@gather.example` | Owner of both development workspaces |
| `manager@gather.example` | Event manager with guest, seating and report access |
| `platform@gather.example` | Platform administrator at `/admin` |

The seeder preserves existing data and seeded credentials. Remove the seed flag from any environment connected to live data.

## Verification

```sh
pnpm typecheck
pnpm test
pnpm build
```

Set `DATABASE_URL` to a migrated, disposable PostgreSQL database to include the Vitest integration tests. Run browser tests against a migrated, disposable database. Browser tests create new accounts and workspaces and write email to the local outbox.

```sh
pnpm exec playwright install chromium
DATABASE_URL='postgresql://…' pnpm test:e2e
```

Set `PLAYWRIGHT_CHANNEL=chrome` to use a system Chrome install. Leave `E2E_BASE_URL` empty to launch a test server on port 3100, or point it at an existing test server configured to use the same local email outbox.

## Neon and Vercel deployment

1. Create a Neon database and choose a Vercel region near the database. Use a pooled connection string with TLS verification for the app. An unpooled Neon connection is also supported for migrations.
2. Create a Vercel project from the repository using the Next.js preset and Node.js 22 or later. Set `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY` and `MAIL_FROM` in the target environment. Use an HTTPS origin and a verified sender. Keep production email and database credentials separate from previews.
   Generate a deployment encryption key with `pnpm exec varlock generate-key` and configure `_VARLOCK_ENV_KEY` in each Vercel environment you deploy. The key must be available at build and runtime. Varlock validates and encrypts the resolved environment during the Vercel build. Redeploy after changing secrets. [Varlock encrypted deployments](https://varlock.dev/guides/encrypted-deployments/)

   Vercel project variables supply the secrets directly. An OIDC plugin is only needed if a separate supported secret provider supplies them. [Varlock Vercel OIDC guide](https://varlock.dev/guides/oidc/#vercel)
3. Run `pnpm db:migrate` as a release step using the target database credentials. Deploy the matching application revision after the migration succeeds. Each Vercel function instance uses a small pool and PostgreSQL transactions for reservations.
4. Register and verify the first platform operator. Grant the platform role through a privileged database connection.

   ```sql
   INSERT INTO platform_admins (user_id)
   SELECT id FROM "user"
   WHERE email = 'operator@example.org' AND email_verified AND suspended_at IS NULL
   ON CONFLICT (user_id) DO NOTHING;
   ```

5. Confirm registration email and team invitation delivery. Check Neon connection, compute and storage metrics and Vercel function errors after the first events go live.

## Operational behavior

- New events display their shareable URL as soon as the draft is created. Guests can use it after the event is published. Enable or disable **Allow RSVPs from the public event link** in event settings. Events created before this feature start with the option disabled.
- Guests who RSVP from a public event link enter their name and phone number and can return in the same browser to update their response. A confirmed RSVP reserves one place at the chosen table when dinner table selection is enabled.
- Generated personal invitation links pass the token in a browser URL fragment. The app exchanges it for an event-scoped HttpOnly cookie. The compatibility path containing a token also redirects without the token. Configure any external log drains to redact this compatibility route.
- Links expire seven days after the scheduled event ends, or seven days after it starts when an end time is absent. Reissuing or revoking a link invalidates the previous token. Workspace or event slug changes require sharing updated URLs.
- Public updates stop at the RSVP deadline. Organisers can record staff-assisted updates after it, subject to attendance and table capacity, until an event is cancelled or archived. Restricted tables are available through staff assignment.
- Event schedules and deadlines are interpreted in the configured IANA timezone. The editor asks for a different time when a local time repeats or is skipped during a daylight-saving transition.
- Workspace logos and event banners use HTTPS URLs. Use an image host with appropriately sized assets and a stable HTTPS address.
- Organisation suspension blocks workspace and public guest access. Platform administration has its own grant and only shows aggregate RSVP usage.
