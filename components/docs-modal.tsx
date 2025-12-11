'use client'

import React, { useEffect, useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Cross2Icon } from '@radix-ui/react-icons'
import { Rocket, Zap, Palette, Share, Settings, FileText, BookOpen } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { ScrollArea } from '@radix-ui/react-scroll-area'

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
}

const iconMap: Record<string, React.ReactNode> = {
    Rocket: <Rocket className="w-4 h-4" />,
    Zap: <Zap className="w-4 h-4" />,
    Palette: <Palette className="w-4 h-4" />,
    Share: <Share className="w-4 h-4" />,
    Settings: <Settings className="w-4 h-4" />,
    FileText: <FileText className="w-4 h-4" />,
}

export default function DocsModal({ open, onOpenChange }: DocsModalProps) {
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

    console.log('DocsModal rendering, open:', open)

    return (
        <Dialog.Root open={open} onOpenChange={onOpenChange}>
            <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 bg-black/50 data-[state=open]:animate-overlayShow z-[9999] backdrop-blur-sm" />
                <Dialog.Content className="fixed left-[50%] top-[50%] max-h-[85vh] w-[90vw] max-w-[1000px] translate-x-[-50%] translate-y-[-50%] rounded-xl bg-white p-0 shadow-[hsl(206_22%_7%_/_35%)_0px_10px_38px_-10px,_hsl(206_22%_7%_/_20%)_0px_10px_20px_-15px] focus:outline-none data-[state=open]:animate-contentShow z-[9999] overflow-hidden flex flex-col md:flex-row h-[80vh]">
                    <Dialog.Title className="sr-only">Documentation</Dialog.Title>
                    <Dialog.Description className="sr-only">
                        Browse user guide and feature documentation.
                    </Dialog.Description>

                    {/* Sidebar */}
                    <div className="w-full md:w-64 bg-gray-50 border-r border-gray-200 flex flex-col">
                        <div className="p-4 border-b border-gray-200 flex items-center gap-2">
                            <BookOpen className="w-5 h-5 text-indigo-600" />
                            <h2 className="font-semibold text-gray-900">Documentation</h2>
                        </div>

                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {loading ? (
                                <div className="p-4 text-sm text-gray-500">Loading guide...</div>
                            ) : (
                                docs.map((doc) => (
                                    <button
                                        key={doc.name}
                                        onClick={() => setSelectedDoc(doc)}
                                        className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors flex items-center gap-2 ${selectedDoc?.name === doc.name
                                            ? 'bg-indigo-50 text-indigo-700 font-medium'
                                            : 'text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        {iconMap[doc.icon] || <FileText className="w-4 h-4" />}
                                        {doc.title}
                                    </button>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 flex flex-col min-w-0 bg-white">
                        <div className="flex items-center justify-between p-4 border-b border-gray-100">
                            <h1 className="text-xl font-bold text-gray-900 truncate">
                                {selectedDoc?.title || 'Documentation'}
                            </h1>
                            <Dialog.Close asChild>
                                <button
                                    className="rounded-full h-[25px] w-[25px] inline-flex items-center justify-center text-gray-500 hover:bg-gray-100 focus:shadow-[0_0_0_2px] focus:shadow-indigo-500 focus:outline-none transition-colors"
                                    aria-label="Close"
                                >
                                    <Cross2Icon />
                                </button>
                            </Dialog.Close>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 md:p-8">
                            {selectedDoc ? (
                                <div className="prose prose-indigo max-w-none prose-headings:font-bold prose-h1:text-2xl prose-h2:text-xl prose-p:text-gray-600 prose-a:text-indigo-600">
                                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                        {selectedDoc.content}
                                    </ReactMarkdown>
                                </div>
                            ) : (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                    Select a document to view
                                </div>
                            )}
                        </div>
                    </div>

                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    )
}
