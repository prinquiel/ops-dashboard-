import { createClient } from '@supabase/supabase-js'

let client = null
/** @type {string | null} */
let lastUrlKey = null

export function getSupabase() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !key) {
    client = null
    lastUrlKey = null
    return null
  }
  const pair = `${url}\0${key}`
  if (!client || lastUrlKey !== pair) {
    client = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
    lastUrlKey = pair
  }
  return client
}
