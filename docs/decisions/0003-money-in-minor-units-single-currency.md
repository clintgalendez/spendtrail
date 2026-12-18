# 0003. Money in integer minor units, one currency per client

- Status: accepted
- Date: 2026-12-19

## Context

Spend arrives from Meta as decimal strings ("123.45"), revenue from Stripe as integer minor units. ROAS divides one by the other, so rounding errors and mixed currencies would make the headline number wrong.

## Decision

- All money is stored as `bigint` minor units (cents), and decimal strings from Meta are converted by string parsing, not floating-point multiplication.
- Each client has one reporting currency (`clients.currency`). Stripe charges in any other currency are logged and not stored, rather than summed into the wrong total.
- Refunds are stored as `refunded_cents` on the payment (Stripe's cumulative `amount_refunded`), and revenue is reported net of refunds.

## Consequences

- No currency conversion. A client billing in several currencies would need FX rates and a conversion date policy, which is out of scope for v1.
- The Meta ad account's currency is assumed to match the client's currency; onboarding documents this.
