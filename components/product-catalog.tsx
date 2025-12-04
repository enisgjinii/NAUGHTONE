"use client"

import { useState, useEffect } from "react"
import {
  Box,
  Text,
  Flex,
  Card,
  Grid,
  Select
} from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';

interface Product {
  id: number
  name: string
  file: string
}

function ProductSketch({ variant }: { variant: string }) {
  const isLow = variant.includes("Low")
  const isEnd = variant.includes("End")
  const isMiddle = variant.includes("Middle")

  return (
    <Box
      style={{
        width: "100%",
        height: "100px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: '#f5f5f5'
      }}
    >
      <svg width="80" height="60" viewBox="0 0 80 60" fill="none" stroke="#333" strokeWidth="1">
        {/* Base cushion */}
        <path
          d={
            isMiddle
              ? "M10 45 L10 35 Q10 30 15 30 L65 30 Q70 30 70 35 L70 45 Q70 50 65 50 L15 50 Q10 50 10 45"
              : isEnd
                ? "M15 45 L15 35 Q15 30 20 30 L65 25 Q70 25 70 30 L70 45 Q70 50 65 50 L20 50 Q15 50 15 45"
                : "M10 45 L10 35 Q10 30 15 30 L65 30 Q70 30 70 35 L70 45 Q70 50 65 50 L15 50 Q10 50 10 45"
          }
        />
        {/* Back rest */}
        <path
          d={
            isLow
              ? "M15 30 L15 20 Q15 15 20 15 L55 15 Q60 15 60 20 L60 30"
              : "M15 30 L15 12 Q15 8 20 8 L55 8 Q60 8 60 12 L60 30"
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
        height: '100px',
        objectFit: 'cover',
        borderRadius: '4px'
      }}
    />
  )
}

export default function ProductCatalog({ onSelect, counts, onAddInstance, onRemoveInstance, selectedId }: { onSelect?: (id: number) => void, counts?: Record<number, number>, onAddInstance?: (id: number) => void, onRemoveInstance?: (id: number) => void, selectedId?: number | null }) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [search, setSearch] = useState("")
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

  const categories = ["All"]

  const filteredProducts = products.filter((p) => {
    if (search.trim().length && !p.name.toLowerCase().includes(search.trim().toLowerCase())) return false
    return true
  })

  return (
    <Box
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
        height: "100%",
        overflow: "hidden",
      }}
    >
      {/* Filter Section */}
      <Box p="3" style={{ borderBottom: '1px solid #d0d0d0' }}>
        <Text
          size="2"
          weight="medium"
          mb="3"
          as="div"
        >
          Filter
        </Text>

        <Flex direction="column" gap="2" style={{ marginTop: 8 }}>
          <Text size="1" weight="medium" style={{ color: '#666' }}>Search</Text>
          {mounted && (
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search models..."
              style={{
                width: '100%',
                borderRadius: 4,
                border: '1px solid #d0d0d0',
                padding: '10px 12px',
                fontSize: 16, /* Prevents iOS zoom on focus */
                WebkitAppearance: 'none',
                appearance: 'none'
              }}
            />
          )}
        </Flex>
      </Box>

      {/* Products Grid (2 columns for right sidebar) */}
      <Box
        className="product-grid-wrapper"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px',
          minHeight: 0
        }}
      >
        {loading ? (
          <Box style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '200px' }}>
            <Text>Loading models...</Text>
          </Box>
        ) : (
          <Box className="product-grid">
            {filteredProducts.map((product) => (
              <Card
                key={product.id}
                className="product-card"
                style={{
                  cursor: "pointer",
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: 0,
                  overflow: 'hidden',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: selectedId === product.id ? '#4c8bf5' : '#d0d0d0',
                  borderRadius: '4px',
                  padding: 0,
                  backgroundColor: 'white',
                  transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
                  boxShadow: selectedId === product.id ? '0 8px 16px rgba(0,0,0,0.12)' : 'none'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.boxShadow = selectedId === product.id ? '0 8px 16px rgba(0,0,0,0.12)' : 'none';
                }}
                onClick={() => {
                  console.log('Product clicked:', product.id, product.name);
                  if (onSelect) {
                    onSelect(product.id);
                  }
                }}
              >
                <Box style={{ width: '100%', minHeight: '80px', maxHeight: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <ProductThumbnail productId={product.id} />
                </Box>
                <Box p="2" style={{ borderTop: '1px solid #d0d0d0' }}>
                  <Text size="1" weight="medium" mb="1" as="div" style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    fontSize: '13px'
                  }}>{product.name}</Text>
                  <Flex gap="2" align="center" style={{ marginTop: 6, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <div style={{ color: '#666', fontSize: 11 }}>×{counts?.[product.id] ?? 0}</div>
                    <Flex gap="1">
                      <button
                        onClick={(e) => { e.stopPropagation(); onRemoveInstance?.(product.id) }}
                        style={{
                          border: '1px solid #d0d0d0',
                          background: 'white',
                          borderRadius: 4,
                          height: 28,
                          width: 28,
                          minWidth: 28,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 14
                        }}
                      >-</button>
                      <button
                        onClick={(e) => { e.stopPropagation(); onAddInstance?.(product.id) }}
                        style={{
                          border: '1px solid #d0d0d0',
                          background: 'white',
                          borderRadius: 4,
                          height: 28,
                          width: 28,
                          minWidth: 28,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 14
                        }}
                      >+</button>
                    </Flex>
                  </Flex>
                </Box>
              </Card>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}