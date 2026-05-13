import { clientStatusOrder, dashboardSchema } from './dashboardSchema'
import { getSupabase } from './supabase'

export async function updateClientStatus(id, status) {
  const normalized = String(status ?? '')
    .trim()
    .toLowerCase()
  if (!clientStatusOrder.includes(normalized)) {
    return { error: 'Invalid client status.' }
  }

  const supabase = getSupabase()
  if (!supabase) {
    return { error: 'Supabase is not configured.' }
  }

  const cli = dashboardSchema.clients
  const { error } = await supabase
    .from(cli.table)
    .update({
      [cli.statusColumn]: normalized,
      [cli.updatedAtColumn]: new Date().toISOString(),
    })
    .eq(cli.idColumn, id)

  return { error: error?.message ?? null }
}
