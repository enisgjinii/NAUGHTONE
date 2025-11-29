"use client"

import { Box, Grid, Card, CardContent, Typography, TextField, Chip, Stack, IconButton, InputAdornment } from "@mui/material"
import { Search, Clear } from "@mui/icons-material"
import { useState } from "react"
import BabylonViewer from "./babylon-viewer"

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
      sx={{
        width: "100%",
        height: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#fafafa",
        border: "1px solid #e8e8e8",
      }}
    >
      <svg width="80" height="60" viewBox="0 0 80 60" fill="none" stroke="#999" strokeWidth="1">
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
      sx={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: "#fff",
      }}
    >
      {/* Filter Section */}
      <Box sx={{ p: 3 }}>
        <Typography
          sx={{
            fontSize: "24px",
            fontWeight: 400,
            mb: 3,
            color: "#000",
          }}
        >
          Filter
        </Typography>

        <Stack direction="row" spacing={2} alignItems="center">
          <TextField
            size="small"
            placeholder="Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            sx={{ flex: 1, maxWidth: 320 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: searchQuery ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearchQuery("") }>
                    <Clear fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            }}
          />
        </Stack>

        <Box sx={{ mt: 2 }}>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Chip
              label="All"
              size="small"
              color={selectedCategory === 'All' ? 'primary' : 'default'}
              onClick={() => setSelectedCategory('All')}
            />
            {categories.map((c) => (
              <Chip
                key={c}
                label={c}
                size="small"
                color={selectedCategory === c ? 'primary' : 'default'}
                onClick={() => setSelectedCategory(c)}
              />
            ))}
          </Stack>
        </Box>
      </Box>

      {/* Products Grid (3 columns enforced for right sidebar) */}
      <Box sx={{ flex: 1, overflowY: "auto", px: 2, pb: 2 }}>
        <Box
          sx={{
            display: 'grid',
            // enforce 3 columns but keep a sensible minimum so cards don't become extremely narrow
            gridTemplateColumns: 'repeat(3, minmax(120px, 1fr))',
            gap: 12,
            alignItems: 'stretch',
          }}
        >
          {filteredProducts.map((product) => (
            <Card
              key={product.id}
              sx={{
                cursor: "pointer",
                transition: "all 0.2s",
                boxShadow: "none",
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                minWidth: 0,
                overflow: 'hidden',
                "&:hover": {
                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                },
                border: "1px solid #e0e0e0",
                borderRadius: 0,
                p: 0,
              }}
            >
              <Box sx={{ width: '100%', minHeight: 120, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#fafafa' }}>
                <ProductSketch variant={product.name} />
              </Box>
              <CardContent sx={{ p: 1.5, pt: 1 }}>
                <Typography sx={{ fontSize: "14px", fontWeight: 600, color: "#000", mb: 0.25 }}>{product.name}</Typography>
                <Typography sx={{ fontSize: "12px", color: "#888", lineHeight: 1.4 }}>{product.dimensions}</Typography>
              </CardContent>
            </Card>
          ))}
        </Box>
      </Box>
    </Box>
  )
}
