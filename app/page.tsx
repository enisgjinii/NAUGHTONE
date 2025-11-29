"use client"

import { Box, Typography, IconButton } from "@mui/material"
import { CameraAlt, Image, Download, Share, GridView, Menu, Undo } from "@mui/icons-material"
import ProductCatalog from "@/components/product-catalog"
import BabylonViewer from "@/components/babylon-viewer"
import { useState } from "react"

export default function Page() {
  const [activeTab, setActiveTab] = useState(0)
  const [sceneMeshes, setSceneMeshes] = useState<{
    id: string
    name: string
    center: { x: number; y: number; z: number }
    size: { x: number; y: number; z: number }
  }[]>([])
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

            {/* 3D Model Viewer (default) - larger and responsive */}
            <Box
              sx={{
                width: '80vw',
                maxWidth: 1200,
                height: '65vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 2,
                boxSizing: 'border-box',
              }}
            >
              <BabylonViewer modelPath="/EnisGjini/P4-Models.glb" onMeshes={setSceneMeshes} />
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
            alignItems: "center",
            position: 'relative',
            borderBottom: "1px solid #e0e0e0",
          }}
        >
          <Box sx={{ display: 'flex', flex: 1 }}>
            <Box
              onClick={() => setActiveTab(0)}
              role="button"
              aria-pressed={activeTab === 0}
              sx={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                py: 1.25,
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 0 ? '#1a1a1a' : 'transparent',
                color: activeTab === 0 ? '#fff' : '#666',
                fontWeight: 600,
              }}
            >
              <GridView sx={{ fontSize: 18 }} />
              <Typography sx={{ fontSize: '12px', letterSpacing: '1px' }}>DESIGN</Typography>
            </Box>

            <Box
              onClick={() => setActiveTab(1)}
              role="button"
              aria-pressed={activeTab === 1}
              sx={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                py: 1.25,
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 1 ? '#1a1a1a' : 'transparent',
                color: activeTab === 1 ? '#fff' : '#666',
                fontWeight: 600,
              }}
            >
              <Menu sx={{ fontSize: 18 }} />
              <Typography sx={{ fontSize: '12px', letterSpacing: '1px' }}>SUMMARY</Typography>
            </Box>

            <Box
              onClick={() => setActiveTab(2)}
              role="button"
              aria-pressed={activeTab === 2}
              sx={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1,
                py: 1.25,
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 2 ? '#1a1a1a' : 'transparent',
                color: activeTab === 2 ? '#fff' : '#666',
                fontWeight: 600,
              }}
            >
              <Share sx={{ fontSize: 18 }} />
              <Typography sx={{ fontSize: '12px', letterSpacing: '1px' }}>NEXT STEP</Typography>
            </Box>
          </Box>

          {/* settings icon removed per request */}
        </Box>

        {/* Mesh list in right panel */}
        <Box sx={{ px: 2, py: 2, borderBottom: '1px solid #eee' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Scene Items</Typography>
            <Typography sx={{ fontSize: 12, color: '#666' }}>{sceneMeshes.length}</Typography>
          </Box>
          <Box sx={{ maxHeight: 220, overflowY: 'auto' }}>
            {sceneMeshes.length === 0 ? (
              <Typography sx={{ fontSize: 13, color: '#999' }}>No meshes loaded</Typography>
            ) : (
              sceneMeshes.map((m, i) => (
                <Box key={m.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Box sx={{ width: 10, height: 10, bgcolor: '#00c853', borderRadius: '2px' }} />
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 600 }}>{m.name}</Typography>
                    <Typography sx={{ fontSize: 11, color: '#666' }}>{`${Math.round(m.size.x)} x ${Math.round(m.size.y)} x ${Math.round(m.size.z)} mm`}</Typography>
                  </Box>
                </Box>
              ))
            )}
          </Box>
        </Box>

        {/* Product Catalog */}
        <ProductCatalog />
      </Box>
    </Box>
  )
}
