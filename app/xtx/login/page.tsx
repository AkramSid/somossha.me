import { requestLogin } from './actions'
import { ADMIN_FACTOR_EMAIL, ADMIN_LOGIN_EMAIL } from '@/lib/admin-auth'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; err?: string }>
}) {
  const sp = await searchParams

  return (
    <main style={{ maxWidth: 420, margin: '80px auto', padding: '0 20px' }}>
      <h1 style={{ fontSize: 20, marginBottom: 4 }}>somossha.me admin</h1>
      <p style={{ color: '#9aa2b1', marginTop: 0 }}>
        Sends a sign-in link to {ADMIN_LOGIN_EMAIL} and a second approval link
        to {ADMIN_FACTOR_EMAIL}. Both must be clicked within 30 minutes.
      </p>

      {sp.sent && (
        <p style={{ background: '#0f2e1c', border: '1px solid #1c4a2e', padding: 12, borderRadius: 8 }}>
          Sent. Check both inboxes — whichever link you click second finishes signing in, right in that browser.
        </p>
      )}
      {sp.err && (
        <p style={{ background: '#2e1414', border: '1px solid #4a1c1c', padding: 12, borderRadius: 8 }}>
          {sp.err}
        </p>
      )}

      <form action={requestLogin}>
        <button type="submit">Send sign-in links</button>
      </form>
    </main>
  )
}
