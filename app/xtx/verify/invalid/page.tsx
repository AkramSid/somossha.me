import Link from 'next/link'

export default function Invalid() {
  return (
    <main style={{ maxWidth: 420, margin: '80px auto', padding: '0 20px' }}>
      <h1 style={{ fontSize: 20 }}>That link didn&apos;t work</h1>
      <p style={{ color: '#9aa2b1' }}>
        It&apos;s invalid, expired, or already used.
      </p>
      <p><Link href="/login">Start again</Link></p>
    </main>
  )
}
