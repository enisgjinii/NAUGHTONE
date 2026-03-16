'use client'

import { useState, useEffect } from 'react'
import { Box, Text, Flex } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { ProductGridSkeleton } from '@/components/ui/skeleton'
import dynamic from 'next/dynamic'

// Dynamic import to avoid SSR issues with Babylon.js
const ModelThumbnail = dynamic(() => import('./model-thumbnail'), {
  ssr: false,
  loading: () => (
    <Box
      style={{
        width: '100%',
        aspectRatio: '1',
        backgroundColor: '#f8f8f8',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#bbb"
        strokeWidth="1.5"
      >
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    </Box>
  ),
})

interface Product {
  id: number
  name: string
  dimensions: string
  file: string
  line: 'product1' | 'product2'
  thumbnail?: string | null
  freeRotation?: boolean
}

export default function ProductCatalog({
  onSelect,
  selectedId,
  products = [],
  loading = false,
  disabled = false,
}: {
  onSelect?: (id: number) => void
  selectedId?: number | null
  products?: Product[]
  loading?: boolean
  disabled?: boolean
}) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  return (
    <Box
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#fafafa',
      }}
    >
      {/* Filter Section */}
      <Box p="4" style={{ borderBottom: '1px solid #e0e0e0', background: '#fff', flexShrink: 0 }}>
        <Text
          size="2"
          weight="medium"
          mb="2"
          as="div"
          style={{
            fontSize: '13px',
            color: '#666',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          Filter
        </Text>

        <Flex direction="column" gap="2" style={{ marginTop: 6 }}>
          <Text
            size="2"
            weight="medium"
            style={{ color: '#333', marginBottom: '4px', fontSize: '12px' }}
          >
            Category
          </Text>
          {mounted && (
            <select
              style={{
                width: '100%',
                borderRadius: 6,
                border: '1px solid #d0d0d0',
                padding: '10px 12px',
                fontSize: 14,
                backgroundColor: 'white',
                WebkitAppearance: 'none',
                appearance: 'none',
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 10 10'%3E%3Cpath fill='%23666' d='M5 7L1 3h8z'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 10px center',
                paddingRight: '32px',
                cursor: 'pointer',
              }}
            >
              <option>All</option>
            </select>
          )}
        </Flex>
      </Box>

      {/* Products Grid (2 columns for right sidebar) */}
      <Box
        className="product-grid-wrapper"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          minHeight: 0,
          backgroundColor: '#fafafa',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {loading ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <Box className="product-grid">
            {products.map(product => (
              <Box
                key={product.id}
                className="product-card"
                style={{
                  position: 'relative',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: 0,
                  overflow: 'hidden',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: selectedId === product.id ? '#3b82f6' : '#e5e5e5',
                  borderRadius: '8px',
                  padding: 0,
                  backgroundColor: '#ffffff',
                  transition: 'all 0.2s ease',
                  boxShadow:
                    selectedId === product.id ? '0 2px 8px rgba(59, 130, 246, 0.15)' : 'none',
                  opacity: disabled ? 0.55 : 1,
                }}
                onClick={() => {
                  if (!disabled && onSelect) {
                    onSelect(product.id)
                  }
                }}
                onMouseEnter={e => {
                  if (selectedId !== product.id) {
                    e.currentTarget.style.borderColor = '#d0d0d0'
                  }
                }}
                onMouseLeave={e => {
                  if (selectedId !== product.id) {
                    e.currentTarget.style.borderColor = '#e5e5e5'
                  }
                }}
              >
                {product.freeRotation && (
                  <Box
                    style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      zIndex: 2,
                      borderRadius: '999px',
                      padding: '5px 10px',
                      backgroundColor: 'rgba(37, 99, 235, 0.95)',
                      color: 'white',
                      fontSize: '10px',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                      boxShadow: '0 6px 18px rgba(37, 99, 235, 0.25)',
                    }}
                  >
                    Free Rotate
                  </Box>
                )}
                {/* 3D Model Thumbnail */}
                {product.thumbnail ? (
                  <Box
                    style={{
                      width: '100%',
                      aspectRatio: '1',
                      backgroundColor: selectedId === product.id ? '#e8f0fe' : '#f8f8f8',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={product.thumbnail}
                      alt={`${product.name} thumbnail`}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </Box>
                ) : (
                  <ModelThumbnail
                    modelPath={product.file}
                    size={120}
                    selected={selectedId === product.id}
                    fallbackIcon={
                      <svg
                        width="40"
                        height="40"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={selectedId === product.id ? '#3b82f6' : '#bbb'}
                        strokeWidth="1.5"
                      >
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                        <line x1="12" y1="22.08" x2="12" y2="12" />
                      </svg>
                    }
                  />
                )}
                <Box p="3" style={{ backgroundColor: 'white' }}>
                  <Text
                    size="2"
                    weight="medium"
                    as="div"
                    style={{
                      fontSize: '13px',
                      lineHeight: '1.3',
                      marginBottom: '2px',
                      color: '#1a1a1a',
                    }}
                  >
                    {product.name}
                  </Text>
                  {product.dimensions && (
                    <Text
                      size="1"
                      as="div"
                      style={{
                        color: '#888',
                        fontSize: '11px',
                        lineHeight: '1.3',
                      }}
                    >
                      {product.dimensions}
                    </Text>
                  )}
                  {product.freeRotation && (
                    <Text
                      size="1"
                      as="div"
                      style={{
                        color: '#2563eb',
                        fontSize: '11px',
                        fontWeight: 600,
                        marginTop: '6px',
                      }}
                    >
                      Arbitrary-angle rotation supported
                    </Text>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}
