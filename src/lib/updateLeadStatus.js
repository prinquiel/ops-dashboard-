import { dashboardSchema, leadStatusOrder } from './dashboardSchema'
import { getSupabase } from './supabase'

export async function updateLeadStatus(id, status) {
  const normalized = String(status ?? '')
    .trim()
    .toLowerCase()
  if (!leadStatusOrder.includes(normalized)) {
    return { error: 'Invalid lead status.' }
  }

  const supabase = getSupabase()
  if (!supabase) {
    return { error: 'Supabase is not configured.' }
  }

  const ld = dashboardSchema.leads
  const { error } = await supabase
    .from(ld.table)
    .update({
      [ld.statusColumn]: normalized,
      [ld.updatedAtColumn]: new Date().toISOString(),
    })
    .eq(ld.idColumn, id)

  return { error: error?.message ?? null }
}
