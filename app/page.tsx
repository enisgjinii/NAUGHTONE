"use client"

import { Box, Typography, IconButton } from "@mui/material"
import { CameraAlt, Image, Download, Settings, Share, GridView, Menu, Undo } from "@mui/icons-material"
import ProductCatalog from "@/components/product-catalog"
import { useState } from "react"

export default function Page() {
  const [activeTab, setActiveTab] = useState(0)
  const [selectedProducts, setSelectedProducts] = useState([
    { id: 1, name: "Rhyme End A" },
    { id: 2, name: "Rhyme End B" },
  ])

  // Calculated dimensions based on selected products
  const dimensions = {
    width: 2664,
    height: 1350,
    depth: 1926,
  }

  return (
    <Box sx={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* Left Sidebar - Action Buttons */}
      <Box
        sx={{
          position: "fixed",
          left: 16,
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          flexDirection: "column",
          gap: 1,
          zIndex: 10,
        }}
      >
        {[
          { icon: <Undo fontSize="small" />, label: "Undo" },
          { icon: <GridView fontSize="small" />, label: "Grid" },
          { icon: <CameraAlt fontSize="small" />, label: "Camera" },
          { icon: <Image fontSize="small" />, label: "Image" },
          { icon: <Download fontSize="small" />, label: "Download" },
        ].map((item, index) => (
          <IconButton
            key={index}
            sx={{
              width: 40,
              height: 40,
              backgroundColor: "#1a1a1a",
              color: "#fff",
              borderRadius: "8px",
              "&:hover": {
                backgroundColor: "#333",
              },
            }}
          >
            {item.icon}
          </IconButton>
        ))}
      </Box>

      {/* Main Content Area */}
      <Box sx={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {/* Top Header with Logo */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            px: 3,
            py: 2,
            backgroundColor: "#fff",
          }}
        >
          <Box sx={{ display: "flex", flexDirection: "column" }}>
            <Typography
              sx={{
                fontSize: "28px",
                fontWeight: 700,
                color: "#000",
                lineHeight: 1,
                letterSpacing: "-1px",
              }}
            >
              O/I
            </Typography>
            <Typography
              sx={{
                fontSize: "12px",
                color: "#000",
                fontWeight: 500,
                letterSpacing: "0.5px",
              }}
            >
              NaughtOne
            </Typography>
          </Box>
        </Box>

        {/* Canvas Area */}
        <Box
          sx={{
            flex: 1,
            backgroundColor: "#e8e8e8",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Furniture Display with Dimensions */}
          <Box
            sx={{
              position: "relative",
              display: "flex",
              alignItems: "flex-end",
            }}
          >
            {/* Height dimension line (left) */}
            <Box
              sx={{
                position: "absolute",
                left: -60,
                top: "10%",
                height: "60%",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <Box
                sx={{
                  width: 1,
                  flex: 1,
                  backgroundColor: "#666",
                }}
              />
              <Typography
                sx={{
                  fontSize: "11px",
                  color: "#333",
                  transform: "rotate(-90deg)",
                  whiteSpace: "nowrap",
                  my: 1,
                }}
              >
                {dimensions.height} (mm)
              </Typography>
            </Box>

            {/* Furniture Image */}
            <Box
              sx={{
                display: "flex",
                gap: 0,
              }}
            >
              {/* Two green sofas */}
              <Box
                sx={{
                  width: 200,
                  height: 220,
                  background: "linear-gradient(135deg, #5a6b4a 0%, #4a5a3a 50%, #3d4d30 100%)",
                  borderRadius: "60px 60px 8px 8px",
                  position: "relative",
                  boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    bottom: 0,
                    left: "10%",
                    right: "10%",
                    height: 20,
                    backgroundColor: "#1a1a1a",
                    borderRadius: "4px",
                  },
                }}
              />
              <Box
                sx={{
                  width: 200,
                  height: 180,
                  background: "linear-gradient(135deg, #6a7b5a 0%, #5a6b4a 50%, #4a5a3a 100%)",
                  borderRadius: "40px 40px 8px 8px",
                  position: "relative",
                  ml: -1,
                  boxShadow: "0 8px 32px rgba(0,0,0,0.15)",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    bottom: 0,
                    left: "10%",
                    right: "10%",
                    height: 20,
                    backgroundColor: "#1a1a1a",
                    borderRadius: "4px",
                  },
                }}
              />
            </Box>

            {/* Depth dimension line (right) */}
            <Box
              sx={{
                position: "absolute",
                right: -80,
                bottom: "20%",
                display: "flex",
                alignItems: "center",
              }}
            >
              <Box
                sx={{
                  width: 60,
                  height: 1,
                  backgroundColor: "#666",
                }}
              />
              <Typography
                sx={{
                  fontSize: "11px",
                  color: "#333",
                  whiteSpace: "nowrap",
                  ml: 1,
                }}
              >
                {dimensions.depth} (mm)
              </Typography>
            </Box>

            {/* Width dimension line (bottom) */}
            <Box
              sx={{
                position: "absolute",
                bottom: -50,
                left: 0,
                right: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Box sx={{ width: 1, height: 20, backgroundColor: "#666" }} />
              <Box sx={{ flex: 1, height: 1, backgroundColor: "#666" }} />
              <Typography
                sx={{
                  fontSize: "11px",
                  color: "#333",
                  whiteSpace: "nowrap",
                  mx: 2,
                }}
              >
                {dimensions.width} (mm)
              </Typography>
              <Box sx={{ flex: 1, height: 1, backgroundColor: "#666" }} />
              <Box sx={{ width: 1, height: 20, backgroundColor: "#666" }} />
            </Box>
          </Box>
        </Box>

        {/* Bottom Status Bar */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 4,
            py: 2,
            px: 3,
            backgroundColor: "#fff",
            borderTop: "1px solid #e0e0e0",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box
              component="span"
              sx={{
                width: 20,
                height: 20,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="6" width="20" height="12" rx="2" />
                <path d="M6 12h12" />
              </svg>
            </Box>
            <Typography sx={{ fontSize: "13px", color: "#333", fontWeight: 500 }}>Total size of design</Typography>
          </Box>
          <Typography sx={{ fontSize: "13px", color: "#666" }}>
            Width: <strong>{dimensions.width} (mm)</strong>
          </Typography>
          <Typography sx={{ fontSize: "13px", color: "#666" }}>
            Height: <strong>{dimensions.height} (mm)</strong>
          </Typography>
          <Typography sx={{ fontSize: "13px", color: "#666" }}>
            Depth: <strong>{dimensions.depth} (mm)</strong>
          </Typography>
        </Box>
      </Box>

      {/* Right Panel */}
      <Box
        sx={{
          width: 360,
          display: "flex",
          flexDirection: "column",
          borderLeft: "1px solid #e0e0e0",
          backgroundColor: "#fff",
        }}
      >
        {/* Tabs Header */}
        <Box
          sx={{
            display: "flex",
            borderBottom: "1px solid #e0e0e0",
          }}
        >
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              py: 1.5,
              backgroundColor: activeTab === 0 ? "#1a1a1a" : "transparent",
              color: activeTab === 0 ? "#fff" : "#666",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onClick={() => setActiveTab(0)}
          >
            <GridView sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: "12px", fontWeight: 600, letterSpacing: "1px" }}>DESIGN</Typography>
          </Box>
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              py: 1.5,
              backgroundColor: activeTab === 1 ? "#1a1a1a" : "transparent",
              color: activeTab === 1 ? "#fff" : "#666",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onClick={() => setActiveTab(1)}
          >
            <Menu sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: "12px", fontWeight: 600, letterSpacing: "1px" }}>SUMMARY</Typography>
          </Box>
          <Box
            sx={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              py: 1.5,
              backgroundColor: activeTab === 2 ? "#1a1a1a" : "transparent",
              color: activeTab === 2 ? "#fff" : "#666",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
            onClick={() => setActiveTab(2)}
          >
            <Share sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: "12px", fontWeight: 600, letterSpacing: "1px" }}>NEXT STEP</Typography>
          </Box>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              px: 2,
              color: "#666",
              cursor: "pointer",
              "&:hover": { color: "#000" },
            }}
          >
            <Settings sx={{ fontSize: 20 }} />
          </Box>
        </Box>

        {/* Product Catalog */}
        <ProductCatalog />
      </Box>
    </Box>
  )
}
