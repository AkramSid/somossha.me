import type { Metadata } from 'next'
import { Noto_Sans_Bengali } from 'next/font/google'
import './globals.css'

const bengali = Noto_Sans_Bengali({
  subsets: ['bengali', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'সমস্যা — নাগরিকের হিসাব',
  description: 'বাংলাদেশের সরকারি দপ্তরগুলো নাগরিকের সঙ্গে আসলে কী করে, তার একটি প্রকাশ্য হিসাব।',
  robots: { index: false, follow: false }, // opened at launch, not before
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" className={bengali.variable}>
      <body className="min-h-dvh bg-ink text-paper antialiased">{children}</body>
    </html>
  )
}
