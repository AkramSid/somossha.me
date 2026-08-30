import { ADMIN_FACTOR_EMAIL, ADMIN_LOGIN_EMAIL } from '@/lib/admin-auth'

export default async function Waiting({
  searchParams,
}: {
  searchParams: Promise<{ half?: string }>
}) {
  const sp = await searchParams
  const other = sp.half === 'login' ? ADMIN_FACTOR_EMAIL : ADMIN_LOGIN_EMAIL

  return (
    <main style={{ maxWidth: 420, margin: '80px auto', padding: '0 20px' }}>
      <h1 style={{ fontSize: 20 }}>One half confirmed</h1>
      <p>
        Now check <strong>{other}</strong> and click the link there. Signing in
        finishes the moment that click lands, in whichever browser it happens in.
      </p>
      <p style={{ color: '#9aa2b1' }}>Both links expire 30 minutes after they were sent.</p>
    </main>
  )
}
