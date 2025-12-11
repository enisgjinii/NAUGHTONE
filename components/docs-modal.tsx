'use client'

import React, { useEffect, useState } from 'react'
import { Dialog, Flex, Box, Text, IconButton, ScrollArea, TextField, Button } from '@radix-ui/themes'
import { Cross2Icon, MagnifyingGlassIcon, HamburgerMenuIcon } from '@radix-ui/react-icons'
import { Rocket, Zap, Palette, Share, Settings, FileText, BookOpen, Download, Printer, Search, Menu, ChevronRight } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion, AnimatePresence } from 'framer-motion'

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
    const [searchQuery, setSearchQuery] = useState('')
    const [isSidebarOpen, setIsSidebarOpen] = useState(false) // For mobile
    const [isMobile, setIsMobile] = useState(false)

    // Detect mobile
    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768)
        checkMobile()
        window.addEventListener('resize', checkMobile)
        return () => window.removeEventListener('resize', checkMobile)
    }, [])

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

    // Filter docs
    const filteredDocs = docs.filter(doc =>
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.content.toLowerCase().includes(searchQuery.toLowerCase())
    )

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
                style={{
                    padding: 0,
                    height: '85vh',
                    maxHeight: '85vh',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    borderRadius: '16px',
                    boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
                }}
            >
                <Dialog.Title style={{ display: 'none' }}>Documentation</Dialog.Title>
                <Dialog.Description style={{ display: 'none' }}>Project Documentation</Dialog.Description>

                <Flex style={{ flex: 1, minHeight: 0, position: 'relative' }}>

                    {/* Sidebar - Desktop: Always visible, Mobile: Drawer */}
                    <AnimatePresence>
                        {(isSidebarOpen || !isMobile) && (
                            <motion.div
                                initial={isMobile ? { x: '-100%' } : { x: 0 }}
                                animate={{ x: 0 }}
                                exit={isMobile ? { x: '-100%' } : { x: 0 }}
                                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                                style={{
                                    width: isMobile ? '100%' : '280px',
                                    position: isMobile ? 'absolute' : 'relative',
                                    zIndex: 20,
                                    top: 0,
                                    bottom: 0,
                                    borderRight: '1px solid var(--gray-5)',
                                    background: 'var(--gray-2)',
                                    display: 'flex',
                                    flexDirection: 'column'
                                }}
                            >
                                {/* Sidebar Header */}
                                <Box p="4" style={{ borderBottom: '1px solid var(--gray-5)' }}>
                                    <Flex justify="between" align="center" mb="3">
                                        <Flex gap="2" align="center">
                                            <BookOpen size={20} color="var(--accent-9)" />
                                            <Text weight="bold" size="3">Documentation</Text>
                                        </Flex>
                                        {isMobile && (
                                            <IconButton variant="ghost" onClick={() => setIsSidebarOpen(false)}>
                                                <Cross2Icon width="20" height="20" />
                                            </IconButton>
                                        )}
                                    </Flex>
                                    <TextField.Root placeholder="Search docs..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}>
                                        <TextField.Slot>
                                            <MagnifyingGlassIcon height="16" width="16" />
                                        </TextField.Slot>
                                    </TextField.Root>
                                </Box>

                                {/* Doc List */}
                                <ScrollArea scrollbars="vertical" style={{ flex: 1 }}>
                                    <Box p="2">
                                        <Flex direction="column" gap="1">
                                            {loading ? (
                                                <Box p="3"><Text color="gray" size="2">Loading...</Text></Box>
                                            ) : (
                                                filteredDocs.map((doc) => (
                                                    <Box
                                                        key={doc.name}
                                                        onClick={() => {
                                                            setSelectedDoc(doc)
                                                            if (isMobile) setIsSidebarOpen(false)
                                                        }}
                                                        style={{
                                                            padding: '10px 12px',
                                                            borderRadius: '8px',
                                                            cursor: 'pointer',
                                                            backgroundColor: selectedDoc?.name === doc.name ? 'white' : 'transparent',
                                                            color: selectedDoc?.name === doc.name ? 'var(--accent-11)' : 'var(--gray-11)',
                                                            transition: 'all 0.2s',
                                                            boxShadow: selectedDoc?.name === doc.name ? '0 1px 3px rgba(0,0,0,0.05)' : 'none',
                                                            border: selectedDoc?.name === doc.name ? '1px solid var(--gray-4)' : '1px solid transparent'
                                                        }}
                                                    >
                                                        <Flex gap="3" align="center" justify="between">
                                                            <Flex gap="3" align="center">
                                                                <Box style={{ opacity: 0.7 }}>
                                                                    {iconMap[doc.icon] || <FileText size={16} />}
                                                                </Box>
                                                                <Text size="2" weight={selectedDoc?.name === doc.name ? 'medium' : 'regular'}>
                                                                    {doc.title}
                                                                </Text>
                                                            </Flex>
                                                            {selectedDoc?.name === doc.name && <ChevronRight size={14} style={{ opacity: 0.5 }} />}
                                                        </Flex>
                                                    </Box>
                                                ))
                                            )}
                                        </Flex>
                                    </Box>
                                </ScrollArea>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Main Content */}
                    <Box style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: 'white' }}>

                        {/* Mobile Header Bar */}
                        <Flex
                            justify="between"
                            align="center"
                            p="4"
                            style={{
                                borderBottom: '1px solid var(--gray-4)',
                                background: 'rgba(255,255,255,0.8)',
                                backdropFilter: 'blur(10px)',
                                position: 'sticky',
                                top: 0,
                                zIndex: 10
                            }}
                        >
                            <Flex gap="3" align="center" style={{ minWidth: 0 }}>
                                {isMobile && (
                                    <IconButton variant="soft" color="gray" onClick={() => setIsSidebarOpen(true)}>
                                        <HamburgerMenuIcon width="18" height="18" />
                                    </IconButton>
                                )}
                                <Text size="4" weight="bold" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {selectedDoc?.title || 'Select a document'}
                                </Text>
                            </Flex>

                            <Flex gap="1">
                                {selectedDoc && !isMobile && (
                                    <>
                                        <IconButton variant="ghost" color="gray" onClick={printDoc} title="Print / Save as PDF">
                                            <Printer size={18} />
                                        </IconButton>
                                        <IconButton variant="ghost" color="gray" onClick={downloadDoc} title="Download Markdown">
                                            <Download size={18} />
                                        </IconButton>
                                        <Box style={{ width: 1, backgroundColor: 'var(--gray-5)', margin: '0 8px' }} />
                                    </>
                                )}
                                <Dialog.Close>
                                    <IconButton variant="ghost" color="gray" size="2">
                                        <Cross2Icon width="22" height="22" />
                                    </IconButton>
                                </Dialog.Close>
                            </Flex>
                        </Flex>

                        {/* Document Content */}
                        <ScrollArea scrollbars="vertical" style={{ flex: 1 }}>
                            <Box p="5" style={{ maxWidth: '800px', margin: '0 auto', width: '100%' }}>
                                {selectedDoc ? (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="prose prose-slate max-w-none"
                                    >
                                        <style jsx global>{`
                        .prose h1 { font-family: 'Montserrat', sans-serif; font-size: 1.8em; font-weight: 800; margin-bottom: 0.8em; margin-top: 0.5em; letter-spacing: -0.02em; line-height: 1.2; }
                        .prose h2 { font-family: 'Montserrat', sans-serif; font-size: 1.4em; font-weight: 700; margin-bottom: 0.6em; margin-top: 1.5em; border-bottom: 1px solid #eee; padding-bottom: 0.3em; letter-spacing: -0.01em; line-height: 1.3; }
                        .prose h3 { font-family: 'Montserrat', sans-serif; font-size: 1.2em; font-weight: 600; margin-bottom: 0.5em; margin-top: 1.2em; line-height: 1.4; }
                        .prose p { margin-bottom: 1.2em; line-height: 1.7; color: #374151; font-size: 15px; overflow-wrap: break-word; }
                        .prose ul { list-style-type: disc; padding-left: 1.5em; margin-bottom: 1.2em; }
                        .prose li { margin-bottom: 0.4em; overflow-wrap: break-word; }
                        .prose code { background: #f1f5f9; padding: 2px 5px; borderRadius: 4px; font-size: 0.9em; font-family: monospace; color: #0f172a; border: 1px solid #e2e8f0; overflow-wrap: break-word; word-break: break-all; }
                        .prose pre { background: #1e293b; color: #e2e8f0; padding: 1.2em; borderRadius: 12px; overflow-x: auto; margin-bottom: 1.5em; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); max-width: 100%; }
                        .prose pre code { background: transparent; color: inherit; padding: 0; border: none; word-break: normal; overflow-wrap: normal; white-space: pre; }
                        .prose blockquote { border-left: 4px solid #3b82f6; padding-left: 1.2em; margin-left: 0; margin-right: 0; color: #475569; font-style: italic; background: #f8fafc; padding: 1em; border-radius: 0 8px 8px 0; }
                        .prose a { color: #2563eb; text-decoration: none; border-bottom: 1px solid transparent; transition: border-color 0.2s; overflow-wrap: break-word; }
                        .prose a:hover { border-bottom-color: #2563eb; }
                        .prose img { max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); margin: 1.5em 0; display: block; }
                      `}</style>
                                        <ReactMarkdown
                                            remarkPlugins={[remarkGfm]}
                                            components={components}
                                        >
                                            {selectedDoc.content}
                                        </ReactMarkdown>
                                    </motion.div>
                                ) : (
                                    <Flex justify="center" align="center" style={{ height: '300px', flexDirection: 'column', opacity: 0.5 }}>
                                        <FileText size={48} strokeWidth={1} style={{ marginBottom: '16px' }} />
                                        <Text color="gray">Select a document to get started</Text>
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
