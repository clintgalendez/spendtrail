# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.0.0] - 2026-12-19

First complete release: a multi-tenant dashboard that shows each client which of their ads made money.

### Added

- Client dashboard with ad spend, revenue, return on ad spend, sales, leads, cost per lead, calls booked and show rate, plus a per-ad "which ads made money" table with an unattributed row ([#22](https://github.com/clintgalendez/spendtrail/pull/22)).
- Date ranges (7, 30, 90 days) and a client switcher for users who belong to several clients ([#22](https://github.com/clintgalendez/spendtrail/pull/22)).
- Last-touch attribution of booked calls and payments to the ad behind the lead, computed in SQL at query time ([#18](https://github.com/clintgalendez/spendtrail/pull/18)).
- Webhook for CRM leads and calendar bookings, authenticated with a per-client bearer token stored only as a hash ([#19](https://github.com/clintgalendez/spendtrail/pull/19)).
- Stripe webhook for charges and refunds, verified with each client's own signing secret and safe under retries and out-of-order delivery ([#20](https://github.com/clintgalendez/spendtrail/pull/20)).
- Daily Meta Ads spend sync over a trailing seven-day window, run by a cron route ([#21](https://github.com/clintgalendez/spendtrail/pull/21)).
- One-command client onboarding with an emailed invite, server-verified invite links and a set-password page ([#23](https://github.com/clintgalendez/spendtrail/pull/23)).
- Email and password login with session refresh and protected routes ([#17](https://github.com/clintgalendez/spendtrail/pull/17)).
- Tenant isolation enforced by Postgres row-level security on every table ([#15](https://github.com/clintgalendez/spendtrail/pull/15)).
- Validated configuration, typed Supabase clients and structured JSON logging ([#16](https://github.com/clintgalendez/spendtrail/pull/16)).
- One-command local setup with synthetic seed data for two demo clients ([#14](https://github.com/clintgalendez/spendtrail/pull/14)).
- Unit, integration (against a real local Supabase stack) and Playwright end-to-end and accessibility tests, all run in CI ([#14](https://github.com/clintgalendez/spendtrail/pull/14), [#25](https://github.com/clintgalendez/spendtrail/pull/25)).
- Dependabot, issue and pull request templates, contributing guide and architecture decision records ([#24](https://github.com/clintgalendez/spendtrail/pull/24)).

[Unreleased]: https://github.com/clintgalendez/spendtrail/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/clintgalendez/spendtrail/releases/tag/v1.0.0
