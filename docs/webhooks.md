# Inbound webhooks

Spendtrail receives data from each client's tools through webhooks. Every endpoint identifies the client from a per-client credential stored in `client_secrets`, never from the request body.

## CRM and calendar events

`POST /api/webhooks/events`

For CRM workflows, calendar tools, or an automation platform (n8n, Make, Zapier) sitting between them. Any tool that can send JSON with a static header works.

**Authentication:** `Authorization: Bearer <client token>`. Only the token's SHA-256 hash is stored (`client_secrets.events_token_hash`); the plain token is shown once when it is issued. An onboarding command that issues it is tracked in #10. Until then, generate one with `generateToken()` from `src/lib/tokens.ts` and store `hashToken(token)`.

**Idempotency:** `id` is the sender's ID for the lead or appointment. Re-sending an event updates the same row, so retries are safe.

**Attribution:** put the ad ID into the lead's `ad_id`. In Meta, add `utm_content={{ad.id}}` to the ad's URL parameters and map that field into the form's hidden field.

### Events

`lead.created`

```json
{
  "type": "lead.created",
  "id": "contact_8f2k1",
  "email": "jane@example.test",
  "name": "Jane Doe",
  "created_at": "2026-03-01T10:00:00Z",
  "ad_id": "120200000000000101",
  "utm_source": "facebook",
  "utm_campaign": "Implants | Lead form"
}
```

`name`, `ad_id`, `utm_source` and `utm_campaign` are optional. Missing, empty or whitespace-only values are stored as null, because automation tools often send an empty string for an unset merge field.

`call.booked`

```json
{
  "type": "call.booked",
  "id": "appt_51c9",
  "email": "jane@example.test",
  "booked_at": "2026-03-01T12:00:00Z",
  "starts_at": "2026-03-03T15:00:00+01:00"
}
```

A redelivered `call.booked` updates the times but keeps any outcome already recorded.

`call.status_changed`

```json
{ "type": "call.status_changed", "id": "appt_51c9", "status": "showed" }
```

`status` is one of `showed`, `no_show`, `cancelled`.

Timestamps are ISO 8601 with a time zone offset. Emails are matched case-insensitively.

### Responses

| Status | Meaning                                                                             |
| ------ | ----------------------------------------------------------------------------------- |
| 200    | Stored (or already stored).                                                         |
| 400    | Malformed JSON or invalid event. The body lists `issues` with `path` and `message`. |
| 401    | Missing or unknown token.                                                           |
| 404    | `call.status_changed` for a call that has not been booked yet. Retry later.         |
| 500    | Unexpected error, logged server-side. Retry.                                        |

### Example

```sh
curl -X POST http://localhost:3000/api/webhooks/events \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"type":"lead.created","id":"contact_1","email":"jane@example.test","created_at":"2026-03-01T10:00:00Z","ad_id":"120200000000000101"}'
```

## Stripe

`POST /api/webhooks/stripe/<client id>`

Added as a webhook endpoint in the client's own Stripe account (Developers → Webhooks), listening for `charge.succeeded` and `charge.refunded`. The endpoint's signing secret (`whsec_…`) is stored per client at onboarding.

- **Authentication:** the `Stripe-Signature` header is verified against that client's signing secret using the raw request body, with Stripe's default five-minute tolerance. The client ID in the path only selects which secret to check.
- **Idempotency and ordering:** each event upserts the charge by ID (`record_stripe_charge`). Events carry the charge as it was when the event was created, so a delayed `charge.succeeded` can show `amount_refunded: 0` after a refund. The stored refund therefore only increases (Stripe's `amount_refunded` is cumulative), and retries and out-of-order delivery converge on the same row.
- **Attribution:** the charge's billing email, falling back to the receipt email. Charges without either are kept and reported as unattributed.
- **Currency:** charges in a currency other than the client's are logged and skipped (see [ADR 0003](decisions/0003-money-in-minor-units-single-currency.md)).
- Other event types are acknowledged with 200 and ignored, so Stripe does not retry them.

| Status | Meaning                                               |
| ------ | ----------------------------------------------------- |
| 200    | Handled (stored or ignored).                          |
| 400    | Missing or invalid signature. Nothing is stored.      |
| 404    | Unknown client, or no signing secret configured.      |
| 500    | Unexpected error, logged server-side. Stripe retries. |

To try it locally with the Stripe CLI:

```sh
stripe listen --forward-to localhost:3000/api/webhooks/stripe/<client id>
# use the printed whsec_… as the client's signing secret, then:
stripe trigger charge.succeeded
```
