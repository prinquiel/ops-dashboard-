// Column names aligned with Supabase tables used by the dashboard.
export const dashboardSchema = {
  payments: {
    table: 'payments',
    amountColumn: 'amount',
    paidAtColumn: 'paid_at',
    createdAtColumn: 'created_at',
  },
  clients: {
    table: 'clients',
    idColumn: 'id',
    nameColumn: 'name',
    emailColumn: 'email',
    statusColumn: 'status',
    createdAtColumn: 'created_at',
    updatedAtColumn: 'updated_at',
    activeValue: 'active',
  },
  leads: {
    table: 'leads',
    idColumn: 'id',
    nameColumn: 'name',
    emailColumn: 'email',
    statusColumn: 'status',
    createdAtColumn: 'created_at',
    updatedAtColumn: 'updated_at',
    sourceColumn: 'source',
  },
  agentSessions: {
    table: 'agent_sessions',
    statusColumn: 'status',
    costColumn: 'cost',
    tokensColumn: 'tokens_used',
    startedAtColumn: 'started_at',
  },
  insightsWindowDays: 30,
}

export const leadStatusOrder = [
  'new',
  'contacted',
  'qualified',
  'converted',
  'lost',
]

export const clientStatusOrder = ['active', 'paused', 'cancelled']
