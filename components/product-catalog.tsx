"use client"

import { useState } from "react"
import BabylonViewer from "./babylon-viewer"
import { 
  Box, 
  Text, 
  TextField, 
  Button, 
  Flex,
  Card,
  Grid
} from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';

interface Product {
  id: number
  name: string
  dimensions: string
  category: string
}

const PRODUCTS: Product[] = [
  { id: 1, name: "Rhyme Single", dimensions: "w1400 d1400 h1350 (mm)", category: "Seating" },
  { id: 2, name: "Rhyme End A", dimensions: "w1400 d1400 h1350 (mm)", category: "Seating" },
  { id: 3, name: "Rhyme End B", dimensions: "w1400 d1400 h1350 (mm)", category: "Seating" },
  { id: 4, name: "Rhyme Middle", dimensions: "w1400 d1400 h1350 (mm)", category: "Seating" },
  { id: 5, name: "Rhyme Low Single", dimensions: "w1400 d1400 h850 (mm)", category: "Seating" },
  { id: 6, name: "Rhyme Low End A", dimensions: "w1400 d1400 h850 (mm)", category: "Seating" },
  { id: 7, name: "Rhyme Low End B", dimensions: "w1400 d1400 h850 (mm)", category: "Seating" },
  { id: 8, name: "Rhyme Low Middle", dimensions: "w1400 d1400 h850 (mm)", category: "Seating" },
  { id: 9, name: "P4-Models", dimensions: "3D Model", category: "3D Models" },
]

function ProductSketch({ variant }: { variant: string }) {
  if (variant === "P4-Models") {
    return (
      <BabylonViewer
        modelPath="/EnisGjini/P4-Models.glb"
        width={200}
        height={100}
      />
    )
  }

  const isLow = variant.includes("Low")
  const isEnd = variant.includes("End")
  const isMiddle = variant.includes("Middle")

  return (
    <Box
      style={{
        width: "100%",
        height: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "white",
        border: "1px solid black",
      }}
    >
      <svg width="80" height="60" viewBox="0 0 80 60" fill="none" stroke="black" strokeWidth="1">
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

export default function ProductCatalog() {
  const [selectedCategory, setSelectedCategory] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")

  const categories = Array.from(new Set(PRODUCTS.map((p) => p.category))).filter(Boolean)

  const filteredProducts = PRODUCTS.filter((p) => {
    if (selectedCategory !== "All" && p.category !== selectedCategory) return false
    if (searchQuery.trim() !== "" && !p.name.toLowerCase().includes(searchQuery.toLowerCase())) return false
    return true
  })

  return (
    <Box
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: "white",
      }}
    >
      {/* Filter Section */}
      <Box style={{ padding: 24 }}>
        <Text
          style={{
            fontSize: "24px",
            fontWeight: 400,
            marginBottom: 24,
            color: "black",
          }}
          as="div"
        >
          Filter
        </Text>

        <Flex gap="2" align="center">
          <TextField.Root
            size="2"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ 
              flex: 1, 
              maxWidth: 320,
              border: "1px solid black",
              borderRadius: 0,
            }}
          />
          {searchQuery && (
            <Button 
              size="2" 
              variant="soft" 
              onClick={() => setSearchQuery("")}
              style={{ 
                marginLeft: 8,
                backgroundColor: "black",
                color: "white",
                border: "1px solid black",
                borderRadius: 0,
              }}
            >
              Clear
            </Button>
          )}
        </Flex>

        <Box style={{ marginTop: 16 }}>
          <Flex gap="2" wrap="wrap">
            <Button
              variant={selectedCategory === 'All' ? 'solid' : 'outline'}
              size="2"
              onClick={() => setSelectedCategory('All')}
              style={{
                backgroundColor: selectedCategory === 'All' ? 'black' : 'white',
                color: selectedCategory === 'All' ? 'white' : 'black',
                border: "1px solid black",
                borderRadius: 0,
              }}
            >
              All
            </Button>
            {categories.map((c) => (
              <Button
                key={c}
                variant={selectedCategory === c ? 'solid' : 'outline'}
                size="2"
                onClick={() => setSelectedCategory(c)}
                style={{
                  backgroundColor: selectedCategory === c ? 'black' : 'white',
                  color: selectedCategory === c ? 'white' : 'black',
                  border: "1px solid black",
                  borderRadius: 0,
                }}
              >
                {c}
              </Button>
            ))}
          </Flex>
        </Box>
      </Box>

      {/* Products Grid (3 columns enforced for right sidebar) */}
      <Box style={{ flex: 1, overflowY: "auto", padding: "0 16px 16px 16px" }}>
        <Grid
          columns="3"
          gap="4"
          style={{
            gridTemplateColumns: 'repeat(3, minmax(120px, 1fr))',
          }}
        >
          {filteredProducts.map((product) => (
            <Card
              key={product.id}
              style={{
                cursor: "pointer",
                transition: "all 0.2s",
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minWidth: 0,
                overflow: 'hidden',
                border: "1px solid black",
                borderRadius: 0,
              }}
              onClick={() => console.log('Product selected:', product)}
            >
              <Box style={{ width: '100%', minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'white' }}>
                <ProductSketch variant={product.name} />
              </Box>
              <Box style={{ padding: 12 }}>
                <Text style={{ fontSize: "14px", fontWeight: 600, color: "black", marginBottom: 4 }}>{product.name}</Text>
                <Text style={{ fontSize: "12px", color: "black", lineHeight: 1.4 }}>{product.dimensions}</Text>
              </Box>
            </Card>
          ))}
        </Grid>
      </Box>
    </Box>
  )
}