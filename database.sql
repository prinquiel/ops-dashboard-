-- Reference schema only — do not run as a migration.

CREATE TABLE public.agent_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  agent_name text NOT NULL,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  ended_at timestamp with time zone,
  status text NOT NULL CHECK (status = ANY (ARRAY['running'::text, 'completed'::text, 'failed'::text])),
  tokens_used integer NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0.0000,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT agent_sessions_pkey PRIMARY KEY (id)
);
CREATE TABLE public.clients (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  email text NOT NULL,
  name text,
  stripe_customer_id text UNIQUE,
  stripe_session_id text,
  subscription_id text,
  amount numeric,
  currency text DEFAULT 'USD'::text,
  mode text CHECK (mode = ANY (ARRAY['payment'::text, 'subscription'::text])),
  status text DEFAULT 'active'::text CHECK (status = ANY (ARRAY['active'::text, 'cancelled'::text, 'paused'::text])),
  cancelled_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT clients_pkey PRIMARY KEY (id)
);
CREATE TABLE public.leads (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text,
  email text NOT NULL,
  company text,
  problem text,
  budget text,
  status text DEFAULT 'new'::text CHECK (status = ANY (ARRAY['new'::text, 'contacted'::text, 'qualified'::text, 'converted'::text, 'lost'::text])),
  source text DEFAULT 'tally_form'::text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT leads_pkey PRIMARY KEY (id)
);
CREATE TABLE public.payments (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  stripe_customer_id text NOT NULL,
  email text,
  invoice_id text NOT NULL UNIQUE,
  subscription_id text,
  amount numeric NOT NULL,
  currency text DEFAULT 'USD'::text,
  paid_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT payments_pkey PRIMARY KEY (id)
);
CREATE TABLE public.pipeline (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text,
  company text,
  stage text DEFAULT 'lead'::text CHECK (stage = ANY (ARRAY['lead'::text, 'contacted'::text, 'proposal'::text, 'negotiation'::text, 'closed_won'::text, 'closed_lost'::text])),
  value numeric,
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT pipeline_pkey PRIMARY KEY (id)
);