import type React from "react"
import type { Metadata } from "next"
import { Analytics } from "@vercel/analytics/next"
import { Theme } from '@radix-ui/themes';
import { Readex_Pro } from 'next/font/google'
import '@radix-ui/themes/styles.css';
import './globals.css';

const readexPro = Readex_Pro({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-readex-pro',
  display: 'swap',
})

export const metadata: Metadata = {
  title: "Product Design Catalog",
  description: "Professional product design tool with catalog browser",
  generator: "v0.app",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={readexPro.variable}>
      <body style={{ margin: 0, padding: 0, overflow: 'auto', fontFamily: 'var(--font-readex-pro), sans-serif' }}>
        <Theme 
          accentColor="gray" 
          grayColor="gray" 
          panelBackground="solid"
          appearance="light"
          radius="none"
        >
          {children}
        </Theme>
        <Analytics />
      </body>
    </html>
  )
}