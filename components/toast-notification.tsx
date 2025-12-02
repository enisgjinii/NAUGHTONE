"use client"

import { useEffect } from 'react'
import * as Toast from '@radix-ui/react-toast'

interface ToastNotificationProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  type?: 'success' | 'error' | 'info'
}

export default function ToastNotification({
  open,
  onOpenChange,
  title,
  description,
  type = 'info'
}: ToastNotificationProps) {
  const colors = {
    success: { bg: '#10b981', border: '#059669' },
    error: { bg: '#ef4444', border: '#dc2626' },
    info: { bg: '#3b82f6', border: '#2563eb' }
  }

  return (
    <Toast.Provider swipeDirection="right">
      <Toast.Root
        open={open}
        onOpenChange={onOpenChange}
        duration={3000}
        style={{
          backgroundColor: colors[type].bg,
          color: 'white',
          borderRadius: '8px',
          padding: '16px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px',
          maxWidth: '350px',
          border: `2px solid ${colors[type].border}`
        }}
      >
        <Toast.Title style={{ fontWeight: 600, fontSize: '14px' }}>
          {title}
        </Toast.Title>
        {description && (
          <Toast.Description style={{ fontSize: '13px', opacity: 0.9 }}>
            {description}
          </Toast.Description>
        )}
      </Toast.Root>
      <Toast.Viewport
        style={{
          position: 'fixed',
          bottom: '20px',
          right: '20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          width: '350px',
          maxWidth: 'calc(100vw - 40px)',
          margin: 0,
          listStyle: 'none',
          zIndex: 2147483647,
          outline: 'none'
        }}
      />
    </Toast.Provider>
  )
}
