import { createClient } from '@supabase/supabase-js'

/**
 * Service-role client. SERVER ONLY, importing this into a client component
 * would ship a key that bypasses every RLS policy in the database.
 *
 * Used for exactly two things the anonymous key cannot do and must not be able
 * to do: telling a reporter the status of their own not-yet-published report,
 * and the review pipeline. Both are narrow, both are server-side.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

export const admin = url && key
  ? createClient(url, key, { auth: { persistSession: false } })
  : null
