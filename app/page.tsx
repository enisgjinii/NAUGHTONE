"use client"

import { Box, Typography, IconButton, Button } from "@mui/material"
import { CameraAlt, Image, Download, Share, GridView, Menu, Undo } from "@mui/icons-material"
import ProductCatalog from "@/components/product-catalog"
import BabylonViewer from "@/components/babylon-viewer"
import { useState, useRef } from "react"
import { ArcRotateCamera, Scene, StandardMaterial } from "@babylonjs/core"
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import { highlightSpecificSolidMeshes, extractModelNodes } from "@/lib/utils"

export default function Page() {
  const [activeTab, setActiveTab] = useState(0)
  const [sceneMeshes, setSceneMeshes] = useState<{
    id: string
    name: string
    center: { x: number; y: number; z: number }
    size: { x: number; y: number; z: number }
  }[]>([])
  const [modelNodes, setModelNodes] = useState<any[]>([])
  const [selectedProducts, setSelectedProducts] = useState([
    { id: 1, name: "Rhyme End A" },
    { id: 2, name: "Rhyme End B" },
  ])
  
  // Refs for camera and scene
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const meshesRef = useRef<AbstractMesh[]>([])
  const originalMaterialsRef = useRef<Map<string, StandardMaterial>>(new Map())

  // Calculated dimensions based on selected products
  const dimensions = {
    width: 2664,
    height: 1350,
    depth: 1926,
  }

  // Specific mesh numbers to highlight
  // Model 1
  const meshNumbersToHighlight = [74,73,72,80,81,82,76,75,78,77,79];

  // Handle camera ready event
  const handleCameraReady = (camera: ArcRotateCamera) => {
    cameraRef.current = camera
  }

  // Handle scene ready event
  const handleSceneReady = (scene: Scene) => {
    sceneRef.current = scene
    
    // Store all meshes for later use
    const meshes = scene.meshes.filter(m => 
      m.getClassName() !== "ArcRotateCamera" && 
      m.getClassName() !== "HemisphericLight"
    ) as AbstractMesh[]
    
    meshesRef.current = meshes
    
    // Extract and set model nodes
    const nodes = extractModelNodes(meshes)
    setModelNodes(nodes)
  }

  // Highlight specific Solid0{number} meshes
  const handleHighlightMeshes = () => {
    if (!sceneRef.current) return;
    
    // Highlight the specific Solid0{number} meshes
    highlightSpecificSolidMeshes(meshesRef.current, sceneRef.current, meshNumbersToHighlight);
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
          {/* Model Name Header */}
          <Box
            sx={{
              position: "absolute",
              top: 16,
              left: 16,
              zIndex: 5,
              backgroundColor: "rgba(255, 255, 255, 0.9)",
              padding: "4px 12px",
              borderRadius: "4px",
              boxShadow: "0 2px 4px rgba(0,0,0,0.1)",
            }}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 600, color: "#333" }}>
              Model 1
            </Typography>
          </Box>
          
          {/* Furniture Display with Dimensions */}
          <Box
            sx={{
              position: "relative",
              display: "flex",
              alignItems: "flex-end",
              width: '100%',
              height: '100%',
            }}
          >
            {/* Height dimension removed (was overlapping sidebars) */}

            {/* 3D Model Viewer (default) - larger and responsive */}
            <Box
              sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 2,
                boxSizing: 'border-box',
              }}
            >
              <BabylonViewer 
                modelPath="/EnisGjini/P4-Models.glb" 
                onMeshes={setSceneMeshes} 
                onCameraReady={handleCameraReady}
                onSceneReady={handleSceneReady}
              />
            </Box>

            {/* Depth dimension removed (was overlapping sidebars) */}

            {/* Width dimension removed (was overlapping layout) */}
          </Box>
        </Box>

        {/* Bottom Status Bar - REMOVED the "Total size of design" section */}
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

        {/* Node highlighting controls */}
        <Box sx={{ px: 2, py: 2, borderBottom: '1px solid #eee' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Model Control</Typography>
          </Box>
          
          <Button
            variant="contained"
            fullWidth
            onClick={handleHighlightMeshes}
            sx={{ mb: 2 }}
          >
            Highlight Model 1 Meshes
          </Button>
        </Box>

        {/* Model Nodes List - Updated to show only Model 1 meshes */}
        <Box sx={{ px: 2, py: 2, borderBottom: '1px solid #eee' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography sx={{ fontSize: 13, fontWeight: 700 }}>Model 1 Meshes</Typography>
            <Typography sx={{ fontSize: 12, color: '#666' }}>{modelNodes.length}</Typography>
          </Box>
          
          <Box sx={{ maxHeight: 200, overflow: 'auto', border: '1px solid #eee', borderRadius: 1, p: 1 }}>
            {modelNodes.length === 0 ? (
              <Typography sx={{ fontSize: 12, color: '#999' }}>No Model 1 meshes loaded</Typography>
            ) : (
              modelNodes.map((node, index) => (
                <Box key={node.id || index} sx={{ mb: 0.5 }}>
                  <Typography sx={{ fontSize: 12, fontWeight: 500 }}>{node.name}</Typography>
                  <Typography sx={{ fontSize: 11, color: '#666' }}>
                    Type: {node.className} | Visible: {node.isVisible ? 'Yes' : 'No'}
                  </Typography>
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