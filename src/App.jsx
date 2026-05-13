import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchDashboardStats } from './lib/fetchDashboardStats'
import { clientStatusOrder, leadStatusOrder } from './lib/dashboardSchema'
import { updateClientStatus } from './lib/updateClientStatus'
import { updateLeadStatus } from './lib/updateLeadStatus'
import './App.css'

const money = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const moneyDetail = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

const tokensFmt = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 0,
})

const LEAD_LABELS = {
  new: 'New',
  contacted: 'Contacted',
  qualified: 'Qualified',
  converted: 'Converted',
  lost: 'Lost',
  other: 'Other',
}

const CLIENT_STATUS_LABELS = {
  active: 'Active',
  paused: 'Paused',
  cancelled: 'Cancelled',
}

function resolveLeadStatusLabel(status) {
  return LEAD_LABELS[status] ?? (status ? String(status) : '—')
}

function resolveClientStatusLabel(status) {
  return CLIENT_STATUS_LABELS[status] ?? (status ? String(status) : '—')
}

const SOURCE_LABELS = {
  payments: 'Payments',
  clients: 'Clients',
  leads: 'Leads',
  agent_sessions: 'Agent sessions',
}

function DataSourcesStatus({ diagnostics }) {
  if (!diagnostics?.queries?.length) return null

  return (
    <section
      className="data-sources-status"
      aria-labelledby="data-sources-heading"
    >
      <h3 id="data-sources-heading" className="data-sources-status-title">
        Data sources
      </h3>
      <ul className="data-sources-status-list">
        {diagnostics.queries.map((q) => {
          const hasRows = q.rows != null && q.rows > 0
          const ok = !q.error && hasRows
          const name = SOURCE_LABELS[q.table] ?? q.table
          const suffix = q.filter ? ` (${q.filter})` : ''
          const state = ok ? 'Receiving data' : 'No rows or unavailable'
          return (
            <li
              key={`${q.table}-${q.filter ?? ''}`}
              className="data-sources-status-row"
              aria-label={`${name}${suffix}: ${state}`}
            >
              <span
                className={`status-light ${ok ? 'status-light--ok' : 'status-light--bad'}`}
                aria-hidden
              />
              <span className="data-sources-status-text">
                <span className="data-sources-status-name">{name}</span>
                {q.filter ? (
                  <span className="data-sources-status-note">
                    {' '}
                    · {q.filter}
                  </span>
                ) : null}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function StatCard({ label, value }) {
  return (
    <article className="stat-card">
      <h2 className="stat-label">{label}</h2>
      <p className="stat-value" aria-live="polite">
        {value}
      </p>
    </article>
  )
}

function BarRow({ label, count, total }) {
  const pct = Math.round(((count / total) * 100) || 0)
  return (
    <div className="bar-row">
      <div className="bar-row-meta">
        <span className="bar-row-label">{label}</span>
        <span className="bar-row-count">{count}</span>
      </div>
      <div className="bar-row-track" style={{ '--fill': `${pct}%` }} />
    </div>
  )
}

function LeadStatusSelect({ lead, disabled, onRequestStatusChange }) {
  const invalid = !leadStatusOrder.includes(lead.status)
  const seen = new Set()
  const optionList = []
  function pushOpt(value, label) {
    if (seen.has(value)) return
    seen.add(value)
    optionList.push({ value, label })
  }
  if (invalid && lead.status) {
    pushOpt(lead.status, `${lead.status} (needs fix)`)
  }
  for (const st of leadStatusOrder) {
    pushOpt(st, LEAD_LABELS[st] ?? st)
  }

  return (
    <select
      className="lead-status-select"
      aria-label={`Status for ${lead.email || 'lead'}`}
      value={lead.status}
      disabled={disabled}
      onChange={(e) => {
        const next = e.target.value
        if (next !== lead.status) onRequestStatusChange(lead.id, next)
      }}
    >
      {optionList.map((o, index) => (
        <option key={`${lead.id}-opt-${index}`} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function StatusConfirmModal({
  titleId,
  headline,
  email,
  name,
  fallbackEntityLabel,
  fromLabel,
  toLabel,
  confirming,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null)
  const confirmingRef = useRef(confirming)

  useEffect(() => {
    confirmingRef.current = confirming
  }, [confirming])

  useEffect(() => {
    const el = dialogRef.current
    if (!el || typeof el.showModal !== 'function') return undefined

    el.showModal()
    requestAnimationFrame(() => {
      el.querySelector('.confirm-modal-confirm')?.focus()
    })

    function onBackdropMouseDown(e) {
      if (e.target !== el || confirmingRef.current) return
      onCancel()
    }
    el.addEventListener('mousedown', onBackdropMouseDown)

    return () => {
      el.removeEventListener('mousedown', onBackdropMouseDown)
      if (el.open) el.close()
    }
  }, [onCancel])

  return (
    <dialog
      ref={dialogRef}
      className="confirm-modal"
      aria-labelledby={titleId}
      aria-modal="true"
      role="alertdialog"
      onCancel={(e) => {
        if (confirming) {
          e.preventDefault()
          return
        }
        e.preventDefault()
        onCancel()
      }}
    >
      <div className="confirm-modal-panel">
        <h3 id={titleId} className="confirm-modal-title">
          {headline}
        </h3>
        <p className="confirm-modal-body">
          <strong>{email || fallbackEntityLabel}</strong>
          {name ? (
            <>
              {' '}
              <span className="confirm-modal-name">({name})</span>
            </>
          ) : null}{' '}
          will move from <strong>{fromLabel}</strong> to{' '}
          <strong>{toLabel}</strong> in the database.
        </p>
        <div className="confirm-modal-actions">
          <button
            type="button"
            className="confirm-modal-btn confirm-modal-cancel"
            onClick={onCancel}
            disabled={confirming}
          >
            Cancel
          </button>
          <button
            type="button"
            className="confirm-modal-btn confirm-modal-confirm"
            onClick={onConfirm}
            disabled={confirming}
          >
            {confirming ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </div>
    </dialog>
  )
}

function ClientStatusSelect({ client, disabled, onRequestStatusChange }) {
  const invalid = !clientStatusOrder.includes(client.status)
  const seen = new Set()
  const optionList = []
  function pushOpt(value, label) {
    if (seen.has(value)) return
    seen.add(value)
    optionList.push({ value, label })
  }
  if (invalid && client.status) {
    pushOpt(client.status, `${client.status} (needs fix)`)
  }
  for (const st of clientStatusOrder) {
    pushOpt(st, CLIENT_STATUS_LABELS[st] ?? st)
  }

  return (
    <select
      className="lead-status-select"
      aria-label={`Client status for ${client.email || 'client'}`}
      value={client.status}
      disabled={disabled}
      onChange={(e) => {
        const next = e.target.value
        if (next !== client.status) onRequestStatusChange(client.id, next)
      }}
    >
      {optionList.map((o, index) => (
        <option key={`${client.id}-opt-${index}`} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function AutomatedInsights({ insights, onRefresh }) {
  const {
    windowDays,
    clientLifecycle,
    paymentsLastWindow,
    agentsLastWindow,
    leadsSummary,
    leadRows,
    clientRows,
  } = insights

  const [savingEntityId, setSavingEntityId] = useState(null)
  const [entityUpdateError, setEntityUpdateError] = useState(null)
  const [pendingEntity, setPendingEntity] = useState(null)

  const cancelPendingEntityStatus = useCallback(() => {
    setPendingEntity(null)
  }, [])

  function requestLeadStatusChange(leadId, nextStatus) {
    const row = leadRows?.find((l) => l.id === leadId)
    if (!row) return
    setEntityUpdateError(null)
    setPendingEntity({
      entity: 'lead',
      id: leadId,
      nextStatus,
      fromStatus: row.status,
      email: row.email,
      name: row.name,
    })
  }

  function requestClientStatusChange(clientId, nextStatus) {
    const row = clientRows?.find((c) => c.id === clientId)
    if (!row) return
    setEntityUpdateError(null)
    setPendingEntity({
      entity: 'client',
      id: clientId,
      nextStatus,
      fromStatus: row.status,
      email: row.email,
      name: row.name,
    })
  }

  async function confirmPendingEntityStatus() {
    const pending = pendingEntity
    if (!pending) return
    setEntityUpdateError(null)
    setSavingEntityId(pending.id)
    const { error } =
      pending.entity === 'lead'
        ? await updateLeadStatus(pending.id, pending.nextStatus)
        : await updateClientStatus(pending.id, pending.nextStatus)
    setSavingEntityId(null)
    if (error) {
      setEntityUpdateError(error)
      return
    }
    setPendingEntity(null)
    onRefresh()
  }

  const lifecycleRows = clientLifecycle
    ? [
        { key: 'active', label: 'Active', count: clientLifecycle.active },
        { key: 'paused', label: 'Paused', count: clientLifecycle.paused },
        {
          key: 'cancelled',
          label: 'Cancelled',
          count: clientLifecycle.cancelled,
        },
        ...(clientLifecycle.other > 0
          ? [{ key: 'other', label: 'Other', count: clientLifecycle.other }]
          : []),
      ]
    : []

  const totalClients = clientLifecycle
    ? clientLifecycle.active +
      clientLifecycle.paused +
      clientLifecycle.cancelled +
      clientLifecycle.other
    : 0

  const barTotalClients = totalClients || 1

  const leadBarRows = leadsSummary
    ? [
        ...leadStatusOrder.map((st) => ({
          key: st,
          label: LEAD_LABELS[st] ?? st,
          count: leadsSummary.byStatus[st] ?? 0,
        })),
        ...(leadsSummary.byStatus.other > 0
          ? [
              {
                key: 'other',
                label: LEAD_LABELS.other,
                count: leadsSummary.byStatus.other,
              },
            ]
          : []),
      ]
    : []

  const leadsBarTotal = leadsSummary?.total || 1

  return (
    <section className="insights-panel" aria-labelledby="insights-heading">
      {pendingEntity ? (
        <StatusConfirmModal
          titleId={
            pendingEntity.entity === 'lead'
              ? 'lead-status-confirm-title'
              : 'client-status-confirm-title'
          }
          headline={
            pendingEntity.entity === 'lead'
              ? 'Change lead status?'
              : 'Change client status?'
          }
          email={pendingEntity.email}
          name={pendingEntity.name}
          fallbackEntityLabel={
            pendingEntity.entity === 'lead' ? 'This lead' : 'This client'
          }
          fromLabel={
            pendingEntity.entity === 'lead'
              ? resolveLeadStatusLabel(pendingEntity.fromStatus)
              : resolveClientStatusLabel(pendingEntity.fromStatus)
          }
          toLabel={
            pendingEntity.entity === 'lead'
              ? resolveLeadStatusLabel(pendingEntity.nextStatus)
              : resolveClientStatusLabel(pendingEntity.nextStatus)
          }
          confirming={savingEntityId === pendingEntity.id}
          onConfirm={confirmPendingEntityStatus}
          onCancel={cancelPendingEntityStatus}
        />
      ) : null}
      <div className="insights-head">
        <h2 id="insights-heading">Activity overview</h2>
      </div>

      {entityUpdateError ? (
        <p className="lead-update-error insights-entity-error" role="alert">
          {entityUpdateError}
        </p>
      ) : null}

      <div className="insights-grid">
        <div className="insights-card">
          <h3 className="insights-card-title">Clients by status</h3>
          {!clientLifecycle ? (
            <p className="insights-muted">Unavailable right now.</p>
          ) : totalClients === 0 ? (
            <p className="insights-muted">No clients yet.</p>
          ) : (
            <>
              <div className="bar-stack">
                {lifecycleRows.map(({ key, label, count }) => (
                  <BarRow
                    key={key}
                    label={label}
                    count={count}
                    total={barTotalClients}
                  />
                ))}
              </div>
              {clientRows && clientRows.length > 0 ? (
                <div className="lead-manage">
                  <h4 className="insights-subheading">Update client status</h4>
                  <p className="insights-muted insights-muted-tight">
                    Newest first. You’ll confirm each change before it’s saved.
                  </p>
                  <ul className="lead-edit-list">
                    {clientRows.map((client) => (
                      <li key={client.id} className="lead-edit-row">
                        <div className="lead-edit-ident">
                          <span className="lead-edit-email">
                            {client.email || '—'}
                          </span>
                          {client.name ? (
                            <span className="lead-edit-name">{client.name}</span>
                          ) : null}
                        </div>
                        <ClientStatusSelect
                          client={client}
                          disabled={
                            savingEntityId === client.id ||
                            (pendingEntity?.entity === 'client' &&
                              pendingEntity?.id === client.id)
                          }
                          onRequestStatusChange={requestClientStatusChange}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="insights-stack">
          <div className="insights-card">
            <h3 className="insights-card-title">
              Recent payments ({windowDays} days)
            </h3>
            {!paymentsLastWindow ? (
              <p className="insights-muted">Unavailable right now.</p>
            ) : (
              <p className="insights-kpi">
                <span className="insights-kpi-value">
                  {money.format(paymentsLastWindow.sum)}
                </span>
                <span className="insights-kpi-meta">
                  {' '}
                  · {paymentsLastWindow.count} transaction
                  {paymentsLastWindow.count === 1 ? '' : 's'}
                </span>
              </p>
            )}
          </div>

          <div className="insights-card">
            <h3 className="insights-card-title">
              Agent usage ({windowDays} days)
            </h3>
            {!agentsLastWindow ? (
              <p className="insights-muted">Unavailable right now.</p>
            ) : (
              <>
                <ul className="insights-stats-list">
                  <li>
                    <strong>{agentsLastWindow.completed}</strong> completed
                  </li>
                  <li>
                    <strong>{agentsLastWindow.failed}</strong> failed
                  </li>
                  <li>
                    <strong>{agentsLastWindow.running}</strong> running
                  </li>
                </ul>
                <p className="insights-kpi insights-kpi-tight">
                  <span className="insights-kpi-label">Est. cost</span>{' '}
                  <span className="insights-kpi-value">
                    {moneyDetail.format(agentsLastWindow.totalCost)}
                  </span>
                </p>
                <p className="insights-kpi insights-kpi-tight">
                  <span className="insights-kpi-label">Tokens</span>{' '}
                  <span className="insights-kpi-value">
                    {tokensFmt.format(agentsLastWindow.totalTokens)}
                  </span>
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="insights-leads-panel">
        <div className="insights-card">
          <h3 className="insights-card-title">Lead funnel</h3>
          {!leadsSummary ? (
            <p className="insights-muted">Unavailable right now.</p>
          ) : leadsSummary.total === 0 ? (
            <p className="insights-muted">No leads yet.</p>
          ) : (
            <>
              <p className="insights-kpi insights-kpi-compact">
                <span className="insights-kpi-value">
                  {leadsSummary.lastWindowCount}
                </span>
                <span className="insights-kpi-meta">
                  {' '}
                  new in the last {windowDays} days
                </span>
              </p>
              <div className="bar-stack bar-stack-tight">
                {leadBarRows.map(({ key, label, count }) => (
                  <BarRow
                    key={key}
                    label={label}
                    count={count}
                    total={leadsBarTotal}
                  />
                ))}
              </div>
              {leadRows && leadRows.length > 0 ? (
                <div className="lead-manage">
                  <h4 className="insights-subheading">Update lead status</h4>
                  <p className="insights-muted insights-muted-tight">
                    Newest first. You’ll confirm each change before it’s saved.
                  </p>
                  <ul className="lead-edit-list">
                    {leadRows.map((lead) => (
                      <li key={lead.id} className="lead-edit-row">
                        <div className="lead-edit-ident">
                          <span className="lead-edit-email">
                            {lead.email || '—'}
                          </span>
                          {lead.name ? (
                            <span className="lead-edit-name">{lead.name}</span>
                          ) : null}
                        </div>
                        <LeadStatusSelect
                          lead={lead}
                          disabled={
                            savingEntityId === lead.id ||
                            (pendingEntity?.entity === 'lead' &&
                              pendingEntity?.id === lead.id)
                          }
                          onRequestStatusChange={requestLeadStatusChange}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  )
}

const defaultInsights = {
  windowDays: 30,
  clientLifecycle: null,
  paymentsLastWindow: null,
  agentsLastWindow: null,
  leadsSummary: null,
  leadRows: null,
  clientRows: null,
}

function App() {
  const [stats, setStats] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    fetchDashboardStats()
      .then((data) => {
        if (!cancelled) setStats(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setStats({
            configured: true,
            revenue: null,
            activeClients: null,
            insights: {
              ...defaultInsights,
            },
            errors: [`Request failed: ${err?.message ?? String(err)}`],
            showCoreDataHint: false,
            showPaymentsOnlyHint: false,
            paymentRowCount: null,
            clientRowCount: null,
            diagnostics: null,
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  if (!stats) {
    return (
      <div className="dashboard">
        <p className="page-intro">Loading…</p>
      </div>
    )
  }

  const {
    configured,
    revenue,
    activeClients,
    insights,
    errors,
    showCoreDataHint,
    showPaymentsOnlyHint,
    diagnostics,
  } = stats

  return (
    <div className="dashboard">
      <header className="page-header">
        <div className="page-header-row">
          <div>
            <h1>Dashboard</h1>
            <p className="page-intro">
              Revenue, clients, and leads in one place.
            </p>
          </div>
          {configured ? (
            <button
              type="button"
              className="reload-btn"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Refresh
            </button>
          ) : null}
        </div>
      </header>

      {!configured ? (
        <div className="banner banner-warn" role="status">
          <strong>Connection not set up.</strong> Add your project URL and anon key
          to the environment file, restart the dev server, and open this page again.
        </div>
      ) : null}

      {configured && errors.length > 0 ? (
        <div className="banner banner-warn" role="alert">
          <strong>Couldn’t load some data.</strong>
          <ul className="error-list">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {configured && errors.length === 0 && showCoreDataHint ? (
        <div className="banner banner-info" role="status">
          <strong>No revenue or client records are visible yet.</strong> If you
          already have data in your database, ask your admin to allow read access for
          this app’s public key, or confirm you’re pointed at the right project.
        </div>
      ) : null}

      {configured &&
      errors.length === 0 &&
      showPaymentsOnlyHint &&
      !showCoreDataHint ? (
        <div className="banner banner-warn" role="status">
          <strong>Payments aren’t showing, but other numbers are.</strong> Revenue
          rows may be hidden by database permissions—your admin can allow reads on the
          payments table for this app’s access role.
        </div>
      ) : null}

      <div className="stat-grid stat-grid-three">
        <StatCard
          label="Total revenue"
          value={revenue === null ? '—' : money.format(revenue)}
        />
        <StatCard
          label="Active clients"
          value={activeClients === null ? '—' : String(activeClients)}
        />
        <StatCard
          label="Total leads"
          value={
            insights.leadsSummary === null
              ? '—'
              : String(insights.leadsSummary.total)
          }
        />
      </div>

      {configured ? (
        <AutomatedInsights
          insights={insights}
          onRefresh={() => setReloadKey((k) => k + 1)}
        />
      ) : (
        <AutomatedInsights
          insights={defaultInsights}
          onRefresh={() => {}}
        />
      )}

      {configured && diagnostics ? (
        <DataSourcesStatus diagnostics={diagnostics} />
      ) : null}
    </div>
  )
}

export default App
