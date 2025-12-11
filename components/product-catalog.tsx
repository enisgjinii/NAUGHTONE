'use client'

import { useState, useEffect } from 'react'
import { Box, Text, Flex, Card, Grid, Select } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'

interface Product {
  id: number
  name: string
  dimensions: string
  file: string
}

function ProductSketch({ variant }: { variant: string }) {
  const isLow = variant.includes('Low')
  const isEnd = variant.includes('End')
  const isMiddle = variant.includes('Middle')

  return (
    <Box
      style={{
        width: '100%',
        height: '100px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f5f5f5',
      }}
    >
      <svg width="80" height="60" viewBox="0 0 80 60" fill="none" stroke="#333" strokeWidth="1">
        {/* Base cushion */}
        <path
          d={
            isMiddle
              ? 'M10 45 L10 35 Q10 30 15 30 L65 30 Q70 30 70 35 L70 45 Q70 50 65 50 L15 50 Q10 50 10 45'
              : isEnd
                ? 'M15 45 L15 35 Q15 30 20 30 L65 25 Q70 25 70 30 L70 45 Q70 50 65 50 L20 50 Q15 50 15 45'
                : 'M10 45 L10 35 Q10 30 15 30 L65 30 Q70 30 70 35 L70 45 Q70 50 65 50 L15 50 Q10 50 10 45'
          }
        />
        {/* Back rest */}
        <path
          d={
            isLow
              ? 'M15 30 L15 20 Q15 15 20 15 L55 15 Q60 15 60 20 L60 30'
              : 'M15 30 L15 12 Q15 8 20 8 L55 8 Q60 8 60 12 L60 30'
          }
        />
        {/* Side detail for End variants */}
        {isEnd && <path d="M65 25 Q72 20 70 15" />}
      </svg>
    </Box>
  )
}

function ProductThumbnail({ productId }: { productId: number }) {
  return (
    <img
      src={`/thumbnails/MODEL_${productId}.png`}
      alt={`Model ${productId}`}
      style={{
        width: '100%',
        height: '140px',
        objectFit: 'contain',
        display: 'block',
        padding: '10px',
        transition: 'transform 0.2s ease',
      }}
    />
  )
}

export default function ProductCatalog({
  onSelect,
  counts,
  onAddInstance,
  onRemoveInstance,
  selectedId,
}: {
  onSelect?: (id: number) => void
  counts?: Record<number, number>
  onAddInstance?: (id: number) => void
  onRemoveInstance?: (id: number) => void
  selectedId?: number | null
}) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch('/api/models')
        if (response.ok) {
          const data = await response.json()
          setProducts(data)
        } else {
          console.error('Failed to fetch models')
        }
      } catch (error) {
        console.error('Error fetching models:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchProducts()
  }, [])

  const categories = ['All']

  const filteredProducts = products.filter(p => {
    if (search.trim().length && !p.name.toLowerCase().includes(search.trim().toLowerCase()))
      return false
    return true
  })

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
          <Box
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              height: '200px',
            }}
          >
            <Text style={{ color: '#999', fontSize: '14px' }}>Loading models...</Text>
          </Box>
        ) : (
          <Box className="product-grid">
            {filteredProducts.map(product => (
              <Box
                key={product.id}
                className="product-card"
                style={{
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: 0,
                  overflow: 'hidden',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: selectedId === product.id ? '#3b82f6' : '#e5e5e5',
                  borderRadius: '8px',
                  padding: 0,
                  backgroundColor: '#f8f8f8',
                  transition: 'all 0.2s ease',
                  boxShadow:
                    selectedId === product.id ? '0 2px 8px rgba(59, 130, 246, 0.15)' : 'none',
                }}
                onClick={() => {
                  console.log('Product clicked:', product.id, product.name)
                  if (onSelect) {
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
                <Box
                  style={{
                    width: '100%',
                    backgroundColor: '#f8f8f8',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    overflow: 'hidden',
                    aspectRatio: '1',
                    minHeight: '100px',
                  }}
                >
                  <ProductThumbnail productId={product.id} />
                </Box>
                <Box p="2" style={{ backgroundColor: 'white' }}>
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
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}
