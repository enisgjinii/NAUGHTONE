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
  Tabs
} from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';
import * as ScrollArea from '@radix-ui/react-scroll-area';
import { RotateCcw, Grid, Camera, Image, Download } from 'lucide-react';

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
              borderRadius: "8px",
              border: "1px solid white",
            }}
            variant="solid"
          >
            {/* Use Lucide icons here (Radix-compatible primitives) */}
            {item.label === 'Undo' && <RotateCcw size={16} />}
            {item.label === 'Grid' && <Grid size={16} />}
            {item.label === 'Camera' && <Camera size={16} />}
            {item.label === 'Image' && <Image size={16} />}
            {item.label === 'Download' && <Download size={16} />}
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

      {/* Right Panel - Floating */}
      <Box
        style={{
          position: "fixed",
          right: 16,
          top: 16,
          width: "360px",
          height: "auto",
          maxHeight: "calc(100vh - 32px)",
          backgroundColor: "white",
          border: "1px solid var(--gray-6)",
          borderRadius: "12px",
          boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
          zIndex: 5,
          overflow: "hidden",
        }}
      >
        {/* Tabs Header */}
        <Tabs.Root value={activeTab.toString()} onValueChange={(value) => setActiveTab(parseInt(value))}>
          <Tabs.List style={{ width: '100%', display: 'flex' }}>
            <Tabs.Trigger value="0" style={{ flex: 1 }}>
              DESIGN
            </Tabs.Trigger>
            <Tabs.Trigger value="1" style={{ flex: 1 }}>
              SUMMARY
            </Tabs.Trigger>
            <Tabs.Trigger value="2" style={{ flex: 1 }}>
              NEXT STEP
            </Tabs.Trigger>
          </Tabs.List>

          {/* Tab Content */}
          <Box style={{ flex: 1, overflowY: 'auto' }}>
            <Tabs.Content value="0">
              <ProductCatalog />
            </Tabs.Content>
            
            <Tabs.Content value="2">
              <Box p="5">
                {/* Download Section */}
                <Box mb="7">
                  <Text size="5" weight="bold" mb="2" as="div">
                    Download
                  </Text>
                  <Text size="2" mb="5" as="div" style={{ color: 'var(--gray-11)' }}>
                    Secure a digital version of your design in the form that suits your decision flow the best:
                  </Text>
                  
                  <Flex gap="3">
                    <Button size="3" variant="solid" style={{ flex: 1, height: "44px" }}>
                      Generate PDF
                    </Button>
                    <Button size="3" variant="solid" style={{ flex: 1, height: "44px" }}>
                      High-res Image
                    </Button>
                    <Button size="3" variant="solid" style={{ flex: 1, height: "44px" }}>
                      GLB 3D Model
                    </Button>
                  </Flex>
                </Box>
                
                {/* Share Section */}
                <Box>
                  <Text size="5" weight="bold" mb="2" as="div">
                    Share
                  </Text>
                  
                  <Flex direction="column" gap="3">
                    <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                      Share by Email
                    </Button>
                    <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                      Generate QR Code
                    </Button>
                  </Flex>
                </Box>
              </Box>
            </Tabs.Content>
            
            <Tabs.Content value="1">
              <Box p="5">
                <Text size="5" weight="bold" mb="4" as="div">
                  Summary
                </Text>
                <Text size="2" as="div" style={{ color: 'var(--gray-11)' }}>
                  This section displays a summary of your design choices and configurations. 
                  You can review all selected products and their specifications here.
                </Text>
              </Box>
            </Tabs.Content>
          </Box>
        </Tabs.Root>
      </Box>
    </Box>
  )
}
