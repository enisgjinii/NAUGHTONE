import type React from 'react'
import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { Theme } from '@radix-ui/themes'
import { Montserrat } from 'next/font/google'
import '@radix-ui/themes/styles.css'
import './globals.css'

const montserrat = Montserrat({
  subsets: ['latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-montserrat',
  display: 'swap',
})

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export const metadata: Metadata = {
  title: 'Product Design Catalog',
  description: 'Professional product design tool with catalog browser',
  generator: 'v0.app',
}

import { Toaster } from 'sonner'

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body
        style={{
          margin: 0,
          padding: 0,
          overflow: 'auto',
          fontFamily: 'var(--font-montserrat), sans-serif',
        }}
      >
        <Theme
          accentColor="gray"
          grayColor="gray"
          panelBackground="solid"
          appearance="light"
          radius="none"
        >
          {children}
        </Theme>
        <Toaster richColors position="top-center" />
        <Analytics />
      </body>
    </html>
  )
}
