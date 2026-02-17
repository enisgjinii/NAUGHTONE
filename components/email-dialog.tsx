'use client'

import { useState, useEffect } from 'react'
import { Dialog, Button, Flex, Text, TextField, Box } from '@radix-ui/themes'
import { Mail, FileText, Image, Eye, Send, Check, AlertCircle } from 'lucide-react'

interface EmailDialogProps {
  onSend: (email: string, message: string, options?: EmailOptions) => Promise<void>
  onGeneratePreview?: () => Promise<{ image: string; modelCount: number; dimensions: string }>
  disabled?: boolean
}

interface EmailOptions {
  includePdf: boolean
  includeImage: boolean
  imageQuality: 'standard' | 'high' | 'ultra'
}

export default function EmailDialog({ onSend, onGeneratePreview, disabled = false }: EmailDialogProps) {
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<'compose' | 'preview' | 'sending' | 'success'>('compose')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  // Email options
  const [includePdf, setIncludePdf] = useState(false)
  const [includeImage, setIncludeImage] = useState(true)
  const [imageQuality, setImageQuality] = useState<'standard' | 'high' | 'ultra'>('standard')
  
  // Preview data
  const [previewImage, setPreviewImage] = useState<string>('')
  const [previewInfo, setPreviewInfo] = useState<{ modelCount: number; dimensions: string } | null>(null)

  useEffect(() => {
    if (!open) {
      // Reset state when dialog closes
      setStep('compose')
      setError('')
      setPreviewImage('')
      setPreviewInfo(null)
    }
  }, [open])

  const handleGeneratePreview = async () => {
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
      if (onGeneratePreview) {
        const preview = await onGeneratePreview()
        setPreviewImage(preview.image)
        setPreviewInfo({ modelCount: preview.modelCount, dimensions: preview.dimensions })
      }
      setStep('preview')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate preview')
    } finally {
      setLoading(false)
    }
  }

  const handleSend = async () => {
    setStep('sending')
    setError('')

    try {
      await onSend(email, message, { includePdf, includeImage, imageQuality })
      setStep('success')
      setTimeout(() => {
        setOpen(false)
        setEmail('')
        setMessage('')
        setStep('compose')
      }, 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email')
      setStep('preview')
    }
  }

  const getImageResolution = () => {
    switch (imageQuality) {
      case 'standard': return '1280 × 720'
      case 'high': return '1920 × 1080'
      case 'ultra': return '3840 × 2160'
    }
  }

  const Spinner = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  )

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
          <Mail size={16} style={{ marginRight: 8 }} />
          Share by Email
        </Button>
      </Dialog.Trigger>

      <Dialog.Content style={{ maxWidth: 550 }}>
        <Dialog.Title>
          {step === 'compose' && 'Share by Email'}
          {step === 'preview' && 'Preview Email'}
          {step === 'sending' && 'Sending Email...'}
          {step === 'success' && 'Email Sent!'}
        </Dialog.Title>

        {/* Step Indicator */}
        <Flex gap="2" mb="4" align="center">
          <Box
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              backgroundColor: step === 'compose' ? '#4c8bf5' : '#22c55e',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'white',
              fontSize: 12,
              fontWeight: 'bold',
            }}
          >
            {step !== 'compose' ? <Check size={14} /> : '1'}
          </Box>
          <Box style={{ flex: 1, height: 2, backgroundColor: step === 'compose' ? '#e5e5e5' : '#22c55e' }} />
          <Box
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              backgroundColor: step === 'preview' || step === 'sending' || step === 'success' ? '#4c8bf5' : '#e5e5e5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: step === 'preview' || step === 'sending' || step === 'success' ? 'white' : '#999',
              fontSize: 12,
              fontWeight: 'bold',
            }}
          >
            {step === 'success' ? <Check size={14} /> : '2'}
          </Box>
          <Box style={{ flex: 1, height: 2, backgroundColor: step === 'success' ? '#22c55e' : '#e5e5e5' }} />
          <Box
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              backgroundColor: step === 'success' ? '#22c55e' : '#e5e5e5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: step === 'success' ? 'white' : '#999',
              fontSize: 12,
              fontWeight: 'bold',
            }}
          >
            {step === 'success' ? <Check size={14} /> : '3'}
          </Box>
        </Flex>

        {/* Compose Step */}
        {step === 'compose' && (
          <Flex direction="column" gap="4">
            <Box>
              <Text as="div" size="2" mb="1" weight="bold">
                Recipient Email Address
              </Text>
              <TextField.Root
                placeholder="recipient@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                disabled={loading}
                size="3"
              />
            </Box>

            <Box>
              <Text as="div" size="2" mb="1" weight="bold">
                Personal Message (Optional)
              </Text>
              <textarea
                placeholder="Add a personal message to accompany your design..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                disabled={loading}
                style={{
                  width: '100%',
                  minHeight: '80px',
                  padding: '12px',
                  borderRadius: '6px',
                  border: '1px solid var(--gray-6)',
                  fontFamily: 'inherit',
                  fontSize: '14px',
                  resize: 'vertical',
                }}
              />
            </Box>

            {/* Attachment Options */}
            <Box style={{ backgroundColor: 'var(--gray-2)', padding: '16px', borderRadius: '8px' }}>
              <Text size="2" weight="bold" mb="3" as="div">
                Attachments
              </Text>
              
              <Flex direction="column" gap="3">
                <Flex align="center" justify="between">
                  <Flex align="center" gap="2">
                    <FileText size={16} />
                    <Text size="2">PDF Report</Text>
                  </Flex>
                  <Button
                    variant={includePdf ? 'solid' : 'outline'}
                    size="1"
                    onClick={() => setIncludePdf(!includePdf)}
                    style={{ minWidth: 70 }}
                  >
                    {includePdf ? 'Included' : 'Add'}
                  </Button>
                </Flex>

                <Flex align="center" justify="between">
                  <Flex align="center" gap="2">
                    <Image size={16} />
                    <Text size="2">Design Image</Text>
                  </Flex>
                  <Button
                    variant={includeImage ? 'solid' : 'outline'}
                    size="1"
                    onClick={() => setIncludeImage(!includeImage)}
                    style={{ minWidth: 70 }}
                  >
                    {includeImage ? 'Included' : 'Add'}
                  </Button>
                </Flex>

                {includeImage && (
                  <Box style={{ marginLeft: 24 }}>
                    <Text size="1" style={{ color: 'var(--gray-11)' }} mb="2" as="div">
                      Image Quality
                    </Text>
                    <Flex gap="2">
                      {(['standard', 'high', 'ultra'] as const).map(quality => (
                        <Button
                          key={quality}
                          variant={imageQuality === quality ? 'solid' : 'outline'}
                          size="1"
                          onClick={() => setImageQuality(quality)}
                          style={{ textTransform: 'capitalize', flex: 1 }}
                          title={quality === 'standard' ? 'PNG format (1080p)' : quality === 'high' ? 'Compressed JPEG (4K)' : 'Compressed JPEG (8K)'}
                        >
                          {quality}
                        </Button>
                      ))}
                    </Flex>
                    <Text size="1" style={{ color: 'var(--gray-10)', marginTop: 4 }} as="div">
                      Resolution: {getImageResolution()}
                    </Text>
                  </Box>
                )}
              </Flex>
            </Box>

            {error && (
              <Flex align="center" gap="2" style={{ color: '#dc2626' }}>
                <AlertCircle size={16} />
                <Text size="2">{error}</Text>
              </Flex>
            )}

            <Flex gap="3" justify="end">
              <Dialog.Close>
                <Button variant="soft" color="gray" disabled={loading}>
                  Cancel
                </Button>
              </Dialog.Close>
              <Button onClick={handleGeneratePreview} disabled={loading}>
                {loading ? (
                  <>
                    <Spinner />
                    <span style={{ marginLeft: 8 }}>Generating...</span>
                  </>
                ) : (
                  <>
                    <Eye size={16} style={{ marginRight: 8 }} />
                    Preview
                  </>
                )}
              </Button>
            </Flex>
          </Flex>
        )}

        {/* Preview Step */}
        {step === 'preview' && (
          <Flex direction="column" gap="4">
            {/* Email Preview Card */}
            <Box style={{ 
              border: '1px solid var(--gray-6)', 
              borderRadius: '8px', 
              overflow: 'hidden',
              backgroundColor: 'white'
            }}>
              {/* Email Header */}
              <Box style={{ padding: '12px 16px', backgroundColor: 'var(--gray-2)', borderBottom: '1px solid var(--gray-6)' }}>
                <Flex direction="column" gap="1">
                  <Flex gap="2">
                    <Text size="1" weight="bold" style={{ color: 'var(--gray-11)', width: 50 }}>To:</Text>
                    <Text size="1">{email}</Text>
                  </Flex>
                  <Flex gap="2">
                    <Text size="1" weight="bold" style={{ color: 'var(--gray-11)', width: 50 }}>Subject:</Text>
                    <Text size="1">3D Design - Shared with you</Text>
                  </Flex>
                </Flex>
              </Box>

              {/* Email Body Preview */}
              <Box style={{ padding: '16px' }}>
                {previewImage && (
                  <Box style={{ marginBottom: 16, borderRadius: 6, overflow: 'hidden', border: '1px solid var(--gray-4)' }}>
                    <img 
                      src={previewImage} 
                      alt="Design Preview" 
                      style={{ width: '100%', height: 'auto', display: 'block' }}
                    />
                  </Box>
                )}
                
                <Text size="2" as="p" style={{ marginBottom: 12 }}>
                  {message || 'Please find your 3D design attached.'}
                </Text>

                {previewInfo && (
                  <Box style={{ backgroundColor: 'var(--gray-2)', padding: 12, borderRadius: 6 }}>
                    <Text size="1" style={{ color: 'var(--gray-11)' }}>
                      Models: {previewInfo.modelCount} • Dimensions: {previewInfo.dimensions}
                    </Text>
                  </Box>
                )}
              </Box>

              {/* Attachments Preview */}
              <Box style={{ padding: '12px 16px', backgroundColor: 'var(--gray-1)', borderTop: '1px solid var(--gray-6)' }}>
                <Text size="1" weight="bold" style={{ color: 'var(--gray-11)' }} mb="2" as="div">
                  Attachments:
                </Text>
                <Flex gap="2" wrap="wrap">
                  {includePdf && (
                    <Flex align="center" gap="1" style={{ 
                      padding: '4px 8px', 
                      backgroundColor: '#fee2e2', 
                      borderRadius: 4,
                      fontSize: 11
                    }}>
                      <FileText size={12} style={{ color: '#dc2626' }} />
                      <span>design-report.pdf</span>
                    </Flex>
                  )}
                  {includeImage && (
                    <Flex align="center" gap="1" style={{ 
                      padding: '4px 8px', 
                      backgroundColor: '#dbeafe', 
                      borderRadius: 4,
                      fontSize: 11
                    }}>
                      <Image size={12} style={{ color: '#2563eb' }} />
                      <span>design-{imageQuality}.png</span>
                    </Flex>
                  )}
                </Flex>
              </Box>
            </Box>

            {error && (
              <Flex align="center" gap="2" style={{ color: '#dc2626' }}>
                <AlertCircle size={16} />
                <Text size="2">{error}</Text>
              </Flex>
            )}

            <Flex gap="3" justify="between">
              <Button variant="soft" color="gray" onClick={() => setStep('compose')}>
                ← Back to Edit
              </Button>
              <Button onClick={handleSend}>
                <Send size={16} style={{ marginRight: 8 }} />
                Send Email
              </Button>
            </Flex>
          </Flex>
        )}

        {/* Sending Step */}
        {step === 'sending' && (
          <Flex direction="column" align="center" gap="4" style={{ padding: '40px 20px' }}>
            <Box style={{ 
              width: 64, 
              height: 64, 
              borderRadius: '50%', 
              backgroundColor: 'var(--gray-3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#4c8bf5" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                <path d="M21 12a9 9 0 1 1-6.219-8.56" />
              </svg>
            </Box>
            <Text size="3" weight="medium">Sending your email...</Text>
            <Text size="2" style={{ color: 'var(--gray-11)' }}>
              Preparing and sending attachments to {email}
            </Text>
          </Flex>
        )}

        {/* Success Step */}
        {step === 'success' && (
          <Flex direction="column" align="center" gap="4" style={{ padding: '40px 20px' }}>
            <Box style={{ 
              width: 64, 
              height: 64, 
              borderRadius: '50%', 
              backgroundColor: '#dcfce7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <Check size={32} style={{ color: '#22c55e' }} />
            </Box>
            <Text size="3" weight="medium" style={{ color: '#22c55e' }}>Email Sent Successfully!</Text>
            <Text size="2" style={{ color: 'var(--gray-11)' }}>
              Your design has been shared with {email}
            </Text>
          </Flex>
        )}

        <style>{`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}</style>
      </Dialog.Content>
    </Dialog.Root>
  )
}
