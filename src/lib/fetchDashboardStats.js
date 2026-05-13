import { getSupabase } from './supabase'
import { dashboardSchema, leadStatusOrder } from './dashboardSchema'

function paymentEffectiveDate(row, pay) {
  const paid = row[pay.paidAtColumn]
  const created = row[pay.createdAtColumn]
  const raw = paid ?? created
  if (!raw) return null
  const t = new Date(raw).getTime()
  return Number.isFinite(t) ? t : null
}

export async function fetchDashboardStats() {
  const supabase = getSupabase()
  const errors = []
  const windowDays = dashboardSchema.insightsWindowDays

  const emptyInsights = {
    windowDays,
    clientLifecycle: null,
    paymentsLastWindow: null,
    agentsLastWindow: null,
    leadsSummary: null,
    leadRows: null,
    clientRows: null,
  }

  if (!supabase) {
    return {
      configured: false,
      revenue: null,
      activeClients: null,
      insights: emptyInsights,
      errors: [],
      showCoreDataHint: false,
      showPaymentsOnlyHint: false,
      paymentRowCount: null,
      clientRowCount: null,
      diagnostics: null,
    }
  }

  const { payments: pay, clients: cli, leads: ld, agentSessions: agent } =
    dashboardSchema

  const cutoff = new Date()
  cutoff.setUTCDate(cutoff.getUTCDate() - windowDays)
  const cutoffIso = cutoff.toISOString()
  const cutoffMs = cutoff.getTime()

  const leadsSelect = [
    ld.idColumn,
    ld.nameColumn,
    ld.emailColumn,
    ld.statusColumn,
    ld.createdAtColumn,
    ld.sourceColumn,
  ].join(', ')

  const [paymentsResult, clientsResult, leadsResult, agentsResult] =
    await Promise.all([
      supabase.from(pay.table).select('*'),
      supabase.from(cli.table).select('*'),
      supabase.from(ld.table).select(leadsSelect),
      supabase
        .from(agent.table)
        .select(
          `${agent.statusColumn}, ${agent.costColumn}, ${agent.tokensColumn}, ${agent.startedAtColumn}`,
        )
        .gte(agent.startedAtColumn, cutoffIso),
    ])

  let revenue = null
  let paymentsLastWindow = null
  const paymentRows = paymentsResult.error
    ? null
    : (paymentsResult.data?.length ?? 0)

  if (paymentsResult.error) {
    errors.push(`payments: ${paymentsResult.error.message}`)
  } else {
    const amountCol = pay.amountColumn
    const rows = paymentsResult.data ?? []
    revenue = rows.reduce((sum, row) => {
      const v = row[amountCol]
      const n = typeof v === 'number' ? v : Number.parseFloat(v)
      return sum + (Number.isFinite(n) ? n : 0)
    }, 0)

    let sumWin = 0
    let countWin = 0
    for (const row of rows) {
      const ms = paymentEffectiveDate(row, pay)
      if (ms !== null && ms >= cutoffMs) {
        const v = row[amountCol]
        const n = typeof v === 'number' ? v : Number.parseFloat(v)
        sumWin += Number.isFinite(n) ? n : 0
        countWin += 1
      }
    }
    paymentsLastWindow = { sum: sumWin, count: countWin }
  }

  let activeClients = null
  let clientLifecycle = null
  let insightClientRows = null
  const statusCol = cli.statusColumn
  const clientsReturnedCount = clientsResult.error
    ? null
    : (clientsResult.data?.length ?? 0)

  if (clientsResult.error) {
    errors.push(`clients: ${clientsResult.error.message}`)
  } else {
    const rows = clientsResult.data ?? []
    activeClients = rows.filter(
      (r) =>
        String(r[statusCol] ?? '')
          .trim()
          .toLowerCase() === cli.activeValue.toLowerCase(),
    ).length

    const lifecycle = {
      active: 0,
      paused: 0,
      cancelled: 0,
      other: 0,
    }
    for (const row of rows) {
      const s = String(row[statusCol] ?? '')
        .trim()
        .toLowerCase()
      if (s === 'active') lifecycle.active += 1
      else if (s === 'paused') lifecycle.paused += 1
      else if (s === 'cancelled') lifecycle.cancelled += 1
      else lifecycle.other += 1
    }
    clientLifecycle = lifecycle

    const idCol = cli.idColumn
    const nameCol = cli.nameColumn
    const emailCol = cli.emailColumn
    const createdCol = cli.createdAtColumn
    insightClientRows = [...rows]
      .map((row) => ({
        id: String(row[idCol] ?? ''),
        name: String(row[nameCol] ?? '').trim(),
        email: String(row[emailCol] ?? '').trim(),
        status: String(row[statusCol] ?? '')
          .trim()
          .toLowerCase(),
        createdAt:
          row[createdCol] != null && row[createdCol] !== ''
            ? String(row[createdCol])
            : null,
      }))
      .filter((r) => r.id.length > 0)
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
        return (
          (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
        )
      })
  }

  let leadsSummary = null
  let leadRows = null
  const leadsRows = leadsResult.error ? null : (leadsResult.data?.length ?? 0)

  if (leadsResult.error) {
    errors.push(`leads: ${leadsResult.error.message}`)
  } else {
    const rows = leadsResult.data ?? []
    const byStatus = {}
    for (const key of leadStatusOrder) byStatus[key] = 0
    byStatus.other = 0

    let lastWindowCount = 0
    let tallyCount = 0
    const sc = ld.statusColumn
    const cc = ld.createdAtColumn
    const srcCol = ld.sourceColumn

    for (const row of rows) {
      const st = String(row[sc] ?? '')
        .trim()
        .toLowerCase()
      if (leadStatusOrder.includes(st)) byStatus[st] += 1
      else byStatus.other += 1

      const created = row[cc]
      if (created) {
        const t = new Date(created).getTime()
        if (Number.isFinite(t) && t >= cutoffMs) lastWindowCount += 1
      }

      const src = String(row[srcCol] ?? '')
        .trim()
        .toLowerCase()
      if (src === 'tally_form') tallyCount += 1
    }

    leadsSummary = {
      total: rows.length,
      lastWindowCount,
      byStatus,
      tallyCount,
    }

    const idCol = ld.idColumn
    const nameCol = ld.nameColumn
    const emailCol = ld.emailColumn
    leadRows = [...rows]
      .map((row) => ({
        id: String(row[idCol] ?? ''),
        name: String(row[nameCol] ?? '').trim(),
        email: String(row[emailCol] ?? '').trim(),
        status: String(row[sc] ?? '')
          .trim()
          .toLowerCase(),
        createdAt:
          row[cc] != null && row[cc] !== ''
            ? String(row[cc])
            : null,
      }))
      .filter((r) => r.id.length > 0)
      .sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0
        return (
          (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0)
        )
      })
  }

  let agentsLastWindow = null
  const agentRowsReturned = agentsResult.error
    ? null
    : (agentsResult.data?.length ?? 0)

  if (agentsResult.error) {
    errors.push(`agent_sessions: ${agentsResult.error.message}`)
  } else {
    const rows = agentsResult.data ?? []
    const acc = {
      completed: 0,
      failed: 0,
      running: 0,
      totalCost: 0,
      totalTokens: 0,
    }
    const sc = agent.statusColumn
    const cc = agent.costColumn
    const tc = agent.tokensColumn
    for (const row of rows) {
      const st = String(row[sc] ?? '')
        .trim()
        .toLowerCase()
      if (st === 'completed') acc.completed += 1
      else if (st === 'failed') acc.failed += 1
      else if (st === 'running') acc.running += 1

      const cost = row[cc]
      const cn =
        typeof cost === 'number' ? cost : Number.parseFloat(cost)
      acc.totalCost += Number.isFinite(cn) ? cn : 0

      const tok = row[tc]
      const tn = typeof tok === 'number' ? tok : Number.parseInt(String(tok), 10)
      acc.totalTokens += Number.isFinite(tn) ? tn : 0
    }
    agentsLastWindow = acc
  }

  const showCoreDataHint =
    errors.length === 0 &&
    !paymentsResult.error &&
    !clientsResult.error &&
    (paymentRows ?? 0) === 0 &&
    (clientsReturnedCount ?? 0) === 0

  const hasOtherTableRows =
    (clientsReturnedCount ?? 0) > 0 ||
    (leadsRows ?? 0) > 0 ||
    (agentRowsReturned ?? 0) > 0

  const showPaymentsOnlyHint =
    errors.length === 0 &&
    !paymentsResult.error &&
    (paymentRows ?? 0) === 0 &&
    hasOtherTableRows &&
    !showCoreDataHint

  const diagnostics = {
    queries: [
      {
        table: pay.table,
        rows: paymentRows,
        error: paymentsResult.error?.message ?? null,
      },
      {
        table: cli.table,
        rows: clientsReturnedCount,
        error: clientsResult.error?.message ?? null,
      },
      {
        table: ld.table,
        rows: leadsRows,
        error: leadsResult.error?.message ?? null,
      },
      {
        table: agent.table,
        rows: agentRowsReturned,
        filter: `last ${windowDays}d`,
        error: agentsResult.error?.message ?? null,
      },
    ],
  }

  return {
    configured: true,
    revenue,
    activeClients,
    insights: {
      windowDays,
      clientLifecycle,
      paymentsLastWindow,
      agentsLastWindow,
      leadsSummary,
      leadRows,
      clientRows: insightClientRows,
    },
    errors,
    showCoreDataHint,
    showPaymentsOnlyHint,
    paymentRowCount: paymentRows,
    clientRowCount: clientsReturnedCount,
    diagnostics,
  }
}
