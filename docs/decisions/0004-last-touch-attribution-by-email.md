# 0004. Last-touch attribution by email, computed at query time

- Status: accepted
- Date: 2026-12-19

## Context

The question clients ask is "which ads made money?". Spend is known per ad (Meta). Leads arrive from the CRM with the ad they came from, because the ad's URL carries the ad ID (for example `utm_content={{ad.id}}`) into the form's hidden fields. Calls arrive from the calendar tool and payments from Stripe, and neither knows about ads. The only key shared by a lead, a call and a payment is the person's email.

## Decision

- **Join key:** normalised email (trimmed, lower-cased, enforced by a database domain), within one client.
- **Model:** last touch. A call or payment is credited to the most recent lead with that email created at or before the call was booked or the payment was made. If the same person converts through two ads, the later ad gets the sale.
- **Unattributed is a first-class row.** Payments with no email, no earlier lead, or a lead without an ad are reported in an "unattributed" row instead of being dropped or guessed. That keeps the totals equal to what Stripe shows.
- **Computed at query time** in the `ad_report` SQL function, not stored on the payment. A lead that arrives after its payment's webhook, or a corrected email, is reflected immediately with no backfill job. The lateral lookups are served by an index on `(client_id, email, created_at desc)`.
- **Period reporting:** each metric is counted by its own date (spend by day, leads by creation, calls by booking, payments by payment date). This matches how clients read Ads Manager and Stripe for "last 30 days". It differs from cohort reporting ("revenue eventually produced by leads from this period"), which is a different question.
- **Dates are UTC.** "Last N days" excludes today, matching Ads Manager.

## Consequences

- Simple to explain to a client and to verify by hand, which matters more than sophistication for a first version.
- Last touch under-credits awareness ads that start journeys. Multi-touch models would need every lead-to-ad touch kept, which the schema already does (one lead row per form submission).
- People who pay with a different email than they gave on the form end up unattributed. A manual "link payment to lead" action or matching on phone number would reduce that.
- Ad account time zones are ignored; for accounts far from UTC, day boundaries shift by a few hours.
