"use client"

import { useState } from "react"
import BabylonViewer from "./babylon-viewer"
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
  dimensions: string
  category: string
}

const PRODUCTS: Product[] = [
  { id: 1, name: "Model 1", dimensions: "Complete furniture set", category: "High" },
  { id: 2, name: "Model 2", dimensions: "Complete furniture set", category: "High" },
  { id: 3, name: "Rhyme Single", dimensions: "w1400 d1400 h1350 (mm)", category: "High" },
  { id: 4, name: "Rhyme End A", dimensions: "w1400 d1400 h1350 (mm)", category: "High" },
  { id: 5, name: "Rhyme End B", dimensions: "w1400 d1400 h1350 (mm)", category: "High" },
  { id: 6, name: "Rhyme Middle", dimensions: "w1400 d1400 h1350 (mm)", category: "High" },
  { id: 7, name: "Rhyme Low Single", dimensions: "w1400 d1400 h850 (mm)", category: "Low" },
  { id: 8, name: "Rhyme Low End A", dimensions: "w1400 d1400 h850 (mm)", category: "Low" },
  { id: 9, name: "Rhyme Low End B", dimensions: "w1400 d1400 h850 (mm)", category: "Low" },
  { id: 10, name: "Rhyme Low Middle", dimensions: "w1400 d1400 h850 (mm)", category: "Low" },
]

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

export default function ProductCatalog({ onSelect }: { onSelect?: (id: number) => void }) {
  const [selectedCategory, setSelectedCategory] = useState("All")

  const categories = ["All", "Low", "High", "Bench"]

  const filteredProducts = PRODUCTS.filter((p) => {
    if (selectedCategory !== "All" && p.category !== selectedCategory) return false
    return true
  })

  return (
    <Box
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "visible",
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

        <Flex direction="column" gap="2">
          <Text size="1" weight="medium" style={{ color: '#666' }}>Category</Text>
          <Select.Root value={selectedCategory} onValueChange={setSelectedCategory}>
            <Select.Trigger
              style={{
                width: '100%',
                borderRadius: '4px',
                border: '1px solid #d0d0d0',
                padding: '8px 12px',
                fontSize: '14px'
              }}
            />
            <Select.Content>
              {categories.map((c) => (
                <Select.Item key={c} value={c}>
                  {c}
                </Select.Item>
              ))}
            </Select.Content>
          </Select.Root>
        </Flex>
      </Box>

      {/* Products Grid (2 columns for right sidebar) */}
      <Box
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px'
        }}
      >
        <Grid
          columns="2"
          gap="3"
          style={{
            gridTemplateColumns: 'repeat(2, 1fr)',
          }}
        >
          {filteredProducts.map((product) => (
            <Card
              key={product.id}
              style={{
                cursor: "pointer",
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minWidth: 0,
                overflow: 'hidden',
                border: '1px solid #d0d0d0',
                borderRadius: '4px',
                padding: 0,
                backgroundColor: 'white',
                transition: 'box-shadow 0.2s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.1)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.boxShadow = 'none';
              }}
              onClick={() => {
                // For Model 1 and Model 2, set the active model for adding instances
                if (product.id === 1 || product.id === 2) {
                  console.log('Model selected for adding:', product.id);
                  onSelect ? onSelect(product.id) : console.log('Model selected:', product.id);
                } else {
                  // For other products, use the default behavior
                  console.log('Product selected for viewing:', product.id);
                  onSelect ? onSelect(product.id) : console.log('Product selected:', product);
                }
              }}
            >
              <Box style={{ width: '100%', minHeight: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ProductSketch variant={product.name} />
              </Box>
              <Box p="2" style={{ borderTop: '1px solid #d0d0d0' }}>
                <Text size="1" weight="medium" mb="1" as="div">{product.name}</Text>
                <Text size="1" style={{ color: '#666' }} as="div">{product.dimensions}</Text>
              </Box>
            </Card>
          ))}
        </Grid>
      </Box>
    </Box>
  )
}