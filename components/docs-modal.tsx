'use client'

import React, { useEffect, useState } from 'react'
import { Dialog, Flex, Box, Text, IconButton, ScrollArea } from '@radix-ui/themes'
import { Cross2Icon } from '@radix-ui/react-icons'
import { Rocket, Zap, Palette, Share, Settings, FileText, BookOpen, Download, Printer } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

interface DocFile {
    name: string
    title: string
    icon: string
    content: string
    found: boolean
}

interface DocsModalProps {
    open: boolean
    onOpenChange: (open: boolean) => void
    onExportPDF?: () => void
    onExportImage?: () => void
    onExportGLB?: () => void
}

const iconMap: Record<string, React.ReactNode> = {
    Rocket: <Rocket size={16} />,
    Zap: <Zap size={16} />,
    Palette: <Palette size={16} />,
    Share: <Share size={16} />,
    Settings: <Settings size={16} />,
    FileText: <FileText size={16} />,
    BookOpen: <BookOpen size={16} />,
    Map: <Settings size={16} />, // Fallback
}

export default function DocsModal({ open, onOpenChange, onExportPDF, onExportImage, onExportGLB }: DocsModalProps) {
    const [docs, setDocs] = useState<DocFile[]>([])
    const [selectedDoc, setSelectedDoc] = useState<DocFile | null>(null)
    const [loading, setLoading] = useState(false)

    useEffect(() => {
        if (open && docs.length === 0) {
            setLoading(true)
            fetch('/api/docs')
                .then(res => res.json())
                .then(data => {
                    setDocs(data.docs)
                    if (data.docs.length > 0) {
                        setSelectedDoc(data.docs[0])
                    }
                })
                .catch(err => console.error('Failed to load docs:', err))
                .finally(() => setLoading(false))
        }
    }, [open, docs.length])

    // Custom renderer to handle action links
    const components = {
        a: ({ href, children, ...props }: any) => {
            if (href?.startsWith('action:')) {
                const action = href.split(':')[1]
                const handleClick = (e: React.MouseEvent) => {
                    e.preventDefault()
                    if (action === 'pdf') onExportPDF?.()
                    if (action === 'image') onExportImage?.()
                    if (action === 'glb') onExportGLB?.()
                }

                return (
                    <button
                        onClick={handleClick}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            backgroundColor: 'var(--accent-3)',
                            color: 'var(--accent-11)',
                            border: '1px solid var(--accent-5)',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '0.9em',
                            fontWeight: 500,
                            cursor: 'pointer',
                            verticalAlign: 'middle',
                            margin: '0 4px',
                            textDecoration: 'none'
                        }}
                        title={`Trigger ${action} action`}
                    >
                        {children}
                        <span style={{ fontSize: '10px' }}>↗</span>
                    </button>
                )
            }
            return <a href={href} {...props} target="_blank" rel="noopener noreferrer">{children}</a>
        }
    }

    const downloadDoc = () => {
        if (!selectedDoc) return
        const blob = new Blob([selectedDoc.content], { type: 'text/markdown' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = selectedDoc.name
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
    }

    const printDoc = () => {
        if (!selectedDoc) return

        // Create a temporary print window
        const printWindow = window.open('', '_blank')
        if (!printWindow) return

        const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${selectedDoc.title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; max-width: 800px; margin: 0 auto; padding: 2rem; }
            h1 { border-bottom: 2px solid #eee; padding-bottom: 0.5rem; }
            pre { background: #f5f5f5; padding: 1rem; border-radius: 4px; overflow-x: auto; }
            img { max-width: 100%; }
            blockquote { border-left: 4px solid #ddd; margin: 0; padding-left: 1rem; color: #666; }
          </style>
        </head>
        <body>
          <h1>${selectedDoc.title}</h1>
          <div class="content">${document.querySelector('.prose')?.innerHTML || ''}</div>
          <script>
            window.onload = () => { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `

        printWindow.document.write(htmlContent)
        printWindow.document.close()
    }

    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            <Dialog.Content
                maxWidth="1000px"
                style={{ padding: 0, height: '80vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
            >
                <Dialog.Title style={{ display: 'none' }}>Documentation</Dialog.Title>
                <Dialog.Description style={{ display: 'none' }}>Project Documentation</Dialog.Description>

                <Flex style={{ flex: 1, minHeight: 0 }}>
                    {/* Sidebar */}
                    <Box
                        style={{
                            width: '250px',
                            borderRight: '1px solid var(--gray-5)',
                            background: 'var(--gray-2)',
                            display: 'flex',
                            flexDirection: 'column'
                        }}
                    >
                        <Box p="4" style={{ borderBottom: '1px solid var(--gray-5)' }}>
                            <Flex gap="2" align="center">
                                <BookOpen size={20} color="var(--accent-9)" />
                                <Text weight="bold" size="3">Documentation</Text>
                            </Flex>
                        </Box>

                        <ScrollArea scrollbars="vertical" style={{ flex: 1 }}>
                            <Box p="2">
                                <Flex direction="column" gap="1">
                                    {loading ? (
                                        <Box p="3"><Text color="gray" size="2">Loading...</Text></Box>
                                    ) : (
                                        docs.map((doc) => (
                                            <Box
                                                key={doc.name}
                                                onClick={() => setSelectedDoc(doc)}
                                                style={{
                                                    padding: '8px 12px',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    backgroundColor: selectedDoc?.name === doc.name ? 'var(--accent-3)' : 'transparent',
                                                    color: selectedDoc?.name === doc.name ? 'var(--accent-11)' : 'var(--gray-11)',
                                                    transition: 'background-color 0.1s'
                                                }}
                                            >
                                                <Flex gap="2" align="center">
                                                    {iconMap[doc.icon] || <FileText size={16} />}
                                                    <Text size="2" weight={selectedDoc?.name === doc.name ? 'medium' : 'regular'}>
                                                        {doc.title}
                                                    </Text>
                                                </Flex>
                                            </Box>
                                        ))
                                    )}
                                </Flex>
                            </Box>
                        </ScrollArea>
                    </Box>

                    {/* Content */}
                    <Box style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <Flex justify="between" align="center" p="4" style={{ borderBottom: '1px solid var(--gray-5)' }}>
                            <Text size="4" weight="bold">{selectedDoc?.title || 'Select a document'}</Text>

                            <Flex gap="2">
                                {selectedDoc && (
                                    <>
                                        <IconButton variant="ghost" color="gray" onClick={printDoc} title="Print / Save as PDF">
                                            <Printer width="20" height="20" />
                                        </IconButton>
                                        <IconButton variant="ghost" color="gray" onClick={downloadDoc} title="Download Markdown">
                                            <Download width="20" height="20" />
                                        </IconButton>
                                        <Box style={{ width: 1, backgroundColor: 'var(--gray-5)', margin: '0 4px' }} />
                                    </>
                                )}
                                <Dialog.Close>
                                    <IconButton variant="ghost" color="gray">
                                        <Cross2Icon width="20" height="20" />
                                    </IconButton>
                                </Dialog.Close>
                            </Flex>
                        </Flex>

                        <ScrollArea scrollbars="vertical" style={{ flex: 1 }}>
                            <Box p="5">
                                {selectedDoc ? (
                                    <div className="prose prose-slate max-w-none">
                                        <style jsx global>{`
                        .prose h1 { font-size: 1.5em; font-weight: 700; margin-bottom: 0.5em; margin-top: 1em; }
                        .prose h2 { font-size: 1.25em; font-weight: 600; margin-bottom: 0.5em; margin-top: 1em; border-bottom: 1px solid #eee; padding-bottom: 0.3em; }
                        .prose h3 { font-size: 1.1em; font-weight: 600; margin-bottom: 0.5em; margin-top: 1em; }
                        .prose p { margin-bottom: 1em; line-height: 1.6; color: #374151; }
                        .prose ul { list-style-type: disc; padding-left: 1.5em; margin-bottom: 1em; }
                        .prose li { margin-bottom: 0.25em; }
                        .prose code { background: #f1f5f9; padding: 2px 4px; borderRadius: 4px; font-size: 0.9em; font-family: monospace; }
                        .prose pre { background: #1e293b; color: #fff; padding: 1em; borderRadius: 8px; overflow-x: auto; margin-bottom: 1em; }
                        .prose pre code { background: transparent; color: inherit; padding: 0; }
                        .prose blockquote { border-left: 4px solid #e2e8f0; padding-left: 1em; color: #64748b; font-style: italic; }
                        .prose a { color: #2563eb; text-decoration: underline; }
                      `}</style>
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                            components={components}
                                        >
                                            {selectedDoc.content}
                                        </ReactMarkdown>
                                    </div>
                                ) : (
                                    <Flex justify="center" align="center" style={{ height: '300px' }}>
                                        <Text color="gray">Select a document from the sidebar to view it.</Text>
                                    </Flex>
                                )}
                            </Box>
                        </ScrollArea>
                    </Box>
                </Flex>
            </Dialog.Content>
        </Dialog.Root>
    )
}
