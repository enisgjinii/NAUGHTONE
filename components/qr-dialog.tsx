"use client"

import { useState, useEffect } from 'react'
import { Dialog, Button, Flex, Text, Box } from '@radix-ui/themes'
import { QrCode, Download, Copy, Check, Share2 } from 'lucide-react'
import { generateQRCode, downloadDataUrl } from '@/lib/exportUtils'

interface QRDialogProps {
  onGenerateShare?: () => Promise<string> // Returns the design ID
  designId?: string
}

export default function QRDialog({ onGenerateShare, designId }: QRDialogProps) {
  const [open, setOpen] = useState(false)
  const [qrCode, setQrCode] = useState<string>('')
  const [shareUrl, setShareUrl] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    if (open) {
      generateQR()
    } else {
      // Reset states when dialog closes
      setCopied(false)
      setError('')
    }
  }, [open])

  const generateQR = async () => {
    setLoading(true)
    setError('')
    try {
      let finalDesignId = designId

      // If no designId provided, generate one by calling the callback
      if (!finalDesignId && onGenerateShare) {
        finalDesignId = await onGenerateShare()
      }

      // Generate shareable URL
      const baseUrl = typeof window !== 'undefined' ? window.location.origin : ''
      const url = finalDesignId 
        ? `${baseUrl}?design=${finalDesignId}`
        : baseUrl

      setShareUrl(url)

      // Generate QR code
      const qrDataUrl = await generateQRCode(url)
      setQrCode(qrDataUrl)
    } catch (error) {
      console.error('Error generating QR code:', error)
      setError('Failed to generate QR code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (qrCode) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      downloadDataUrl(qrCode, `design-qr-${timestamp}.png`)
    }
  }

  const handleCopyUrl = async () => {
    if (shareUrl) {
      try {
        await navigator.clipboard.writeText(shareUrl)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      } catch (error) {
        console.error('Failed to copy URL:', error)
      }
    }
  }

  const handleShare = async () => {
    if (shareUrl && typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({
          title: '3D Design',
          text: 'Check out my 3D design!',
          url: shareUrl
        })
      } catch (error) {
        // User cancelled or share failed
        console.log('Share cancelled or failed:', error)
      }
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
          <QrCode size={16} style={{ marginRight: 8 }} />
          Generate QR Code
        </Button>
      </Dialog.Trigger>

      <Dialog.Content style={{ maxWidth: 450 }}>
        <Dialog.Title>Share Design</Dialog.Title>
        <Dialog.Description size="2" mb="4">
          Scan the QR code or share the link to view this design
        </Dialog.Description>

        <Flex direction="column" align="center" gap="4">
          {loading ? (
            <Box style={{ padding: '40px', textAlign: 'center' }}>
              <Text>Generating shareable link...</Text>
            </Box>
          ) : error ? (
            <Box style={{ padding: '20px', textAlign: 'center' }}>
              <Text color="red">{error}</Text>
              <Button onClick={generateQR} variant="soft" style={{ marginTop: '12px' }}>
                Try Again
              </Button>
            </Box>
          ) : qrCode ? (
            <>
              {/* QR Code Display */}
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

              {/* Share URL Display */}
              {shareUrl && (
                <Box style={{ width: '100%' }}>
                  <Text size="2" weight="medium" mb="2" as="div">
                    Share Link:
                  </Text>
                  <Flex gap="2" align="center">
                    <Box 
                      style={{ 
                        flex: 1,
                        padding: '8px 12px',
                        backgroundColor: 'var(--gray-2)',
                        borderRadius: '6px',
                        border: '1px solid var(--gray-6)',
                        fontSize: '12px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      <Text size="1" style={{ color: 'var(--gray-11)' }}>
                        {shareUrl}
                      </Text>
                    </Box>
                    <Button 
                      onClick={handleCopyUrl} 
                      variant="soft"
                      size="2"
                      style={{ minWidth: '80px' }}
                    >
                      {copied ? (
                        <>
                          <Check size={14} style={{ marginRight: 4 }} />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy size={14} style={{ marginRight: 4 }} />
                          Copy
                        </>
                      )}
                    </Button>
                  </Flex>
                </Box>
              )}

              {/* Action Buttons */}
              <Flex gap="2" style={{ width: '100%' }}>
                <Button onClick={handleDownload} variant="soft" style={{ flex: 1 }}>
                  <Download size={16} style={{ marginRight: 8 }} />
                  Download QR
                </Button>
                {typeof navigator !== 'undefined' && 'share' in navigator && (
                  <Button onClick={handleShare} variant="soft" style={{ flex: 1 }}>
                    <Share2 size={16} style={{ marginRight: 8 }} />
                    Share
                  </Button>
                )}
              </Flex>
            </>
          ) : null}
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
