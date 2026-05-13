-- RLS + grants for the dashboard (anon / authenticated). Run in Supabase SQL Editor.

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dashboard_select_payments_anon_auth" ON public.payments;
DROP POLICY IF EXISTS "dashboard_anon_select_payments" ON public.payments;
DROP POLICY IF EXISTS "select" ON public.payments;

CREATE POLICY "dashboard_select_payments_anon_auth"
  ON public.payments
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON TABLE public.payments TO anon;
GRANT SELECT ON TABLE public.payments TO authenticated;
GRANT SELECT ON TABLE public.payments TO service_role;

-- clients

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dashboard_select_clients_anon_auth" ON public.clients;
DROP POLICY IF EXISTS "dashboard_update_clients_anon_auth" ON public.clients;
DROP POLICY IF EXISTS "dashboard_anon_select_clients" ON public.clients;
DROP POLICY IF EXISTS "select" ON public.clients;

CREATE POLICY "dashboard_select_clients_anon_auth"
  ON public.clients
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "dashboard_update_clients_anon_auth"
  ON public.clients
  AS PERMISSIVE
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON TABLE public.clients TO anon;
GRANT SELECT ON TABLE public.clients TO authenticated;
GRANT UPDATE ON TABLE public.clients TO anon;
GRANT UPDATE ON TABLE public.clients TO authenticated;

-- leads

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dashboard_select_leads_anon_auth" ON public.leads;
DROP POLICY IF EXISTS "dashboard_update_leads_anon_auth" ON public.leads;

CREATE POLICY "dashboard_select_leads_anon_auth"
  ON public.leads
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "dashboard_update_leads_anon_auth"
  ON public.leads
  AS PERMISSIVE
  FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT SELECT ON TABLE public.leads TO anon;
GRANT SELECT ON TABLE public.leads TO authenticated;
GRANT UPDATE ON TABLE public.leads TO anon;
GRANT UPDATE ON TABLE public.leads TO authenticated;

-- agent_sessions

ALTER TABLE public.agent_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "dashboard_select_agent_sessions_anon_auth" ON public.agent_sessions;

CREATE POLICY "dashboard_select_agent_sessions_anon_auth"
  ON public.agent_sessions
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT SELECT ON TABLE public.agent_sessions TO anon;
GRANT SELECT ON TABLE public.agent_sessions TO authenticated;
