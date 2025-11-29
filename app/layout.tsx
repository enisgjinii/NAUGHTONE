import type React from "react"
import type { Metadata } from "next"
import { Analytics } from "@vercel/analytics/next"
import { Theme } from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';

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
    <html lang="en">
      <body style={{ margin: 0, padding: 0, overflow: 'hidden' }}>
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