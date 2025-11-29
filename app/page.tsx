"use client"

import ProductCatalog from "@/components/product-catalog"
import BabylonViewer from "@/components/babylon-viewer"
import { useState, useRef, useEffect } from "react"
import { ArcRotateCamera, Scene, StandardMaterial } from "@babylonjs/core"
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh"
import { extractModelNodes } from "@/lib/utils"
import { 
  Box, 
  Text, 
  IconButton, 
  Button,
  Flex,
  Container,
  Theme
} from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';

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
  const [appLoaded, setAppLoaded] = useState(false)
  
  // Refs for camera and scene
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const meshesRef = useRef<AbstractMesh[]>([])
  const originalMaterialsRef = useRef<Map<string, StandardMaterial>>(new Map())

  // Set app as loaded after a short delay to ensure everything is rendered
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppLoaded(true)
    }, 500)
    
    return () => clearTimeout(timer)
  }, [])

  // Calculated dimensions based on selected products
  const dimensions = {
    width: 2664,
    height: 1350,
    depth: 1926,
  }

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

  return (
    <Box style={{ display: "flex", height: "100vh", overflow: "hidden", position: 'relative' }}>
      {!appLoaded && (
        <Box
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            zIndex: 9999,
            backdropFilter: 'blur(2px)',
          }}
        >
          <Box 
            style={{ 
              width: 48, 
              height: 48, 
              position: 'relative',
            }}
            className="rt-rotate-animation"
          >
            <svg 
              viewBox="0 0 24 24" 
              style={{ width: '100%', height: '100%' }}
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                fill="none"
                stroke="var(--accent-9)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="60"
                strokeDashoffset="15"
              />
            </svg>
          </Box>
          <Text 
            style={{ 
              marginTop: '16px', 
              fontSize: '16px', 
              color: 'var(--gray-12)',
              fontWeight: 500
            }}
          >
            Loading application...
          </Text>
        </Box>
      )}
      
      {/* Left Sidebar - Action Buttons */}
      <Box
        style={{
          position: "fixed",
          left: 16,
          top: "50%",
          transform: "translateY(-50%)",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          zIndex: 10,
        }}
      >
        {[
          { label: "Undo" },
          { label: "Grid" },
          { label: "Camera" },
          { label: "Image" },
          { label: "Download" },
        ].map((item, index) => (
          <IconButton
            key={index}
            style={{
              width: 40,
              height: 40,
              backgroundColor: "black",
              color: "white",
              borderRadius: "0",
              border: "1px solid white",
            }}
            variant="solid"
          >
            {/* Using Radix UI icons or text as placeholders */}
            <Text size="1">{item.label.charAt(0)}</Text>
          </IconButton>
        ))}
      </Box>

      {/* Main Content Area */}
      <Box style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {/* Canvas Area */}
        <Box
          style={{
            flex: 1,
            backgroundColor: "white",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid black",
          }}
        >
          {/* Model Name Header */}
          <Box
            style={{
              position: "absolute",
              top: 16,
              left: 16,
              zIndex: 5,
              backgroundColor: "white",
              padding: "4px 12px",
              borderRadius: "0",
              boxShadow: "none",
              border: "1px solid black",
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: 600, color: "black" }}>
              Model 1
            </Text>
          </Box>
          
          {/* Furniture Display with Dimensions */}
          <Box
            style={{
              position: "relative",
              display: "flex",
              alignItems: "flex-end",
              width: '100%',
              height: '100%',
            }}
          >
            {/* 3D Model Viewer (default) - larger and responsive */}
            <Box
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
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
          </Box>
        </Box>
      </Box>

      {/* Right Panel */}
      <Box
        style={{
          width: 360,
          display: "flex",
          flexDirection: "column",
          borderLeft: "1px solid black",
          backgroundColor: "white",
        }}
      >
        {/* Tabs Header */}
        <Box
          style={{
            display: "flex",
            alignItems: "center",
            position: 'relative',
            borderBottom: "1px solid black",
          }}
        >
          <Box style={{ display: 'flex', flex: 1 }}>
            <Box
              onClick={() => setActiveTab(0)}
              role="button"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: "10px 0",
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 0 ? 'black' : 'white',
                color: activeTab === 0 ? 'white' : 'black',
                fontWeight: 600,
                borderRight: "1px solid black",
              }}
            >
              <Text size="1" style={{ fontSize: '12px', letterSpacing: '1px' }}>DESIGN</Text>
            </Box>

            <Box
              onClick={() => setActiveTab(1)}
              role="button"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: "10px 0",
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 1 ? 'black' : 'white',
                color: activeTab === 1 ? 'white' : 'black',
                fontWeight: 600,
                borderRight: "1px solid black",
              }}
            >
              <Text size="1" style={{ fontSize: '12px', letterSpacing: '1px' }}>SUMMARY</Text>
            </Box>

            <Box
              onClick={() => setActiveTab(2)}
              role="button"
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: "10px 0",
                cursor: 'pointer',
                transition: 'all 0.18s',
                backgroundColor: activeTab === 2 ? 'black' : 'white',
                color: activeTab === 2 ? 'white' : 'black',
                fontWeight: 600,
              }}
            >
              <Text size="1" style={{ fontSize: '12px', letterSpacing: '1px' }}>NEXT STEP</Text>
            </Box>
          </Box>
        </Box>

        {/* Model Nodes List - Updated to show only Model 1 meshes */}
        <Box style={{ padding: "16px 16px 16px 16px", borderBottom: '1px solid black' }}>
          <Box style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: 700, color: 'black' }}>Model 1 Meshes</Text>
            <Text style={{ fontSize: 12, color: 'black' }}>{modelNodes.length}</Text>
          </Box>
          
          <Box style={{ maxHeight: 200, overflow: 'auto', border: '1px solid black', borderRadius: 4, padding: 8 }}>
            {modelNodes.length === 0 ? (
              <Text style={{ fontSize: 12, color: 'black' }}>No Model 1 meshes loaded</Text>
            ) : (
              modelNodes.map((node, index) => (
                <Box key={node.id || index} style={{ marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: 500, color: 'black' }}>{node.name}</Text>
                  <Text style={{ fontSize: 11, color: 'black' }}>
                    Type: {node.className} | Visible: {node.isVisible ? 'Yes' : 'No'}
                  </Text>
                </Box>
              ))
            )}
          </Box>
        </Box>

        {/* Tab Content */}
        <Box style={{ flex: 1, overflowY: 'auto' }}>
          {activeTab === 0 && <ProductCatalog />}
          
          {activeTab === 2 && (
            <Box style={{ padding: 24 }}>
              {/* Download Section */}
              <Box style={{ marginBottom: 32 }}>
                <Text
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    marginBottom: 8,
                    color: "black",
                  }}
                  as="div"
                >
                  Download
                </Text>
                <Text
                  style={{
                    fontSize: "14px",
                    color: "black",
                    marginBottom: 24,
                    lineHeight: 1.4,
                  }}
                  as="div"
                >
                  Secure a digital version of your design in the form that suits your decision flow the best:
                </Text>
                
                <Flex gap="3" wrap="nowrap">
                  <Button
                    size="3"
                    variant="surface"
                    style={{
                      flex: 1,
                      backgroundColor: "black",
                      color: "white",
                      border: "1px solid black",
                      borderRadius: 0,
                      height: "44px",
                      fontWeight: 500,
                    }}
                  >
                    Generate PDF
                  </Button>
                  <Button
                    size="3"
                    variant="surface"
                    style={{
                      flex: 1,
                      backgroundColor: "black",
                      color: "white",
                      border: "1px solid black",
                      borderRadius: 0,
                      height: "44px",
                      fontWeight: 500,
                    }}
                  >
                    High-res Image
                  </Button>
                  <Button
                    size="3"
                    variant="surface"
                    style={{
                      flex: 1,
                      backgroundColor: "black",
                      color: "white",
                      border: "1px solid black",
                      borderRadius: 0,
                      height: "44px",
                      fontWeight: 500,
                    }}
                  >
                    GLB 3D Model
                  </Button>
                </Flex>
              </Box>
              
              {/* Share Section */}
              <Box>
                <Text
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    marginBottom: 8,
                    color: "black",
                  }}
                  as="div"
                >
                  Share
                </Text>
                
                <Flex direction="column" gap="3">
                  <Button
                    size="3"
                    variant="surface"
                    style={{
                      backgroundColor: "white",
                      color: "black",
                      border: "1px solid black",
                      borderRadius: 0,
                      height: "44px",
                      fontWeight: 500,
                      justifyContent: "flex-start",
                    }}
                  >
                    Share by Email
                  </Button>
                  <Button
                    size="3"
                    variant="surface"
                    style={{
                      backgroundColor: "white",
                      color: "black",
                      border: "1px solid black",
                      borderRadius: 0,
                      height: "44px",
                      fontWeight: 500,
                      justifyContent: "flex-start",
                    }}
                  >
                    Generate QR Code
                  </Button>
                </Flex>
              </Box>
            </Box>
          )}
          
          {activeTab === 1 && (
            <Box style={{ padding: 24 }}>
              <Text
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  marginBottom: 16,
                  color: "black",
                }}
                as="div"
              >
                Summary
              </Text>
              <Text
                style={{
                  fontSize: "14px",
                  color: "black",
                  lineHeight: 1.6,
                }}
                as="div"
              >
                This section displays a summary of your design choices and configurations. 
                You can review all selected products and their specifications here.
              </Text>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}
