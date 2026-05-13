# Operations dashboard

This repo is a small internal dashboard that sits on top of Supabase. It pulls together money coming in, who counts as an active customer, inbound leads, and (when you wire it up) automated agent usage—so you’re not jumping between Stripe, form tools, and database screens to answer basic questions.

## What it’s for

The goal is honest visibility: total revenue from recorded payments, client counts by lifecycle, lead funnel shape, and simple health signals for whether each data source is actually feeding the database. You can move leads and clients through status steps from the UI after confirming the change, which keeps CRM-ish hygiene inside the same place you review numbers.

It isn’t meant to replace a full billing or CRM product. It’s a lightweight command center for a team that already routes Stripe checkouts and form submissions into Postgres via automation.

## How data moves through the system

Supabase holds the tables the app reads (`payments`, `clients`, `leads`, optional `agent_sessions`). An n8n workflow listens to Stripe webhooks and your Tally form: successful checkouts create or update client rows and payment rows; form fills land as leads with a default status. The React app uses the Supabase anon key with row-level policies so it can read those tables and issue narrow updates (status changes on leads and clients).


## Why bother in real life

If you’re charging customers and capturing leads through forms, you already have the raw events—they’re just scattered. Wiring them into one database and glancing at one screen means you can spot “we’re getting leads but no payments,” “payments exist but clients didn’t upsert,” or “everything’s green but volumes are zero” without digging through logs. For a founder or ops person, that’s often enough to decide what to fix next (webhook, RLS, or the automation itself) instead of guessing.

The optional agent usage slice is there for the same reason: when you start logging AI runs into `agent_sessions`, cost and token totals show up next to revenue instead of living in a separate spreadsheet.

## Repo layout (short)

- `src/` — Vite + React dashboard  
- `workflows/` — n8n workflow export (Stripe + Tally → Supabase)  
- `supabase/` — RLS script for dashboard access  
- `database.sql` — table sketch for reference only  

## Run it locally

1. Install dependencies: `npm install`
2. Create a `.env` in the project root with your Supabase project URL and anon key (the names the app reads are `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`).
3. In Supabase, apply `supabase/rls-select-dashboard.sql` so the anon role can read (and update leads/clients if you use those controls).
4. Start the dev server: `npm run dev` and open the URL Vite prints (usually `http://localhost:5173`).

Production build: `npm run build`, then preview the static output with `npm run preview`.
