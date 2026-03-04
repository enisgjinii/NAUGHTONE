'use client'

import { useState, useEffect } from 'react'
import { Dialog, Button, Flex, Text, Box, Tabs } from '@radix-ui/themes'
import { QrCode, Download, Copy, Check, Share2, Mail, Palette, Settings2 } from 'lucide-react'
import { generateQRCode, downloadDataUrl } from '@/lib/exportUtils'
import { QRCodeSkeleton } from '@/components/ui/skeleton'

interface QRDialogProps {
  onGenerateShare?: () => Promise<string>
  designId?: string
  disabled?: boolean
}

type QRStyle = 'classic' | 'rounded' | 'dots'
type QRColor = { dark: string; light: string; name: string }

const colorPresets: QRColor[] = [
  { dark: '#000000', light: '#FFFFFF', name: 'Classic' },
  { dark: '#1a1a2e', light: '#eef0f2', name: 'Dark Blue' },
  { dark: '#2d3436', light: '#dfe6e9', name: 'Charcoal' },
  { dark: '#6c5ce7', light: '#f8f9fa', name: 'Purple' },
  { dark: '#00b894', light: '#f8f9fa', name: 'Green' },
  { dark: '#e17055', light: '#ffeaa7', name: 'Sunset' },
]

const sizePresets = [
  { size: 256, label: 'Small', desc: '256px' },
  { size: 512, label: 'Medium', desc: '512px' },
  { size: 1024, label: 'Large', desc: '1024px' },
  { size: 2048, label: 'Print', desc: '2048px' },
]

export default function QRDialog({ onGenerateShare, designId, disabled = false }: QRDialogProps) {
  const [open, setOpen] = useState(false)
  const [qrCode, setQrCode] = useState<string>('')
  const [shareUrl, setShareUrl] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [emailDraftCopied, setEmailDraftCopied] = useState(false)
  const [error, setError] = useState<string>('')
  
  // Customization options
  const [selectedColor, setSelectedColor] = useState<QRColor>(colorPresets[0])
  const [selectedSize, setSelectedSize] = useState(512)
  const [includeMargin, setIncludeMargin] = useState(true)
  const [activeTab, setActiveTab] = useState('qr')

  useEffect(() => {
    if (open) {
      generateQR()
    } else {
      setCopied(false)
      setError('')
    }
  }, [open])

  // Regenerate QR when options change
  useEffect(() => {
    if (open && shareUrl) {
      regenerateQR()
    }
  }, [selectedColor, selectedSize, includeMargin])

  const generateQR = async () => {
    setLoading(true)
    setError('')
    try {
      let finalDesignId = designId

      if (!finalDesignId && onGenerateShare) {
        finalDesignId = await onGenerateShare()
      }

      // Use origin + pathname to preserve the current product line route
      const canonicalPathname =
        typeof window !== 'undefined'
          ? window.location.pathname
              .replace(/^\/product1\b/i, '/quiver')
              .replace(/^\/product2\b/i, '/quill')
          : ''
      const baseUrl = typeof window !== 'undefined' 
        ? `${window.location.origin}${canonicalPathname}`
        : ''
      const url = finalDesignId
        ? finalDesignId.startsWith('http://') || finalDesignId.startsWith('https://')
          ? finalDesignId
          : finalDesignId.startsWith('?')
            ? `${baseUrl}${finalDesignId}`
            : `${baseUrl}?design=${finalDesignId}`
        : baseUrl

      setShareUrl(url)

      const qrDataUrl = await generateQRCodeAdvanced(url)
      setQrCode(qrDataUrl)
    } catch (error) {
      console.error('Error generating QR code:', error)
      setError('Failed to generate QR code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const regenerateQR = async () => {
    if (!shareUrl) return
    try {
      const qrDataUrl = await generateQRCodeAdvanced(shareUrl)
      setQrCode(qrDataUrl)
    } catch (error) {
      console.error('Error regenerating QR code:', error)
    }
  }

  const generateQRCodeAdvanced = async (url: string): Promise<string> => {
    const QRCodeLib = await import('qrcode')
    return QRCodeLib.toDataURL(url, {
      width: selectedSize,
      margin: includeMargin ? 2 : 0,
      color: {
        dark: selectedColor.dark,
        light: selectedColor.light,
      },
      errorCorrectionLevel: 'H',
    })
  }

  const handleDownload = (format: 'png' | 'svg' = 'png') => {
    if (qrCode) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      downloadDataUrl(qrCode, `design-qr-${selectedSize}px-${timestamp}.${format}`)
    }
  }

  const handleDownloadSVG = async () => {
    if (!shareUrl) return
    try {
      const QRCodeLib = await import('qrcode')
      const svg = await QRCodeLib.toString(shareUrl, {
        type: 'svg',
        width: selectedSize,
        margin: includeMargin ? 2 : 0,
        color: {
          dark: selectedColor.dark,
          light: selectedColor.light,
        },
        errorCorrectionLevel: 'H',
      })
      
      const blob = new Blob([svg], { type: 'image/svg+xml' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `design-qr-${Date.now()}.svg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Error generating SVG:', error)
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
          text: 'Check out my 3D furniture design!',
          url: shareUrl,
        })
      } catch (error) {
        console.log('Share cancelled or failed:', error)
      }
    }
  }

  const handleCopyQR = async () => {
    if (!qrCode) return
    try {
      const response = await fetch(qrCode)
      const blob = await response.blob()
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ])
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy QR:', error)
    }
  }

  const handleCopyEmailDraft = async () => {
    if (!shareUrl) return
    const subject = 'Check out my 3D design'
    const body = `Hi,\n\nPlease review this 3D furniture configuration:\n${shareUrl}\n\nBest regards,`
    const draft = `Subject: ${subject}\n\n${body}`

    try {
      await navigator.clipboard.writeText(draft)
      setEmailDraftCopied(true)
      setTimeout(() => setEmailDraftCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy email draft:', error)
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger>
        <Button
          variant="outline"
          disabled={disabled}
          style={{
            width: '100%',
            height: '48px',
            backgroundColor: 'black',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: disabled ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '500',
            justifyContent: 'flex-start',
            paddingLeft: '16px',
            opacity: disabled ? 0.55 : 1,
          }}
        >
          <QrCode size={16} style={{ marginRight: 8 }} />
          Generate QR Code
        </Button>
      </Dialog.Trigger>

      <Dialog.Content style={{ maxWidth: 600 }}>
        <Dialog.Title>Share Design via QR Code</Dialog.Title>
        <Dialog.Description size="2" mb="4">
          Generate a customizable QR code to share your design
        </Dialog.Description>

        <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
          <Tabs.List style={{ marginBottom: 16 }}>
            <Tabs.Trigger value="qr">
              <QrCode size={14} style={{ marginRight: 6 }} />
              QR Code
            </Tabs.Trigger>
            <Tabs.Trigger value="customize">
              <Palette size={14} style={{ marginRight: 6 }} />
              Customize
            </Tabs.Trigger>
            <Tabs.Trigger value="share">
              <Share2 size={14} style={{ marginRight: 6 }} />
              Share Options
            </Tabs.Trigger>
          </Tabs.List>

          {/* QR Code Tab */}
          <Tabs.Content value="qr">
            <Flex direction="column" align="center" gap="4">
              {loading ? (
                <QRCodeSkeleton />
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
                      padding: '24px',
                      backgroundColor: selectedColor.light,
                      borderRadius: '12px',
                      border: '1px solid var(--gray-6)',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    }}
                  >
                    <img
                      src={qrCode}
                      alt="QR Code"
                      style={{
                        width: '280px',
                        height: '280px',
                        display: 'block',
                      }}
                    />
                  </Box>

                  {/* Quick Info */}
                  <Flex gap="4" style={{ width: '100%' }}>
                    <Box style={{ flex: 1, padding: '12px', backgroundColor: 'var(--gray-2)', borderRadius: '8px', textAlign: 'center' }}>
                      <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">Size</Text>
                      <Text size="2" weight="bold">{selectedSize}px</Text>
                    </Box>
                    <Box style={{ flex: 1, padding: '12px', backgroundColor: 'var(--gray-2)', borderRadius: '8px', textAlign: 'center' }}>
                      <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">Style</Text>
                      <Text size="2" weight="bold">{selectedColor.name}</Text>
                    </Box>
                    <Box style={{ flex: 1, padding: '12px', backgroundColor: 'var(--gray-2)', borderRadius: '8px', textAlign: 'center' }}>
                      <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">Quality</Text>
                      <Text size="2" weight="bold">High</Text>
                    </Box>
                  </Flex>

                  {/* Action Buttons */}
                  <Flex gap="2" style={{ width: '100%' }} wrap="wrap">
                    <Button onClick={() => handleDownload('png')} style={{ flex: 1, minWidth: 120 }}>
                      <Download size={16} style={{ marginRight: 8 }} />
                      PNG
                    </Button>
                    <Button onClick={handleDownloadSVG} variant="outline" style={{ flex: 1, minWidth: 120 }}>
                      <Download size={16} style={{ marginRight: 8 }} />
                      SVG
                    </Button>
                    <Button onClick={handleCopyQR} variant="soft" style={{ flex: 1, minWidth: 120 }}>
                      {copied ? <Check size={16} style={{ marginRight: 8 }} /> : <Copy size={16} style={{ marginRight: 8 }} />}
                      {copied ? 'Copied!' : 'Copy'}
                    </Button>
                  </Flex>
                </>
              ) : null}
            </Flex>
          </Tabs.Content>

          {/* Customize Tab */}
          <Tabs.Content value="customize">
            <Flex direction="column" gap="4">
              {/* Color Presets */}
              <Box>
                <Text size="2" weight="bold" mb="2" as="div">
                  <Palette size={14} style={{ marginRight: 6, display: 'inline' }} />
                  Color Theme
                </Text>
                <Flex gap="2" wrap="wrap">
                  {colorPresets.map((color, index) => (
                    <Box
                      key={index}
                      onClick={() => setSelectedColor(color)}
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 8,
                        cursor: 'pointer',
                        border: selectedColor.name === color.name ? '3px solid #4c8bf5' : '2px solid var(--gray-6)',
                        background: `linear-gradient(135deg, ${color.dark} 50%, ${color.light} 50%)`,
                        transition: 'transform 0.2s',
                      }}
                      title={color.name}
                    />
                  ))}
                </Flex>
                <Text size="1" style={{ color: 'var(--gray-11)', marginTop: 4 }}>
                  Selected: {selectedColor.name}
                </Text>
              </Box>

              {/* Size Options */}
              <Box>
                <Text size="2" weight="bold" mb="2" as="div">
                  <Settings2 size={14} style={{ marginRight: 6, display: 'inline' }} />
                  Export Size
                </Text>
                <Flex gap="2" wrap="wrap">
                  {sizePresets.map(preset => (
                    <Button
                      key={preset.size}
                      variant={selectedSize === preset.size ? 'solid' : 'outline'}
                      size="2"
                      onClick={() => setSelectedSize(preset.size)}
                      style={{ flex: 1, minWidth: 100 }}
                    >
                      <Flex direction="column" align="center" gap="0">
                        <Text size="2" weight="bold">{preset.label}</Text>
                        <Text size="1" style={{ opacity: 0.7 }}>{preset.desc}</Text>
                      </Flex>
                    </Button>
                  ))}
                </Flex>
              </Box>

              {/* Options */}
              <Box>
                <Text size="2" weight="bold" mb="2" as="div">
                  Options
                </Text>
                <Flex align="center" justify="between" style={{ padding: '8px 0' }}>
                  <Text size="2">Include white margin</Text>
                  <Button
                    variant={includeMargin ? 'solid' : 'outline'}
                    size="1"
                    onClick={() => setIncludeMargin(!includeMargin)}
                  >
                    {includeMargin ? 'On' : 'Off'}
                  </Button>
                </Flex>
              </Box>

              {/* Preview */}
              {qrCode && (
                <Box style={{ textAlign: 'center', padding: 16, backgroundColor: 'var(--gray-2)', borderRadius: 8 }}>
                  <Text size="1" style={{ color: 'var(--gray-11)' }} mb="2" as="div">Preview</Text>
                  <img
                    src={qrCode}
                    alt="QR Preview"
                    style={{
                      width: 150,
                      height: 150,
                      display: 'inline-block',
                      borderRadius: 6,
                    }}
                  />
                </Box>
              )}
            </Flex>
          </Tabs.Content>

          {/* Share Options Tab */}
          <Tabs.Content value="share">
            <Flex direction="column" gap="4">
              {/* Share URL */}
              {shareUrl && (
                <Box>
                  <Text size="2" weight="bold" mb="2" as="div">
                    Share Link
                  </Text>
                  <Flex gap="2" align="center">
                    <Box
                      style={{
                        flex: 1,
                        padding: '12px',
                        backgroundColor: 'var(--gray-2)',
                        borderRadius: '6px',
                        border: '1px solid var(--gray-6)',
                        fontSize: '12px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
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
                      style={{ minWidth: '100px' }}
                    >
                      {copied ? (
                        <>
                          <Check size={14} style={{ marginRight: 4 }} />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy size={14} style={{ marginRight: 4 }} />
                          Copy Link
                        </>
                      )}
                    </Button>
                  </Flex>
                </Box>
              )}

              {/* Share Buttons */}
              <Box>
                <Text size="2" weight="bold" mb="2" as="div">
                  Share via
                </Text>
                <Flex direction="column" gap="2">
                  {typeof navigator !== 'undefined' && 'share' in navigator && (
                    <Button onClick={handleShare} variant="outline" style={{ justifyContent: 'flex-start', height: 48 }}>
                      <Share2 size={18} style={{ marginRight: 12 }} />
                      <Flex direction="column" align="start">
                        <Text size="2" weight="medium">Native Share</Text>
                        <Text size="1" style={{ opacity: 0.7 }}>Use your device's share menu</Text>
                      </Flex>
                    </Button>
                  )}

                  <Button
                    onClick={handleCopyEmailDraft}
                    variant="outline" 
                    style={{ justifyContent: 'flex-start', height: 48 }}
                  >
                    <Mail size={18} style={{ marginRight: 12 }} />
                    <Flex direction="column" align="start">
                      <Text size="2" weight="medium">
                        {emailDraftCopied ? 'Email Text Copied' : 'Copy Email Text'}
                      </Text>
                      <Text size="1" style={{ opacity: 0.7 }}>
                        Write-ready subject and message
                      </Text>
                    </Flex>
                  </Button>
                </Flex>
              </Box>

              {/* Instructions */}
              <Box style={{ backgroundColor: 'var(--gray-2)', padding: 16, borderRadius: 8 }}>
                <Text size="2" weight="bold" mb="2" as="div">
                  How to use
                </Text>
                <Flex direction="column" gap="2">
                  <Flex gap="2" align="start">
                    <Box style={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: 'var(--gray-12)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, flexShrink: 0 }}>1</Box>
                    <Text size="1">Download or copy the QR code</Text>
                  </Flex>
                  <Flex gap="2" align="start">
                    <Box style={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: 'var(--gray-12)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, flexShrink: 0 }}>2</Box>
                    <Text size="1">Share it in presentations, emails, or print it</Text>
                  </Flex>
                  <Flex gap="2" align="start">
                    <Box style={{ width: 20, height: 20, borderRadius: '50%', backgroundColor: 'var(--gray-12)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, flexShrink: 0 }}>3</Box>
                    <Text size="1">Recipients scan with their phone camera to view</Text>
                  </Flex>
                </Flex>
              </Box>
            </Flex>
          </Tabs.Content>
        </Tabs.Root>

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
