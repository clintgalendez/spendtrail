# Onboarding a client

Every client is set up by the same command, so each one gets the same records, credentials and webhook endpoints.

```sh
npm run onboard -- --name "Acme Dental" --email owner@acme.test --currency USD --meta-ad-account act_1234567890
```

| Flag                | Required | Meaning                                                                                   |
| ------------------- | -------- | ----------------------------------------------------------------------------------------- |
| `--name`            | yes      | Client name shown on the dashboard. Must be unique.                                       |
| `--email`           | yes      | The client's login. Invited by email, or added to this client if the user already exists. |
| `--currency`        | no (USD) | ISO 4217 reporting currency. Must match the Stripe account and the Meta ad account.       |
| `--meta-ad-account` | no       | `act_…` ID of the client's Meta ad account, for the daily spend sync.                     |

Credentials are read from the environment so they stay out of shell history and the process list:

| Variable                | Meaning                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------ |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_…`) of the webhook endpoint created in the client's Stripe account. |
| `META_ACCESS_TOKEN`     | System user token from the client's Business Manager with read access to the ad account.   |

For example, `read -rs META_ACCESS_TOKEN && export META_ACCESS_TOKEN` before running the command.

`APP_URL` must be the deployed app's URL when `NEXT_PUBLIC_SUPABASE_URL` points at a hosted project; the command refuses to print `localhost` webhook URLs for a real client.

## What it does

1. Validates the input.
2. Refuses a name that is already taken, before inviting anyone.
3. Invites the login by email, or reuses the existing user (agency staff can belong to several clients).
4. Creates the client, the membership and the credentials in one database transaction (`onboard_client`). If that fails, a login invited in step 3 is deleted again, so a failed run leaves nothing behind.
5. Prints the CRM/calendar webhook URL and bearer token (shown once; only its hash is stored) and the Stripe webhook URL.

## The invite

The invite email links to `/auth/confirm`, which verifies the one-time token on the server and sets the session cookie, then sends the user to `/account/password` to choose a password. Used or expired links go to the sign-in page with an explanation.

Locally, emails land in Mailpit at http://127.0.0.1:54324. The template is `supabase/templates/invite.html`; on a hosted Supabase project, copy it into **Authentication → Emails → Invite user** and set the project's Site URL to the app's URL.
