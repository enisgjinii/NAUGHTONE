'use client'

import ProductCatalog from '@/components/product-catalog'
import BabylonViewer from '@/components/babylon-viewer'
import { useState, useRef, useEffect } from 'react'
import { ArcRotateCamera, Scene, StandardMaterial } from '@babylonjs/core'
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { extractModelNodes } from '@/lib/utils'
import { Box, Text, IconButton, Button, Flex, Tabs, Select, Switch } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { FileText, Image, Box as BoxIcon, Mail, QrCode, Plus } from 'lucide-react'
import * as ScrollArea from '@radix-ui/react-scroll-area'
import { RotateCcw, Grid, Camera, Image as ImageIcon, Download, Settings } from 'lucide-react'
export default function Page() {
  const [activeTab, setActiveTab] = useState(0)
  const [sceneMeshes, setSceneMeshes] = useState<
    {
      id: string
      name: string
      center: { x: number; y: number; z: number }
      size: { x: number; y: number; z: number }
    }[]
  >([])
  const [modelNodes, setModelNodes] = useState<any[]>([])
  const [selectedProducts, setSelectedProducts] = useState([
    { id: 1, name: 'Rhyme End A' },
    { id: 2, name: 'Rhyme End B' },
  ])

  // Settings state
  const [settings, setSettings] = useState({
    snapItems: false,
    cameraAutoFraming: true,
    showMeasurements: true,
    showGrid: false,
    useImperialUnits: false,
    lockForEdit: false,
  })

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

  // Which model is active in the main canvas (null = empty)
  const [activeModel, setActiveModel] = useState<number | null>(null)
  // Signal to request adding an instance of the active model
  const [addSignal, setAddSignal] = useState(0)
  // Signal to request removing last instance of the active model
  const [removeSignal, setRemoveSignal] = useState(0)
  const [removeModelId, setRemoveModelId] = useState<number | null>(null)
  // Track if first instance of each model has been shown
  const [modelsShown, setModelsShown] = useState<Set<number>>(new Set())
  // Track placed counts for each product
  const [placedCounts, setPlacedCounts] = useState<Record<number, number>>(() => {
    const initial: Record<number, number> = {}
    for (const p of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) initial[p] = 0
    return initial
  })
  // placement mode for new instances
  const [placementMode, setPlacementMode] = useState<'right' | 'left' | 'alternate'>('right')

  // Handle camera ready event
  const handleCameraReady = (camera: ArcRotateCamera) => {
    cameraRef.current = camera
  }

  // Handle scene ready event
  const handleSceneReady = (scene: Scene) => {
    sceneRef.current = scene

    // Store all meshes for later use
    const meshes = scene.meshes.filter(
      m => m.getClassName() !== 'ArcRotateCamera' && m.getClassName() !== 'HemisphericLight'
    ) as AbstractMesh[]

    meshesRef.current = meshes

    // Extract and set model nodes
    const nodes = extractModelNodes(meshes)
    setModelNodes(nodes)
  }

  return (
    <Box style={{ display: 'flex', height: '100vh', overflow: 'hidden', position: 'relative' }}>
      {/* Left Sidebar - Action Buttons */}
      <Box
        style={{
          position: 'fixed',
          left: 16,
          top: '50%',
          transform: 'translateY(-50%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 10,
        }}
      >
        {[
          { label: 'Undo' },
          { label: 'Grid' },
          { label: 'Camera' },
          { label: 'Image' },
          { label: 'Download' },
        ].map((item, index) => (
          <IconButton
            key={index}
            style={{
              width: 40,
              height: 40,
              backgroundColor: 'black',
              color: 'white',
              borderRadius: '8px',
              border: '1px solid white',
            }}
            variant="solid"
          >
            {/* Use Lucide icons here (Radix-compatible primitives) */}
            {item.label === 'Undo' && <RotateCcw size={16} />}
            {item.label === 'Grid' && <Grid size={16} />}
            {item.label === 'Camera' && <Camera size={16} />}
            {item.label === 'Image' && <ImageIcon size={16} />}
            {item.label === 'Download' && <Download size={16} />}
          </IconButton>
        ))}
      </Box>

      {/* Main Content Area */}
      <Box style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Canvas Area */}
        <Box
          style={{
            flex: 1,
            backgroundColor: 'white',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px solid black',
          }}
        >
          {/* Furniture Display with Dimensions */}
          <Box
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-end',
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
                showGrid={settings.showGrid}
                activeModel={activeModel}
                addSignal={addSignal}
                addModelId={activeModel}
                removeSignal={removeSignal}
                removeModelId={removeModelId}
                placementMode={placementMode}
                snapStep={settings.snapItems ? 100 : 0}
              />
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Right Panel - Floating */}
      <Box
        style={{
          position: 'fixed',
          right: 16,
          top: 16,
          width: '360px',
          height: 'auto',
          maxHeight: 'calc(100vh - 32px)',
          backgroundColor: 'white',
          border: '1px solid var(--gray-6)',
          borderRadius: '12px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
          zIndex: 5,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Tabs Header */}
        <Tabs.Root
          value={activeTab.toString()}
          onValueChange={value => setActiveTab(parseInt(value))}
        >
          <Tabs.List style={{ width: '100%', display: 'flex' }}>
            <Tabs.Trigger value="0" style={{ flex: 1, height: '44px' }}>
              DESIGN
            </Tabs.Trigger>
            <Tabs.Trigger value="1" style={{ flex: 1, height: '44px' }}>
              SUMMARY
            </Tabs.Trigger>
            <Tabs.Trigger value="2" style={{ flex: 1, height: '44px' }}>
              NEXT STEP
            </Tabs.Trigger>
            <Tabs.Trigger value="3" style={{ flex: 1, height: '44px', justifyContent: 'center' }}>
              <Settings size={16} />
            </Tabs.Trigger>
          </Tabs.List>

          {/* Tab Content */}
          <Box style={{ flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 44px - 32px)' }}>
            <Tabs.Content
              value="0"
              style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <Box style={{ flex: 1, overflow: 'hidden' }}>
                <ProductCatalog
                  counts={placedCounts}
                  selectedId={activeModel}
                  onAddInstance={id => {
                    // emulate click behavior: show or add instance
                    if (id === 1 || id === 2) {
                      const hasBeenShown = modelsShown.has(id)
                      if (!hasBeenShown) {
                        setActiveModel(id)
                        setModelsShown(prev => new Set([...prev, id]))
                        setTimeout(() => {
                          setAddSignal(s => s + 1)
                          setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                        }, 50)
                      } else {
                        if (activeModel !== id) {
                          setActiveModel(id)
                          setTimeout(() => {
                            setAddSignal(s => s + 1)
                            setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                          }, 100)
                        } else {
                          setAddSignal(s => s + 1)
                          setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                        }
                      }
                    } else {
                      setActiveModel(id)
                      setAddSignal(s => s + 1)
                      setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                    }
                  }}
                  onRemoveInstance={id => {
                    if ((placedCounts[id] || 0) <= 0) return
                    // request removal in viewer
                    setRemoveModelId(id)
                    setRemoveSignal(s => s + 1)
                    setPlacedCounts(prev => ({ ...prev, [id]: Math.max(0, (prev[id] || 0) - 1) }))
                  }}
                  onSelect={id => {
                    console.log('\n========== MODEL CLICKED ==========\nClicked Model ID:', id)

                    // For Model 1 and Model 2, handle instance addition
                    if (id === 1 || id === 2) {
                      console.log('Handling Model', id, 'click')

                      // Check if this model has been shown before
                      const hasBeenShown = modelsShown.has(id)

                      if (!hasBeenShown) {
                        // First click - just show the original model
                        console.log('First time showing model', id, '=> spawning initial instance')
                        setActiveModel(id)
                        setModelsShown(prev => new Set([...prev, id]))
                        setTimeout(() => {
                          setAddSignal(s => s + 1)
                          setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                        }, 50)
                      } else {
                        // Subsequent clicks - add instances
                        console.log('Adding instance of model', id)
                        if (activeModel !== id) {
                          // Switch to this model first
                          setActiveModel(id)
                          setTimeout(() => {
                            setAddSignal(s => s + 1)
                            setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                          }, 100)
                        } else {
                          // Same model, add instance immediately
                          setAddSignal(s => s + 1)
                          setPlacedCounts(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }))
                        }
                      }
                    } else {
                      // For other products, just show them
                      console.log('Viewing Model', id)
                      setActiveModel(id)
                    }
                  }}
                />
              </Box>
              {/* Add Instance Button - only show for non-Model 1/2 */}
              {activeModel !== null && activeModel !== 1 && activeModel !== 2 && (
                <Box p="3" style={{ borderTop: '1px solid var(--gray-6)' }}>
                  <Flex gap="2">
                    <Button
                      size="3"
                      variant="solid"
                      style={{
                        width: '100%',
                        height: '44px',
                        justifyContent: 'center',
                        borderRadius: '8px',
                      }}
                      onClick={() => {
                        console.log(
                          '\n========== ADD INSTANCE CLICKED ==========\nActive Model:',
                          activeModel,
                          '\nIncrementing addSignal...'
                        )
                        setAddSignal(s => {
                          const newSignal = s + 1
                          console.log('AddSignal changed from', s, 'to', newSignal)
                          return newSignal
                        })
                        if (activeModel)
                          setPlacedCounts(prev => ({
                            ...prev,
                            [activeModel]: (prev[activeModel] || 0) + 1,
                          }))
                      }}
                    >
                      <Flex align="center" gap="2">
                        <Plus size={16} />
                        <Text>Add Instance</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: 44, marginLeft: 8 }}
                      onClick={() => {
                        if (!activeModel) return
                        if ((placedCounts[activeModel] || 0) <= 0) return
                        setRemoveModelId(activeModel)
                        setRemoveSignal(s => s + 1)
                        setPlacedCounts(prev => ({
                          ...prev,
                          [activeModel]: Math.max(0, (prev[activeModel] || 0) - 1),
                        }))
                      }}
                    >
                      Remove
                    </Button>
                  </Flex>
                </Box>
              )}
            </Tabs.Content>

            <Tabs.Content
              value="2"
              style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <Box p="5" style={{ flex: 1 }}>
                {/* Download Section */}
                <Box mb="7">
                  <Text size="5" weight="bold" mb="2" as="div">
                    Download
                  </Text>
                  <Text size="2" mb="5" as="div" style={{ color: 'var(--gray-11)' }}>
                    Secure a digital version of your design in the form that suits your decision
                    flow the best:
                  </Text>

                  <Flex direction="column" gap="3">
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: '44px', justifyContent: 'flex-start', borderRadius: '8px' }}
                    >
                      <Flex align="center" gap="2">
                        <FileText size={16} />
                        <Text>Generate PDF</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: '44px', justifyContent: 'flex-start', borderRadius: '8px' }}
                    >
                      <Flex align="center" gap="2">
                        <Image size={16} />
                        <Text>High-res Image</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: '44px', justifyContent: 'flex-start', borderRadius: '8px' }}
                    >
                      <Flex align="center" gap="2">
                        <BoxIcon size={16} />
                        <Text>GLB 3D Model</Text>
                      </Flex>
                    </Button>
                  </Flex>
                </Box>

                {/* Share Section */}
                <Box>
                  <Text size="5" weight="bold" mb="2" as="div">
                    Share
                  </Text>

                  <Flex direction="column" gap="3">
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: '44px', justifyContent: 'flex-start', borderRadius: '8px' }}
                    >
                      <Flex align="center" gap="2">
                        <Mail size={16} />
                        <Text>Share by Email</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="outline"
                      style={{ height: '44px', justifyContent: 'flex-start', borderRadius: '8px' }}
                    >
                      <Flex align="center" gap="2">
                        <QrCode size={16} />
                        <Text>Generate QR Code</Text>
                      </Flex>
                    </Button>
                  </Flex>
                </Box>
              </Box>
            </Tabs.Content>

            <Tabs.Content
              value="1"
              style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <Box p="5" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Text size="5" weight="bold" mb="4" as="div">
                  Summary
                </Text>

                {/* Design Specifications */}
                <Box mb="6">
                  <Text size="3" weight="medium" mb="3" as="div">
                    Design Specifications
                  </Text>

                  <Flex direction="column" gap="3">
                    <Box p="3" style={{ backgroundColor: 'var(--gray-2)', borderRadius: '6px' }}>
                      <Text size="2" weight="medium" mb="1" as="div">
                        Total Size of Design
                      </Text>
                      <Text size="3" style={{ color: 'var(--gray-12)' }} as="div">
                        2.8 m³
                      </Text>
                    </Box>

                    <Box p="3" style={{ backgroundColor: 'var(--gray-2)', borderRadius: '6px' }}>
                      <Text size="2" weight="medium" mb="1" as="div">
                        Dimensions
                      </Text>
                      <Flex gap="4">
                        <Box>
                          <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">
                            Width
                          </Text>
                          <Text size="2" weight="medium" as="div">
                            2,664 mm
                          </Text>
                        </Box>
                        <Box>
                          <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">
                            Height
                          </Text>
                          <Text size="2" weight="medium" as="div">
                            1,350 mm
                          </Text>
                        </Box>
                        <Box>
                          <Text size="1" style={{ color: 'var(--gray-11)' }} as="div">
                            Depth
                          </Text>
                          <Text size="2" weight="medium" as="div">
                            1,926 mm
                          </Text>
                        </Box>
                      </Flex>
                    </Box>

                    <Box p="3" style={{ backgroundColor: 'var(--gray-2)', borderRadius: '6px' }}>
                      <Text size="2" weight="medium" mb="2" as="div">
                        Modules Used
                      </Text>
                      <Flex direction="column" gap="2">
                        {Object.entries(placedCounts)
                          .filter(([id, count]) => count > 0)
                          .map(([id, count]) => {
                            // Find product name
                            const product = (
                              {
                                1: 'Model 1',
                                2: 'Model 2',
                                3: 'Rhyme Single',
                                4: 'Rhyme End A',
                                5: 'Rhyme End B',
                                6: 'Rhyme Middle',
                                7: 'Rhyme Low Single',
                                8: 'Rhyme Low End A',
                                9: 'Rhyme Low End B',
                                10: 'Rhyme Low Middle',
                              } as any
                            )[parseInt(id)]
                            return (
                              <Text key={id} size="2" as="div">
                                • {product} (x{count})
                              </Text>
                            )
                          })}
                        {Object.values(placedCounts).every(x => x === 0) && (
                          <Text size="2" as="div">
                            No modules placed yet
                          </Text>
                        )}
                      </Flex>
                    </Box>
                  </Flex>
                </Box>

                {/* Footer Actions */}
                <Box
                  style={{
                    marginTop: 'auto',
                    borderTop: '1px solid var(--gray-6)',
                    paddingTop: '4',
                  }}
                >
                  <Flex gap="3">
                    <Button
                      size="3"
                      variant="outline"
                      style={{
                        flex: 1,
                        height: '44px',
                        justifyContent: 'center',
                        borderRadius: '8px',
                      }}
                    >
                      <Flex align="center" gap="2">
                        <RotateCcw size={16} />
                        <Text>Reset</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="outline"
                      style={{
                        flex: 1,
                        height: '44px',
                        justifyContent: 'center',
                        borderRadius: '8px',
                      }}
                      onClick={() => {
                        // clear all placed instances
                        Object.entries(placedCounts).forEach(([id, count]) => {
                          for (let i = 0; i < (count || 0); i++) {
                            setRemoveModelId(Number(id))
                            setRemoveSignal(s => s + 1)
                          }
                        })
                        setPlacedCounts(prev => {
                          const cleared: Record<number, number> = {}
                          Object.keys(prev).forEach(k => (cleared[Number(k)] = 0))
                          return cleared
                        })
                      }}
                    >
                      <Flex align="center" gap="2">
                        <Text>Clear All</Text>
                      </Flex>
                    </Button>
                    <Button
                      size="3"
                      variant="solid"
                      style={{
                        flex: 1,
                        height: '44px',
                        justifyContent: 'center',
                        borderRadius: '8px',
                      }}
                    >
                      <Flex align="center" gap="2">
                        <Settings size={16} />
                        <Text>Open Configuration</Text>
                      </Flex>
                    </Button>
                  </Flex>
                </Box>
              </Box>
            </Tabs.Content>

            <Tabs.Content
              value="3"
              style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
            >
              <Box p="5" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Text size="5" weight="bold" mb="4" as="div">
                  Settings
                </Text>

                <Flex direction="column" gap="4">
                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Snap Items
                      </Text>
                      <Switch
                        checked={settings.snapItems}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, snapItems: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Automatically snap items to grid when placing
                    </Text>
                  </Box>

                  <Box>
                    <Text size="3" weight="medium" mb="2" as="div">
                      Placement Mode
                    </Text>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Choose how new instances should be placed
                    </Text>
                    <div style={{ marginTop: 8 }}>
                      <Select.Root
                        value={placementMode}
                        onValueChange={val =>
                          setPlacementMode(val as 'right' | 'left' | 'alternate')
                        }
                      >
                        <Select.Trigger style={{ width: '100%', borderRadius: 6 }} />
                        <Select.Content>
                          <Select.Item value="right">Right</Select.Item>
                          <Select.Item value="left">Left</Select.Item>
                          <Select.Item value="alternate">Alternate</Select.Item>
                        </Select.Content>
                      </Select.Root>
                    </div>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Camera Auto Framing
                      </Text>
                      <Switch
                        checked={settings.cameraAutoFraming}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, cameraAutoFraming: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Automatically adjust camera to frame the design
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Show Measurements
                      </Text>
                      <Switch
                        checked={settings.showMeasurements}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, showMeasurements: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Display dimensions and measurements on screen
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Show Grid
                      </Text>
                      <Switch
                        checked={settings.showGrid}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, showGrid: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Display reference grid in the 3D view
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Use Imperial Units
                      </Text>
                      <Switch
                        checked={settings.useImperialUnits}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, useImperialUnits: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Display measurements in feet and inches
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium" as="div">
                        Lock for Edit - View Only Mode
                      </Text>
                      <Switch
                        checked={settings.lockForEdit}
                        onCheckedChange={checked =>
                          setSettings(prev => ({ ...prev, lockForEdit: checked }))
                        }
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }} as="div">
                      Prevent modifications and enable view-only mode
                    </Text>
                  </Box>
                </Flex>
              </Box>
            </Tabs.Content>
          </Box>
        </Tabs.Root>
      </Box>
    </Box>
  )
}
