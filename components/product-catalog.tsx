"use client"

import {
  Box,
  Paper,
  TextField,
  MenuItem,
  Select,
  FormControl,
  FormLabel,
  Grid,
  Card,
  CardContent,
  CardMedia,
  Typography,
} from "@mui/material"
import { useState } from "react"

interface Product {
  id: string
  name: string
  image: string
  dimensions: string
  category: string
}

const PRODUCTS: Product[] = [
  {
    id: 1,
    name: "Rhyme Single",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h1350 (mm)",
    category: "Seating",
  },
  {
    id: 2,
    name: "Rhyme End A",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h1350 (mm)",
    category: "Seating",
  },
  {
    id: 3,
    name: "Rhyme End B",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h1350 (mm)",
    category: "Seating",
  },
  {
    id: 4,
    name: "Rhyme Middle",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h1350 (mm)",
    category: "Seating",
  },
  {
    id: 5,
    name: "Rhyme Low Single",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h850 (mm)",
    category: "Seating",
  },
  {
    id: 6,
    name: "Rhyme Low End A",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h850 (mm)",
    category: "Seating",
  },
  {
    id: 7,
    name: "Rhyme Low End B",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h850 (mm)",
    category: "Seating",
  },
  {
    id: 8,
    name: "Rhyme Low Middle",
    image: "/modern-chair.png",
    dimensions: "w1400 d1400 h850 (mm)",
    category: "Seating",
  },
]

export default function ProductCatalog() {
  const [category, setCategory] = useState("All")
  const [width, setWidth] = useState("")
  const [height, setHeight] = useState("")
  const [depth, setDepth] = useState("")

  return (
    <Paper
      sx={{
        width: 340,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        backgroundColor: "#fff",
        borderLeft: "1px solid #e0e0e0",
      }}
    >
      {/* Filter Section */}
      <Box sx={{ p: 3, borderBottom: "1px solid #e0e0e0" }}>
        <Typography
          sx={{
            fontSize: "18px",
            fontWeight: 600,
            mb: 2,
            color: "#000",
          }}
        >
          Filter
        </Typography>

        <FormControl fullWidth size="small">
          <FormLabel
            sx={{
              fontSize: "12px",
              color: "#666",
              mb: 1,
              fontWeight: 500,
              textTransform: "uppercase",
            }}
          >
            Category
          </FormLabel>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            sx={{
              backgroundColor: "#f9f9f9",
              fontSize: "13px",
              "& .MuiOutlinedInput-notchedOutline": {
                borderColor: "#ddd",
              },
            }}
          >
            <MenuItem value="All">All</MenuItem>
            <MenuItem value="Seating">Seating</MenuItem>
            <MenuItem value="Tables">Tables</MenuItem>
            <MenuItem value="Storage">Storage</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Products Grid */}
      <Box sx={{ flex: 1, overflowY: "auto", p: 2 }}>
        <Grid container spacing={2}>
          {PRODUCTS.map((product) => (
            <Grid item xs={6} key={product.id}>
              <Card
                sx={{
                  cursor: "pointer",
                  transition: "all 0.2s",
                  "&:hover": {
                    boxShadow: 2,
                    transform: "translateY(-4px)",
                  },
                  border: "1px solid #e0e0e0",
                }}
              >
                <CardMedia
                  component="img"
                  height="140"
                  image={product.image}
                  alt={product.name}
                  sx={{
                    backgroundColor: "#f5f5f5",
                    p: 2,
                  }}
                />
                <CardContent sx={{ p: 1.5 }}>
                  <Typography
                    sx={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "#000",
                      mb: 0.5,
                    }}
                  >
                    {product.name}
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: "11px",
                      color: "#999",
                      lineHeight: 1.4,
                    }}
                  >
                    {product.dimensions}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>

      {/* Footer - Dimensions */}
      <Box
        sx={{
          p: 2,
          borderTop: "1px solid #e0e0e0",
          backgroundColor: "#f9f9f9",
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            mb: 1,
            fontSize: "12px",
            color: "#666",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box sx={{ fontSize: "14px" }}>📐</Box>
            <Typography sx={{ fontSize: "12px" }}>Total size of design</Typography>
          </Box>
        </Box>

        <Box sx={{ display: "flex", gap: 1 }}>
          <TextField
            size="small"
            placeholder="Width"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                fontSize: "12px",
              },
            }}
          />
          <TextField
            size="small"
            placeholder="Height"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                fontSize: "12px",
              },
            }}
          />
          <TextField
            size="small"
            placeholder="Depth"
            value={depth}
            onChange={(e) => setDepth(e.target.value)}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                fontSize: "12px",
              },
            }}
          />
        </Box>
      </Box>
    </Paper>
  )
}
