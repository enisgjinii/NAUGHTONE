"use client"

import { useState, useEffect } from 'react'
import { Dialog, Button, Flex, Text, Box } from '@radix-ui/themes'
import { QrCode, Download } from 'lucide-react'
import { generateQRCode, downloadDataUrl } from '@/lib/exportUtils'

interface QRDialogProps {
  designId?: string
}

export default function QRDialog({ designId }: QRDialogProps) {
  const [open, setOpen] = useState(false)
  const [qrCode, setQrCode] = useState<string>('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      generateQR()
    }
  }, [open])

  const generateQR = async () => {
    setLoading(true)
    try {
      // Generate shareable URL
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
      const shareUrl = designId 
        ? `${baseUrl}/design/${designId}`
        : `${baseUrl}`

      const qrDataUrl = await generateQRCode(shareUrl)
      setQrCode(qrDataUrl)
    } catch (error) {
      console.error('Error generating QR code:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (qrCode) {
      downloadDataUrl(qrCode, `design-qr-${Date.now()}.png`)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>
        <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start", width: '100%' }}>
          <QrCode size={16} style={{ marginRight: 8 }} />
          Generate QR Code
        </Button>
      </Dialog.Trigger>

      <Dialog.Content style={{ maxWidth: 400 }}>
        <Dialog.Title>QR Code</Dialog.Title>
        <Dialog.Description size="2" mb="4">
          Scan this QR code to view the design
        </Dialog.Description>

        <Flex direction="column" align="center" gap="4">
          {loading ? (
            <Box style={{ padding: '40px' }}>
              <Text>Generating QR code...</Text>
            </Box>
          ) : qrCode ? (
            <>
              <Box 
                style={{ 
                  padding: '20px', 
                  backgroundColor: 'white',
                  borderRadius: '8px',
                  border: '1px solid var(--gray-6)'
                }}
              >
                <img 
                  src={qrCode} 
                  alt="QR Code" 
                  style={{ 
                    width: '256px', 
                    height: '256px',
                    display: 'block'
                  }} 
                />
              </Box>
              <Button onClick={handleDownload} variant="soft">
                <Download size={16} style={{ marginRight: 8 }} />
                Download QR Code
              </Button>
            </>
          ) : (
            <Text>Failed to generate QR code</Text>
          )}
        </Flex>

        <Flex gap="3" mt="4" justify="end">
          <Dialog.Close>
            <Button variant="soft" color="gray">
              Close
            </Button>
          </Dialog.Close>
        </Flex>
      </Dialog.Content>
    </Dialog.Root>
  )
}
