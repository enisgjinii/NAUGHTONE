"use client"

import { useState } from 'react'
import { Dialog, Button, Flex, Text, TextField } from '@radix-ui/themes'
import { Mail } from 'lucide-react'

interface EmailDialogProps {
  onSend: (email: string, message: string) => Promise<void>
}

export default function EmailDialog({ onSend }: EmailDialogProps) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSend = async () => {
    if (!email) {
      setError('Email is required')
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address')
      return
    }

    setLoading(true)
    setError('')

    try {
      await onSend(email, message)
      setOpen(false)
      setEmail('')
      setMessage('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>
        <Button 
          variant="outline" 
          style={{ 
            width: '100%',
            height: '48px',
            backgroundColor: 'black',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: '500',
            justifyContent: 'flex-start',
            paddingLeft: '16px'
          }}
        >
          <Mail size={16} style={{ marginRight: 8 }} />
          Share by Email
        </Button>
      </Dialog.Trigger>

      <Dialog.Content style={{ maxWidth: 450 }}>
        <Dialog.Title>Share by Email</Dialog.Title>
        <Dialog.Description size="2" mb="4">
          Send your 3D design to an email address
        </Dialog.Description>

        <Flex direction="column" gap="3">
          <label>
            <Text as="div" size="2" mb="1" weight="bold">
              Email Address
            </Text>
            <TextField.Root
              placeholder="recipient@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
          </label>

          <label>
            <Text as="div" size="2" mb="1" weight="bold">
              Message (Optional)
            </Text>
            <textarea
              placeholder="Add a personal message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              disabled={loading}
              style={{
                width: '100%',
                minHeight: '100px',
                padding: '8px',
                borderRadius: '4px',
                border: '1px solid var(--gray-7)',
                fontFamily: 'inherit',
                fontSize: '14px',
                resize: 'vertical'
              }}
            />
          </label>

          {error && (
            <Text size="2" color="red">
              {error}
            </Text>
          )}
        </Flex>

        <Flex gap="3" mt="4" justify="end">
          <Dialog.Close>
            <Button variant="soft" color="gray" disabled={loading}>
              Cancel
            </Button>
          </Dialog.Close>
          <Button onClick={handleSend} disabled={loading}>
            {loading ? 'Sending...' : 'Send Email'}
          </Button>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  )
}
