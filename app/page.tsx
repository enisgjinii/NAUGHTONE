'use client'

import { useState, useRef, useEffect } from 'react'
import {
  ArcRotateCamera,
  Scene,
  AbstractMesh,
  Vector3,
  TransformNode,
  MeshBuilder,
  Color3,
  SceneLoader,
  Engine,
  HemisphericLight,
  DirectionalLight,
  Color4,
  PointerEventTypes,
  Plane,
  Matrix,
} from '@babylonjs/core'
import '@babylonjs/loaders'
import ProductCatalog from '@/components/product-catalog'
import EmailDialog from '@/components/email-dialog'
import QRDialog from '@/components/qr-dialog'
import ToastNotification from '@/components/toast-notification'
import DocsModal from '@/components/docs-modal'
import { Box, Text, IconButton, Button, Flex, Tabs, Switch } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { FileText, Image, Box as BoxIcon, Ruler, Lock, Grid3x3 } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  RotateCcw,
  Camera,
  Download,
  Settings,
  RotateCw,
  Copy,
  Trash2,
  Palette,
  Maximize,
  MousePointer2,
  Info,
} from 'lucide-react'
import { generatePDF, generateHighResImage, exportGLB, downloadBlob } from '@/lib/exportUtils'
import { saveDesign, loadDesign, type PlacedModel as StoredPlacedModel } from '@/lib/designStorage'

interface PlacedModel {
  id: string
  modelId: number
  rootNode: TransformNode
  meshes: AbstractMesh[]
  boundingBox: {
    min: Vector3
    max: Vector3
  }
}

// Store model templates
const modelTemplates: Map<
  number,
  { meshes: AbstractMesh[]; bounds: { min: Vector3; max: Vector3 } }
> = new Map()

export default function Page() {
  // Drag physics state for mobile panel
  const panelRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef(0)
  const dragStartPanelY = useRef(0)
  const isPanelDragging = useRef(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)

  // Helper to get current transform Y value
  const getPanelTransformY = () => {
    if (!panelRef.current) return 0
    const style = window.getComputedStyle(panelRef.current)
    const matrix = new DOMMatrix(style.transform)
    return matrix.m42
  }

  // Mobile panel drag handlers
  const handlePanelTouchStart = (e: React.TouchEvent) => {
    if (!panelRef.current) return
    isPanelDragging.current = true
    dragStartY.current = e.touches[0].clientY
    dragStartPanelY.current = getPanelTransformY()

    // Disable transition for direct 1:1 movement
    panelRef.current.style.transition = 'none'
  }

  const handlePanelTouchMove = (e: React.TouchEvent) => {
    if (!isPanelDragging.current || !panelRef.current) return

    const currentY = e.touches[0].clientY
    const deltaY = currentY - dragStartY.current

    // Calculate new position (negative because up is negative Y in transform usually, 
    // but here we are using translateY from bottom. 
    // Actually typically translateY moves element down.
    // Let's look at the CSS: transform: translateY(calc(100% - 90px)) for collapsed.
    // 100% is down. So positive Y moves down.

    const newY = dragStartPanelY.current + deltaY

    // Constrain:
    // Min: 0 (Authorized expanded state)
    // Max: window.innerHeight * 0.7 (Approx collapsed height offset)
    // Actually let's just add resistance if going up past 0

    if (newY < 0) {
      // Resistance when pulling up past expanded
      const resistance = 0.2
      panelRef.current.style.transform = `translateY(${newY * resistance}px)`
    } else {
      panelRef.current.style.transform = `translateY(${newY}px)`
    }
  }

  const handlePanelTouchEnd = (e: React.TouchEvent) => {
    if (!isPanelDragging.current || !panelRef.current) return
    isPanelDragging.current = false

    // Re-enable transition (match CSS)
    panelRef.current.style.transition = 'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1), box-shadow 0.5s ease'
    panelRef.current.style.transform = '' // Clear inline style to let class take over

    const currentY = e.changedTouches[0].clientY
    const deltaY = currentY - dragStartY.current

    // Determine snap
    if (Math.abs(deltaY) > 50) {
      if (deltaY > 0) {
        // Dragged down -> Collapse
        setPanelExpanded(false)
      } else {
        // Dragged up -> Expand
        setPanelExpanded(true)
      }
    } else {
      // Revert to current state if drag was small
      // No state change needed, just clearing the inline style does it
    }
  }

  const placedModelsRef = useRef<PlacedModel[]>([])
  const draggingRef = useRef<{
    root: TransformNode
    offset: Vector3
    planeY: number
    startPosition: Vector3
    originalColor: Map<AbstractMesh, any>
  } | null>(null)
  const snapGuidesRef = useRef<AbstractMesh[]>([])
  const dragTargetRef = useRef<Vector3 | null>(null)
  const isDraggingRef = useRef(false)
  const shadowGeneratorRef = useRef<any>(null)
  const directionalLightRef = useRef<DirectionalLight | null>(null)

  const [activeTab, setActiveTab] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null)
  const [previewModelId, setPreviewModelId] = useState<number | null>(null)
  const [placedCounts, setPlacedCounts] = useState<Record<number, number>>({})
  const [placementMode, setPlacementMode] = useState<'right' | 'left' | 'alternate'>('right')
  const [showMaterialPicker, setShowMaterialPicker] = useState(false)
  const [modelMaterials, setModelMaterials] = useState<Record<string, string>>({})
  const [showDocs, setShowDocs] = useState(false)

  const [panelExpanded, setPanelExpanded] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [showCameraMenu, setShowCameraMenu] = useState(false)
  const [showControls, setShowControls] = useState(false)
  const [toast, setToast] = useState<{
    open: boolean
    title: string
    description?: string
    type?: 'success' | 'error' | 'info'
  }>({
    open: false,
    title: '',
  })

  // Available fabric textures
  const fabricTextures = [
    'IF000_TILE.jpg',
    'IF011_TILE.jpg',
    'IF019_TILE.jpg',
    'IF020_TILE.jpg',
    'IF027_TILE.jpg',
    'IF033_TILE.jpg',
    'IF058_TILE.jpg',
    'IF059_TILE.jpg',
    'IF084_TILE.jpg',
    'IF101_TILE.jpg',
    'IF111_TILE.jpg',
    'IF112_TILE.jpg',
    'IF116_TILE.jpg',
    'IF141_TILE.jpg',
    'IF142_TILE.jpg',
    'IF147_TILE.jpg',
    'IF149_TILE.jpg',
    'IF231_TILE.jpg',
    'IF241_TILE.jpg',
    'IF250_TILE.jpg',
    'IF252_TILE.jpg',
    'IF272_TILE.jpg',
    'IF276_TILE.jpg',
  ]

  // Settings state
  const [settings, setSettings] = useState({
    snapItems: true,
    cameraAutoFraming: true,
    showMeasurements: true,
    showGrid: false,
    useImperialUnits: false,
    lockForEdit: false,
    showShadows: true,
    shadowIntensity: 0.4,
    dimEnvironment: false,
    environmentIntensity: 0.8,
  })

  // Keep settingsRef in sync with settings state
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  // Initialize Babylon scene
  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
    })
    engineRef.current = engine

    const scene = new Scene(engine)
    sceneRef.current = scene
    scene.clearColor = new Color4(0.98, 0.98, 0.98, 1)

    // Camera
    const camera = new ArcRotateCamera(
      'camera',
      Math.PI / 4,
      Math.PI / 3,
      25,
      Vector3.Zero(),
      scene
    )
    camera.attachControl(canvas, true)
    camera.lowerBetaLimit = 0.1
    camera.upperBetaLimit = Math.PI / 2 - 0.1
    camera.lowerRadiusLimit = 3
    camera.wheelPrecision = 30
    camera.panningSensibility = 100
    cameraRef.current = camera

    // Lights
    const hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene)
    hemiLight.intensity = 0.7

    const dirLight = new DirectionalLight('dirLight', new Vector3(-1, -2, -1), scene)
    dirLight.position = new Vector3(20, 40, 20)
    dirLight.intensity = 1.0
    dirLight.shadowEnabled = true
    directionalLightRef.current = dirLight

    // Shadow generator
    const { ShadowGenerator } = require('@babylonjs/core')
    const shadowGenerator = new ShadowGenerator(2048, dirLight)
    shadowGenerator.useBlurExponentialShadowMap = true
    shadowGenerator.blurKernel = 64
    shadowGenerator.darkness = settings.shadowIntensity
    shadowGenerator.setDarkness(settings.shadowIntensity)
    shadowGeneratorRef.current = shadowGenerator

    // Environment intensity
    scene.environmentIntensity = settings.environmentIntensity

    // Ground plane (for picking and shadows)
    const ground = MeshBuilder.CreateGround('ground', { width: 500, height: 500 }, scene)
    ground.isVisible = !settings.showGrid // Show when grid is off
    ground.isPickable = true
    ground.receiveShadows = true

    // Create subtle ground material
    const { StandardMaterial } = require('@babylonjs/core')
    const groundMat = new StandardMaterial('groundMat', scene)
    groundMat.diffuseColor = new Color3(0.95, 0.95, 0.95)
    groundMat.specularColor = new Color3(0.1, 0.1, 0.1)
    ground.material = groundMat

    // Pointer events
    scene.onPointerObservable.add(pointerInfo => {
      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERDOWN:
          handlePointerDown(pointerInfo, scene, camera, canvas)
          break
        case PointerEventTypes.POINTERMOVE:
          handlePointerMove(scene, camera)
          break
        case PointerEventTypes.POINTERUP:
          handlePointerUp(scene, camera, canvas)
          break
      }
    })

    engine.runRenderLoop(() => scene.render())

    const handleResize = () => engine.resize()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      engine.dispose()
      scene.dispose()
      modelTemplates.clear()
    }
  }, [])

  // Keyboard shortcuts for settings
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      const key = e.key.toLowerCase()

      switch (key) {
        case 's':
          setSettings(prev => ({ ...prev, snapItems: !prev.snapItems }))
          break
        case 'c':
          setSettings(prev => ({ ...prev, cameraAutoFraming: !prev.cameraAutoFraming }))
          break
        case 'm':
          setSettings(prev => ({ ...prev, showMeasurements: !prev.showMeasurements }))
          break
        case 'g':
          setSettings(prev => ({ ...prev, showGrid: !prev.showGrid }))
          break
        case 'u':
          setSettings(prev => ({ ...prev, useImperialUnits: !prev.useImperialUnits }))
          break
        case 'x':
          setSettings(prev => ({ ...prev, lockForEdit: !prev.lockForEdit }))
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [])

  // Handle pointer down - allow dragging even when snap is ON
  const handlePointerDown = (
    pointerInfo: any,
    scene: Scene,
    camera: ArcRotateCamera,
    canvas: HTMLCanvasElement
  ) => {
    // Prevent editing if lock for edit is enabled
    if (settingsRef.current.lockForEdit) return

    // We allow dragging even if snapItems is enabled now
    // if (settings.snapItems) return

    const pick = scene.pick(scene.pointerX, scene.pointerY)
    if (!pick?.pickedMesh) return

    // Find parent root node
    let node: any = pick.pickedMesh
    let foundRoot: TransformNode | null = null
    while (node) {
      // Check for metadata flag instead of string matching to avoid picking child meshes
      if (node.metadata?.isPlacedRoot) {
        foundRoot = node
        break
      }
      node = node.parent
    }

    if (!foundRoot) return

    const planeY = foundRoot.position.y
    const ray = pick.ray
    if (!ray) return

    const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
    const distance = ray.intersectsPlane(plane)
    if (!distance) return

    const pickPoint = ray.origin.add(ray.direction.scale(distance))

    // Store original colors (no longer adding highlight effect)
    const originalColors = new Map<AbstractMesh, any>()
    const meshes = scene.meshes.filter(
      m => (m.parent === foundRoot || m.parent?.parent === foundRoot) && m.isVisible
    )
    meshes.forEach(mesh => {
      if (mesh.material) {
        originalColors.set(mesh, (mesh.material as any).emissiveColor?.clone())
      }
    })

    // Set selection
    setSelectedInstanceId(foundRoot.name)

    // Update bounding box colors based on selection
    updateBoundingBoxColors(scene, foundRoot.name)

    draggingRef.current = {
      root: foundRoot,
      offset: foundRoot.position.subtract(pickPoint),
      planeY,
      startPosition: foundRoot.position.clone(),
      originalColor: originalColors,
    }
    dragTargetRef.current = foundRoot.position.clone()
    isDraggingRef.current = true
    canvas.style.cursor = 'grabbing'
    camera.detachControl()
  }

  // Helper to check if models collide (overlap in 3D space)
  const checkCollision = (
    posA: Vector3,
    boundsA: { min: Vector3; max: Vector3 },
    posB: Vector3,
    boundsB: { min: Vector3; max: Vector3 }
  ): boolean => {
    const minA = boundsA.min.add(posA)
    const maxA = boundsA.max.add(posA)
    const minB = boundsB.min.add(posB)
    const maxB = boundsB.max.add(posB)

    return (
      minA.x < maxB.x &&
      maxA.x > minB.x &&
      minA.y < maxB.y &&
      maxA.y > minB.y &&
      minA.z < maxB.z &&
      maxA.z > minB.z
    )
  }

  // Connector Point Snapping Logic
  interface SnapPoint {
    position: Vector3
    type: 'front' | 'back' | 'left' | 'right'
    normal: Vector3
  }

  // Get connection points in world space (Oriented Bounding Box)
  function getSnapPoints(root: TransformNode, scene: Scene): SnapPoint[] | null {
    // 1. Calculate Local Bounds (relative to root)
    // We assume the root scale is 1,1,1 for simplicity in this logic,
    // or we apply scale to the dimensions.

    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0) return null

    // Initialize with extreme values
    let min = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE)
    let max = new Vector3(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE)

    // Calculate bounds in LOCAL space of the root
    // We do this by taking each mesh's local coords (if they are direct children)
    // or by taking World coords and transforming by the inverse of the Root World Matrix.
    // The inverse method is robust for any hierarchy.

    const rootWorldMatrix = root.computeWorldMatrix(true)
    const invertRootWorldParams = rootWorldMatrix.clone().invert()

    let hasBounds = false

    meshes.forEach(m => {
      const boundingInfo = m.getBoundingInfo()
      if (!boundingInfo) return

      // Get world corners of the mesh's OBB
      const corners = boundingInfo.boundingBox.vectorsWorld

      // Transform each corner into the Root's Local Space
      corners.forEach(corner => {
        const localPos = Vector3.TransformCoordinates(corner, invertRootWorldParams)
        min = Vector3.Minimize(min, localPos)
        max = Vector3.Maximize(max, localPos)
        hasBounds = true
      })
    })

    if (!hasBounds) return null

    // 2. Define Connector Points in LOCAL Space
    const center = min.add(max).scale(0.5)
    // Adjust center Y to be the floor if needed, or mid-height.
    // Usually dragging is on XZ plane, so we care about the XZ center.

    // Points: Right (+X), Left (-X), Front (+Z), Back (-Z)
    // note: In BabylonJS +Z is usually discrete "Forward" but depends on model import.
    // We will rely on the computed box.

    const localPoints = [
      { pos: new Vector3(max.x, center.y, center.z), type: 'right', normal: new Vector3(1, 0, 0) },
      { pos: new Vector3(min.x, center.y, center.z), type: 'left', normal: new Vector3(-1, 0, 0) },
      { pos: new Vector3(center.x, center.y, max.z), type: 'front', normal: new Vector3(0, 0, 1) },
      { pos: new Vector3(center.x, center.y, min.z), type: 'back', normal: new Vector3(0, 0, -1) },
    ]

    // 3. Transform Points to WORLD Space
    // Rotation is automatically handled by the matrix transform
    return localPoints.map(p => ({
      position: Vector3.TransformCoordinates(p.pos, rootWorldMatrix),
      type: p.type as any,
      normal: Vector3.TransformNormal(p.normal, rootWorldMatrix).normalize(),
    }))
  }

  // Handle pointer move
  const handlePointerMove = (scene: Scene, camera: ArcRotateCamera) => {
    // Update cursor for hoverable models when not dragging
    if (!draggingRef.current) {
      const pick = scene.pick(scene.pointerX, scene.pointerY)
      if (pick?.pickedMesh) {
        let node: any = pick.pickedMesh
        let isPlacedModel = false
        while (node) {
          if (node.metadata?.isPlacedRoot) {
            isPlacedModel = true
            break
          }
          node = node.parent
        }
        const canvas = scene.getEngine().getRenderingCanvas()
        if (canvas) {
          // Don't show grab cursor if lock is enabled
          canvas.style.cursor =
            isPlacedModel && !settingsRef.current.lockForEdit ? 'grab' : 'default'
        }
      }
    }

    if (!draggingRef.current) return
    // We allow dragging even if snapItems is enabled now
    // if (settings.snapItems) { ... }

    // Connector Point Snapping Logic removed (hoisted)

    const { root, offset, planeY } = draggingRef.current
    const ray = scene.createPickingRay(scene.pointerX, scene.pointerY, Matrix.Identity(), camera)
    const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
    const distance = ray.intersectsPlane(plane)
    if (!distance) return

    const pickPoint = ray.origin.add(ray.direction.scale(distance))
    let newPos = pickPoint.add(offset)
    newPos.y = planeY

    // Grid Snapping (when grid is visible)
    if (settings.showGrid) {
      const gridSize = 1.0 // Match the grid division size
      newPos.x = Math.round(newPos.x / gridSize) * gridSize
      newPos.z = Math.round(newPos.z / gridSize) * gridSize
    }

    // Calculate tentative Snap Points at Proposed Position
    const proposedPos = newPos.clone()

    // Check closest snap point
    let bestSnapVec: Vector3 | null = null
    let minSnapDist = 2.5 // Snap threshold distance

    // We need current snap points at the proposed position
    // Since we don't want to move the mesh yet, we can approximate by calculating current points and offsetting them
    const currentRealBounds = getBoundsWorld(root, scene)

    if (currentRealBounds) {
      // Calculate points at current location
      const currentSnapPoints = getSnapPoints(root, scene)

      if (currentSnapPoints) {
        // Shift points to proposed location for calculation
        const delta = proposedPos.subtract(root.position)
        currentSnapPoints.forEach(p => p.position.addInPlace(delta))

        // Compare with other models
        for (const model of placedModelsRef.current) {
          if (model.rootNode === root) continue

          const otherPoints = getSnapPoints(model.rootNode, scene)
          if (!otherPoints) continue

          for (const myPoint of currentSnapPoints) {
            for (const otherPoint of otherPoints) {
              const dist = Vector3.Distance(myPoint.position, otherPoint.position)
              if (dist < minSnapDist) {
                minSnapDist = dist
                bestSnapVec = otherPoint.position.subtract(myPoint.position)
              }
            }
          }
        }
      }
    }

    // Apply Snap (only X and Z, keep Y at ground level)
    if (bestSnapVec) {
      newPos.x += bestSnapVec.x
      newPos.z += bestSnapVec.z
      // Don't apply Y snap to keep model on ground
    }

    // Ensure Y stays at the original ground level (planeY)
    newPos.y = planeY

    // Update visual position
    dragTargetRef.current = newPos.clone()
    const lerpFactor = 0.4
    root.position = Vector3.Lerp(root.position, newPos, lerpFactor)
    // Keep Y exactly at planeY during drag
    root.position.y = planeY

    // Update bounding box position for this model
    updateBoundingBoxPosition(root, scene)

    // Show snap guides - DISABLED to hide orange lines and blue points
    // updateSnapGuides(root, scene)

    // Update measurements during drag
    updateTotalDimensions()
  }

  // Handle pointer up
  const handlePointerUp = (scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement) => {
    if (draggingRef.current) {
      const { root, originalColor } = draggingRef.current

      // Snap to final target position
      if (dragTargetRef.current) {
        root.position = dragTargetRef.current.clone()
      }

      // Apply final exact snap
      applyFinalSnap(root, scene)

      // Final check: ensure model is on ground
      ensureModelOnGround(root, scene)

      // Update final bounding box position
      updateBoundingBoxPosition(root, scene)

      // Restore original colors
      originalColor.forEach((color, mesh) => {
        if (mesh.material) {
          ; (mesh.material as any).emissiveColor = color || new Color3(0, 0, 0)
        }
      })

      // Clear snap guides
      clearSnapGuides()

      // Update placed model bounds in ref
      updatePlacedModelBounds(root)

      draggingRef.current = null
      dragTargetRef.current = null
      isDraggingRef.current = false
      canvas.style.cursor = 'default'
      camera.attachControl(canvas, true)
    }
  }

  // Update bounding box wireframe position when dragging
  const updateBoundingBoxPosition = (root: TransformNode, scene: Scene) => {
    const instanceId = root.name
    const bboxMesh = scene.getMeshByName(`${instanceId}_bbox`)
    if (!bboxMesh) return

    // Get current world bounds of the model
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return

    meshes.forEach(m => m.computeWorldMatrix(true))

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    // Dispose old bbox and create new one at updated position
    bboxMesh.dispose()

    const bboxLines: Vector3[][] = [
      [new Vector3(min.x, min.y, min.z), new Vector3(max.x, min.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, min.y, max.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(min.x, min.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, min.y, min.z)],
      [new Vector3(min.x, max.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, max.y, min.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(max.x, max.y, max.z), new Vector3(min.x, max.y, max.z)],
      [new Vector3(min.x, max.y, max.z), new Vector3(min.x, max.y, min.z)],
      [new Vector3(min.x, min.y, min.z), new Vector3(min.x, max.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, max.y, max.z)],
    ]

    const newBbox = MeshBuilder.CreateLineSystem(`${instanceId}_bbox`, { lines: bboxLines }, scene)

    // Set color based on selection
    const isSelected = instanceId === selectedInstanceId
      ; (newBbox as any).color = isSelected ? new Color3(0, 0.6, 1) : new Color3(0.2, 0.8, 0.3)

    newBbox.isPickable = false
    newBbox.isVisible = false // Hide bounding box
  }

  // Update all bounding box colors
  const updateBoundingBoxColors = (scene: Scene, selectedId: string | null) => {
    placedModelsRef.current.forEach(model => {
      const bbox = scene.getMeshByName(`${model.id}_bbox`)
      if (bbox) {
        const isSelected = model.id === selectedId
          ; (bbox as any).color = isSelected ? new Color3(0, 0.6, 1) : new Color3(0.2, 0.8, 0.3)
        bbox.isVisible = false // Keep bounding boxes hidden
      }
    })
  }

  // Show snap guides (connection lines) - DISABLED
  const updateSnapGuides = (root: TransformNode, scene: Scene) => {
    // Snap guides disabled - no orange lines or blue points will be shown
    clearSnapGuides()
    return

    /* DISABLED SNAP GUIDE VISUALIZATION
    const snapThreshold = 3.0 // Visual threshold can be larger than magnetic threshold
    const currentSnapPoints = getSnapPoints(root, scene)
    if (!currentSnapPoints) return

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const otherPoints = getSnapPoints(model.rootNode, scene)
      if (!otherPoints) continue

      for (const myPoint of currentSnapPoints) {
        for (const otherPoint of otherPoints) {
          const dist = Vector3.Distance(myPoint.position, otherPoint.position)

          if (dist < snapThreshold) {
            // Draw a connector line
            const guideLines: Vector3[][] = [
              [myPoint.position, otherPoint.position]
            ]

            const guide = MeshBuilder.CreateLineSystem('snapGuide', { lines: guideLines }, scene)
              ; (guide as any).color = new Color3(1, 0.5, 0) // Orange
            guide.isPickable = false
            snapGuidesRef.current.push(guide)

            // Draw a small sphere at the snap target
            const sphere = MeshBuilder.CreateSphere('snapPoint', { diameter: 0.3 }, scene)
            sphere.position = otherPoint.position
            const mat = new (require('@babylonjs/core').StandardMaterial)('snapMat', scene)
            mat.emissiveColor = new Color3(0, 0.8, 1) // Cyan
            sphere.material = mat
            sphere.isPickable = false
            snapGuidesRef.current.push(sphere)
          }
        }
      }
    }
    */
  }

  // Clear snap guide visuals
  const clearSnapGuides = () => {
    snapGuidesRef.current.forEach(guide => guide.dispose())
    snapGuidesRef.current = []
  }

  // Apply final exact snap
  const applyFinalSnap = (root: TransformNode, scene: Scene) => {
    const minSnapDist = 1.0 // Smaller threshold for final check

    const currentSnapPoints = getSnapPoints(root, scene)
    if (!currentSnapPoints) return

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const otherPoints = getSnapPoints(model.rootNode, scene)
      if (!otherPoints) continue

      let bestVec: Vector3 | null = null
      let closestInfo = minSnapDist

      for (const myPoint of currentSnapPoints) {
        for (const otherPoint of otherPoints) {
          const dist = Vector3.Distance(myPoint.position, otherPoint.position)
          if (dist < closestInfo) {
            closestInfo = dist
            bestVec = otherPoint.position.subtract(myPoint.position)
          }
        }
      }

      if (bestVec) {
        // Only apply X and Z snap, keep Y unchanged to maintain ground position
        root.position.x += bestVec.x
        root.position.z += bestVec.z
        // Don't apply bestVec.y to keep model on ground
        break
      }
    }

    // Ensure model stays on ground after snap
    ensureModelOnGround(root, scene)
  }

  // Helper function to ensure a model sits on the ground (y=0)
  const ensureModelOnGround = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0) return

    meshes.forEach(m => m.computeWorldMatrix(true))

    let minY = Infinity
    for (const mesh of meshes) {
      const bb = mesh.getBoundingInfo().boundingBox
      minY = Math.min(minY, bb.minimumWorld.y)
    }

    // Adjust position so bottom of model is at y=0
    if (Math.abs(minY) > 0.001) {
      root.position.y -= minY
      root.computeWorldMatrix(true)
      meshes.forEach(m => m.computeWorldMatrix(true))
    }
  }

  // Update placed model bounds after drag
  const updatePlacedModelBounds = (root: TransformNode) => {
    const scene = sceneRef.current
    if (!scene) return

    const placedModel = placedModelsRef.current.find(m => m.rootNode === root)
    if (!placedModel) return

    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return

    meshes.forEach(m => m.computeWorldMatrix(true))

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    placedModel.boundingBox = { min, max }
  }

  // Snap to neighbors
  const snapToNeighbors = (root: TransformNode, scene: Scene) => {
    const threshold = 50
    const currentBounds = getBoundsWorld(root, scene)
    if (!currentBounds) return

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const neighborBounds = getBoundsWorld(model.rootNode, scene)
      if (!neighborBounds) continue

      // X-axis snapping
      const gapRightToLeft = Math.abs(currentBounds.max.x - neighborBounds.min.x)
      if (gapRightToLeft < threshold) {
        root.position.x += neighborBounds.min.x - currentBounds.max.x
        return
      }

      const gapLeftToRight = Math.abs(currentBounds.min.x - neighborBounds.max.x)
      if (gapLeftToRight < threshold) {
        root.position.x += neighborBounds.max.x - currentBounds.min.x
        return
      }

      // Z-axis snapping
      const gapFrontToBack = Math.abs(currentBounds.max.z - neighborBounds.min.z)
      if (gapFrontToBack < threshold) {
        root.position.z += neighborBounds.min.z - currentBounds.max.z
        return
      }

      const gapBackToFront = Math.abs(currentBounds.min.z - neighborBounds.max.z)
      if (gapBackToFront < threshold) {
        root.position.z += neighborBounds.max.z - currentBounds.min.z
        return
      }
    }
  }

  // Get bounding box in world space
  const getBoundsWorld = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m => (m.parent === root || m.parent?.parent === root) && m.isVisible
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return null

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    return { min, max }
  }

  // Grid effect
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const existingGrid = scene.getTransformNodeByName('__gridRoot')
    if (existingGrid) {
      existingGrid.setEnabled(settings.showGrid)
      return
    }

    if (settings.showGrid) {
      const gridRoot = new TransformNode('__gridRoot', scene)
      const size = 100
      const divisions = 100 // Finer grid (1 unit per cell)
      const half = size / 2
      const step = size / divisions
      const lines: Vector3[][] = []

      // Main grid lines
      for (let i = 0; i <= divisions; i++) {
        const pos = -half + i * step
        lines.push([new Vector3(pos, 0, -half), new Vector3(pos, 0, half)])
        lines.push([new Vector3(-half, 0, pos), new Vector3(half, 0, pos)])
      }

      const gridMesh = MeshBuilder.CreateLineSystem('gridLines', { lines }, scene)
        ; (gridMesh as any).color = new Color3(0.85, 0.85, 0.85)
      gridMesh.isPickable = false
      gridMesh.parent = gridRoot
    }
  }, [settings.showGrid])

  // Update mesh pickability when snap setting changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Update all placed meshes pickability - always true now
    scene.meshes.forEach(mesh => {
      if ((mesh as any).metadata?.isPlaced) {
        mesh.isPickable = true
      }
    })
  }, [settings.snapItems])

  // Helper function to format measurements based on unit preference
  const formatMeasurement = (valueInMeters: number): string => {
    if (settings.useImperialUnits) {
      // Convert meters to inches
      const inches = valueInMeters * 39.3701
      const feet = Math.floor(inches / 12)
      const remainingInches = Math.round(inches % 12)

      if (feet > 0) {
        return remainingInches > 0 ? `${feet}' ${remainingInches}"` : `${feet}'`
      }
      return `${Math.round(inches)}"`
    } else {
      // Metric: show in millimeters
      return `${(valueInMeters * 1000).toFixed(0)} mm`
    }
  }

  // Function to update total dimensions for all placed models
  const updateTotalDimensions = () => {
    const scene = sceneRef.current
    if (!scene) return

    // Remove existing total dimension displays
    const existingTotal = scene.getTransformNodeByName('__totalDimensions')
    if (existingTotal) {
      existingTotal.getChildMeshes().forEach(m => m.dispose())
      existingTotal.dispose()
    }

    if (placedModelsRef.current.length === 0 || !settings.showMeasurements) return

    // Calculate total bounds
    const bounds = calculateSceneBounds()
    if (!bounds) return

    const { min, max } = bounds
    const width = max.x - min.x
    const height = max.y - min.y
    const depth = max.z - min.z

    const { DynamicTexture } = require('@babylonjs/core')
    const { StandardMaterial } = require('@babylonjs/core')

    const offset = 0.6 // Distance from the model
    const tickSize = 0.1 // Size of the end ticks
    const lineColor = new Color3(0.1, 0.1, 0.1) // Dark grey/black
    const totalRoot = new TransformNode('__totalDimensions', scene)

    // Helper to create text label
    const createLabel = (text: string, position: Vector3, opts?: { flat?: boolean }) => {
      const uid = Math.floor(Math.random() * 1000000)
      const labelPlane = MeshBuilder.CreatePlane(`label_${uid}`, { width: 1.0, height: 0.3 }, scene)
      labelPlane.position = position

      // Optionally render flat on the ground (no billboard) or billboard to face camera
      if (opts?.flat) {
        // Flat: lie on the ground but rotate around Y each frame to face the camera
        labelPlane.billboardMode = 0
        labelPlane.rotation.x = Math.PI / 2
        // small lift to avoid z-fighting with ground
        labelPlane.position.y = Math.max(position.y, min.y + 0.01)
      } else {
        // Upright billboard that only rotates around Y so text stays readable (no upside-down flipping)
        labelPlane.billboardMode = 2 // BillboardMode.Y
      }

      // Ensure labels render on top of geometry so they don't get occluded
      labelPlane.renderingGroupId = 2
      labelPlane.isPickable = false
      labelPlane.parent = totalRoot

      // Use a smaller dynamic texture (still high enough res for crisp text)
      const texture = new DynamicTexture(`label_tex_${uid}`, { width: 512, height: 128 }, scene)
      texture.hasAlpha = true
      const ctx = texture.getContext()
      ctx.clearRect(0, 0, 512, 128)
      // Use the project's UI font (Montserrat) and larger size for better readability
      ctx.font = '600 42px "Montserrat", sans-serif'
      ctx.fillStyle = '#000000'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, 256, 64)
      texture.update()

      // Create a small semi-transparent background behind the label so lines don't cut through it.
      // Use smaller sizes so the bg doesn't block too much of the scene.
      // Background sized to match the smaller label plane
      const bgWidth = opts?.flat ? 0.9 : 0.8
      const bgHeight = opts?.flat ? 0.28 : 0.25
      const bgPlane = MeshBuilder.CreatePlane(
        `label_bg_${uid}`,
        { width: bgWidth, height: bgHeight },
        scene
      )
      // Position background slightly behind the label relative to camera to avoid z-fighting.
      const camForBg = scene.activeCamera
      if (opts?.flat) {
        // Flat background lies on ground and follows label rotation on Y
        bgPlane.rotation.x = Math.PI / 2
        bgPlane.position = labelPlane.position.clone()
        bgPlane.position.y = Math.max(labelPlane.position.y, min.y + 0.005)
      } else {
        // For billboarded labels, offset background slightly along camera direction
        if (camForBg) {
          const dir = labelPlane.position.subtract(camForBg.position).normalize()
          bgPlane.position = labelPlane.position.add(dir.scale(-0.02))
        } else {
          bgPlane.position = labelPlane.position.add(new Vector3(0, 0, -0.02))
        }
      }
      bgPlane.isPickable = false
      // Draw background in earlier rendering group so label (group 2) sits above it
      bgPlane.renderingGroupId = 1
      bgPlane.parent = totalRoot

      const bgMat = new StandardMaterial(`label_bg_mat_${uid}`, scene)
      bgMat.diffuseColor = new Color3(1, 1, 1)
      bgMat.emissiveColor = new Color3(1, 1, 1)
      bgMat.alpha = 0.95
      bgMat.disableLighting = true
      bgMat.backFaceCulling = false
      bgPlane.material = bgMat

      const mat = new StandardMaterial(`label_mat_${uid}`, scene)
      mat.diffuseTexture = texture
        // Use the alpha channel of the diffuse texture for transparency
        ; (mat as any).useAlphaFromDiffuseTexture = true
      mat.emissiveColor = new Color3(0.0, 0.0, 0.0)
      mat.disableLighting = true
      mat.backFaceCulling = false
        // Draw labels on top of the scene by disabling depth write
        ; (mat as any).disableDepthWrite = true
      labelPlane.material = mat

      // If flat, keep the label and its background rotated to face the camera around Y
      if (opts?.flat) {
        const rotationOffset = 0
        const observer = scene.onBeforeRenderObservable.add(() => {
          // Clean up observer if the plane was disposed
          if (labelPlane.isDisposed()) {
            scene.onBeforeRenderObservable.remove(observer)
            return
          }
          const cam = scene.activeCamera
          if (!cam) return
          const dx = cam.position.x - labelPlane.position.x
          const dz = cam.position.z - labelPlane.position.z
          // Compute angle so the front of the plane faces the camera
          const angleY = Math.atan2(dx, dz) + rotationOffset
          labelPlane.rotation.y = angleY
          // Keep background aligned with the label
          if (!bgPlane.isDisposed()) bgPlane.rotation.y = angleY
        })
        // Initialize orientation immediately
        const camInit = scene.activeCamera
        if (camInit) {
          const dx = camInit.position.x - labelPlane.position.x
          const dz = camInit.position.z - labelPlane.position.z
          labelPlane.rotation.y = Math.atan2(dx, dz) + rotationOffset
          if (!bgPlane.isDisposed()) bgPlane.rotation.y = labelPlane.rotation.y
        }
      }

      return labelPlane
    }

    // --- WIDTH (Along X axis, static position at front) ---
    // Line along X axis, always at the front (min Z) regardless of camera rotation
    const widthY = min.y
    const widthZ = min.z - offset // Always at front (minimum Z)

    const widthLine = MeshBuilder.CreateLines(
      'totalDim_width',
      {
        points: [new Vector3(min.x, widthY, widthZ), new Vector3(max.x, widthY, widthZ)],
      },
      scene
    )
    widthLine.color = lineColor
    widthLine.parent = totalRoot

    // Ticks for Width (Vertical)
    const widthTick1 = MeshBuilder.CreateLines(
      'totalDim_width_tick1',
      {
        points: [
          new Vector3(min.x, widthY - tickSize, widthZ),
          new Vector3(min.x, widthY + tickSize, widthZ),
        ],
      },
      scene
    )
    widthTick1.color = lineColor
    widthTick1.parent = totalRoot

    const widthTick2 = MeshBuilder.CreateLines(
      'totalDim_width_tick2',
      {
        points: [
          new Vector3(max.x, widthY - tickSize, widthZ),
          new Vector3(max.x, widthY + tickSize, widthZ),
        ],
      },
      scene
    )
    widthTick2.color = lineColor
    widthTick2.parent = totalRoot

    // Width Label - flat on the ground at the front
    createLabel(formatMeasurement(width), new Vector3((min.x + max.x) / 2, min.y + 0.01, widthZ), {
      flat: true,
    })

    // --- HEIGHT (Along Y axis, static position at left-front corner) ---
    // Line along Y axis, always at the left-front corner regardless of camera rotation
    const heightX = min.x - offset // Always at left side (minimum X)
    const heightZ = min.z - offset // Always at front (minimum Z)

    const heightLine = MeshBuilder.CreateLines(
      'totalDim_height',
      {
        points: [new Vector3(heightX, min.y, heightZ), new Vector3(heightX, max.y, heightZ)],
      },
      scene
    )
    heightLine.color = lineColor
    heightLine.parent = totalRoot

    // Ticks for Height (Horizontal along X)
    const heightTick1 = MeshBuilder.CreateLines(
      'totalDim_height_tick1',
      {
        points: [
          new Vector3(heightX - tickSize, min.y, heightZ),
          new Vector3(heightX + tickSize, min.y, heightZ),
        ],
      },
      scene
    )
    heightTick1.color = lineColor
    heightTick1.parent = totalRoot

    const heightTick2 = MeshBuilder.CreateLines(
      'totalDim_height_tick2',
      {
        points: [
          new Vector3(heightX - tickSize, max.y, heightZ),
          new Vector3(heightX + tickSize, max.y, heightZ),
        ],
      },
      scene
    )
    heightTick2.color = lineColor
    heightTick2.parent = totalRoot

    // Height Label - upright billboard
    createLabel(formatMeasurement(height), new Vector3(heightX - 0.5, (min.y + max.y) / 2, heightZ))

    // --- DEPTH (Along Z axis, static position at right side) ---
    // Line along Z axis, always at the right (max X) regardless of camera rotation
    const depthX = max.x + offset // Always at right side (maximum X)
    const depthY = min.y

    const depthLine = MeshBuilder.CreateLines(
      'totalDim_depth',
      {
        points: [new Vector3(depthX, depthY, min.z), new Vector3(depthX, depthY, max.z)],
      },
      scene
    )
    depthLine.color = lineColor
    depthLine.parent = totalRoot

    // Ticks for Depth (Horizontal along X)
    const depthTick1 = MeshBuilder.CreateLines(
      'totalDim_depth_tick1',
      {
        points: [
          new Vector3(depthX - tickSize, depthY, min.z),
          new Vector3(depthX + tickSize, depthY, min.z),
        ],
      },
      scene
    )
    depthTick1.color = lineColor
    depthTick1.parent = totalRoot

    const depthTick2 = MeshBuilder.CreateLines(
      'totalDim_depth_tick2',
      {
        points: [
          new Vector3(depthX - tickSize, depthY, max.z),
          new Vector3(depthX + tickSize, depthY, max.z),
        ],
      },
      scene
    )
    depthTick2.color = lineColor
    depthTick2.parent = totalRoot

    // Depth Label - flat on the ground at the right side
    createLabel(formatMeasurement(depth), new Vector3(depthX + 0.5, depthY, (min.z + max.z) / 2), {
      flat: true,
    })
  }

  // Shadow control effect
  useEffect(() => {
    const shadowGen = shadowGeneratorRef.current
    if (!shadowGen) return

    if (settings.showShadows) {
      shadowGen.setDarkness(settings.shadowIntensity)
    } else {
      shadowGen.setDarkness(0)
    }
  }, [settings.showShadows, settings.shadowIntensity])

  // Dimming effect
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    if (settings.dimEnvironment) {
      scene.environmentIntensity = 0.3
      const hemiLight = scene.getLightByName('hemiLight')
      if (hemiLight) hemiLight.intensity = 0.3
    } else {
      scene.environmentIntensity = settings.environmentIntensity
      const hemiLight = scene.getLightByName('hemiLight')
      if (hemiLight) hemiLight.intensity = 0.7
    }
  }, [settings.dimEnvironment, settings.environmentIntensity])

  // Measurement visibility effect
  useEffect(() => {
    updateTotalDimensions()
  }, [settings.showMeasurements, settings.useImperialUnits])

  // Load model template
  const loadModelTemplate = async (
    modelId: number
  ): Promise<{ meshes: AbstractMesh[]; bounds: { min: Vector3; max: Vector3 } }> => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not ready')

    if (modelTemplates.has(modelId)) {
      return modelTemplates.get(modelId)!
    }

    const modelPath = `/Models [ UK ]/Model_${modelId}.glb`
    const fullPath = `${window.location.origin}${modelPath}`

    const response = await fetch(fullPath, { method: 'HEAD' })
    if (!response.ok) throw new Error(`Model not found: ${modelPath}`)

    const result = await SceneLoader.ImportMeshAsync('', fullPath, '', scene)
    const meshes = result.meshes.filter(m => m.name !== '__root__') as AbstractMesh[]

    console.log(`Loaded model ${modelId}:`, {
      totalMeshes: result.meshes.length,
      filteredMeshes: meshes.length,
      meshNames: meshes.map(m => m.name),
    })

    if (meshes.length === 0) {
      throw new Error(`No meshes found in model: ${modelPath}`)
    }

    // Force compute world matrices before getting bounds
    meshes.forEach(m => m.computeWorldMatrix(true))

    // Calculate bounds
    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    // Hide templates
    meshes.forEach(mesh => {
      mesh.isVisible = false
      mesh.isPickable = false
        ; (mesh as any).metadata = { isTemplate: true, modelId }
    })

    const template = { meshes, bounds: { min, max } }
    modelTemplates.set(modelId, template)
    return template
  }

  // Calculate scene bounds
  const calculateSceneBounds = () => {
    const scene = sceneRef.current
    if (!scene) return null

    const meshes = scene.meshes.filter(m => m.isVisible && (m as any).metadata?.isPlaced)
    if (meshes.length === 0) return null

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }
    return { min, max }
  }

  // Frame camera
  const frameCameraToFit = () => {
    const scene = sceneRef.current
    const camera = cameraRef.current
    if (!scene || !camera) return

    const bounds = calculateSceneBounds()
    if (!bounds) {
      camera.setTarget(Vector3.Zero())
      camera.radius = 20
      return
    }

    const center = Vector3.Center(bounds.min, bounds.max)
    const size = bounds.max.subtract(bounds.min)
    const maxDim = Math.max(size.x, size.y, size.z)

    camera.setTarget(center)
    camera.radius = Math.max(maxDim * 1.8, 15)
  }

  // Camera view presets with smooth animation
  const setCameraView = (view: 'front' | 'top' | 'left' | 'right' | 'center') => {
    const camera = cameraRef.current
    const scene = sceneRef.current
    if (!camera || !scene) return

    const bounds = calculateSceneBounds()
    const center = bounds ? Vector3.Center(bounds.min, bounds.max) : Vector3.Zero()
    const size = bounds ? bounds.max.subtract(bounds.min) : new Vector3(10, 10, 10)
    const maxDim = Math.max(size.x, size.y, size.z)
    const distance = Math.max(maxDim * 1.8, 15)

    // Import Animation for smooth transitions
    const { Animation } = require('@babylonjs/core')

    let targetAlpha = camera.alpha
    let targetBeta = camera.beta
    let targetRadius = distance

    switch (view) {
      case 'front':
        targetAlpha = Math.PI / 2 // 90 degrees
        targetBeta = Math.PI / 3 // 60 degrees
        break
      case 'top':
        targetAlpha = camera.alpha // Keep current rotation
        targetBeta = 0.1 // Almost top-down
        break
      case 'left':
        targetAlpha = Math.PI // 180 degrees
        targetBeta = Math.PI / 3
        break
      case 'right':
        targetAlpha = 0
        targetBeta = Math.PI / 3
        break
      case 'center':
        frameCameraToFit()
        setShowCameraMenu(false)
        return
    }

    // Animate camera target
    const targetAnimation = new Animation(
      'cameraTargetAnimation',
      'target',
      60,
      Animation.ANIMATIONTYPE_VECTOR3,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    targetAnimation.setKeys([
      { frame: 0, value: camera.target.clone() },
      { frame: 60, value: center },
    ])

    // Animate alpha (horizontal rotation)
    const alphaAnimation = new Animation(
      'cameraAlphaAnimation',
      'alpha',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    alphaAnimation.setKeys([
      { frame: 0, value: camera.alpha },
      { frame: 60, value: targetAlpha },
    ])

    // Animate beta (vertical rotation)
    const betaAnimation = new Animation(
      'cameraBetaAnimation',
      'beta',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    betaAnimation.setKeys([
      { frame: 0, value: camera.beta },
      { frame: 60, value: targetBeta },
    ])

    // Animate radius (zoom)
    const radiusAnimation = new Animation(
      'cameraRadiusAnimation',
      'radius',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    radiusAnimation.setKeys([
      { frame: 0, value: camera.radius },
      { frame: 60, value: targetRadius },
    ])

    // Apply easing for smooth animation
    const easingFunction = new (require('@babylonjs/core').CubicEase)()
    easingFunction.setEasingMode(require('@babylonjs/core').EasingFunction.EASINGMODE_EASEINOUT)

    targetAnimation.setEasingFunction(easingFunction)
    alphaAnimation.setEasingFunction(easingFunction)
    betaAnimation.setEasingFunction(easingFunction)
    radiusAnimation.setEasingFunction(easingFunction)

    // Run animations
    scene.beginDirectAnimation(
      camera,
      [targetAnimation, alphaAnimation, betaAnimation, radiusAnimation],
      0,
      60,
      false
    )

    setShowCameraMenu(false)
  }

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error('Error attempting to enable fullscreen:', err)
      })
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      }
    }
  }

  // Preview model with bounding box
  const previewModel = async (modelId: number) => {
    const scene = sceneRef.current
    if (!scene) return

    // Clear previous preview
    clearPreview()

    setIsLoading(true)
    try {
      const template = await loadModelTemplate(modelId)
      const { bounds } = template

      // Create preview bounding box
      const previewRoot = new TransformNode(`preview_${modelId}`, scene)
        ; (previewRoot as any).metadata = { isPreview: true, modelId }

      const center = Vector3.Center(bounds.min, bounds.max)
      const width = bounds.max.x - bounds.min.x
      const height = bounds.max.y - bounds.min.y
      const depth = bounds.max.z - bounds.min.z

      // Position preview
      const sceneBounds = calculateSceneBounds()
      let posX = 0
      if (sceneBounds) {
        if (placementMode === 'left') {
          posX = sceneBounds.min.x - width / 2 - 0.5
        } else {
          posX = sceneBounds.max.x + width / 2 + 0.5
        }
        previewRoot.position.z = (sceneBounds.min.z + sceneBounds.max.z) / 2
      }
      previewRoot.position.x = posX
      previewRoot.position.y = center.y

      // Create bounding box wireframe
      const halfW = width / 2
      const halfH = height / 2
      const halfD = depth / 2

      const lines: Vector3[][] = [
        // Bottom
        [new Vector3(-halfW, -halfH, -halfD), new Vector3(halfW, -halfH, -halfD)],
        [new Vector3(halfW, -halfH, -halfD), new Vector3(halfW, -halfH, halfD)],
        [new Vector3(halfW, -halfH, halfD), new Vector3(-halfW, -halfH, halfD)],
        [new Vector3(-halfW, -halfH, halfD), new Vector3(-halfW, -halfH, -halfD)],
        // Top
        [new Vector3(-halfW, halfH, -halfD), new Vector3(halfW, halfH, -halfD)],
        [new Vector3(halfW, halfH, -halfD), new Vector3(halfW, halfH, halfD)],
        [new Vector3(halfW, halfH, halfD), new Vector3(-halfW, halfH, halfD)],
        [new Vector3(-halfW, halfH, halfD), new Vector3(-halfW, halfH, -halfD)],
        // Verticals
        [new Vector3(-halfW, -halfH, -halfD), new Vector3(-halfW, halfH, -halfD)],
        [new Vector3(halfW, -halfH, -halfD), new Vector3(halfW, halfH, -halfD)],
        [new Vector3(halfW, -halfH, halfD), new Vector3(halfW, halfH, halfD)],
        [new Vector3(-halfW, -halfH, halfD), new Vector3(-halfW, halfH, halfD)],
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(`previewBbox_${modelId}`, { lines }, scene)
        ; (bboxMesh as any).color = new Color3(0.2, 0.5, 1)
      bboxMesh.isPickable = false
      bboxMesh.isVisible = false // Hide preview bounding box
      bboxMesh.parent = previewRoot

      // Add dimension labels
      const dimensionText = `${(width * 100).toFixed(0)} × ${(height * 100).toFixed(0)} × ${(depth * 100).toFixed(0)} mm`

      setPreviewModelId(modelId)
      setSelectedModelId(modelId)

      if (settings.cameraAutoFraming) {
        frameCameraToFit()
      }
    } catch (err) {
      console.error('Error previewing model:', err)
    } finally {
      setIsLoading(false)
    }
  }

  // Clear preview
  const clearPreview = () => {
    const scene = sceneRef.current
    if (!scene) return

    const previews = scene.transformNodes.filter(n => (n as any).metadata?.isPreview)
    previews.forEach(p => p.dispose())
    setPreviewModelId(null)
  }

  // Add model to canvas with proper edge-to-edge snapping
  const addModel = async (modelId: number) => {
    // Auto-collapse mobile panel
    setPanelExpanded(false)

    const scene = sceneRef.current
    if (!scene) return

    setIsLoading(true)
    try {
      const template = await loadModelTemplate(modelId)
      const { meshes: templateMeshes, bounds } = template

      const center = Vector3.Center(bounds.min, bounds.max)
      const width = bounds.max.x - bounds.min.x
      const height = bounds.max.y - bounds.min.y
      const depth = bounds.max.z - bounds.min.z

      // Create instance
      const count = (placedCounts[modelId] || 0) + 1
      const instanceId = `placedModel_${modelId}_${count}`
      const instanceRoot = new TransformNode(instanceId, scene)
        ; (instanceRoot as any).metadata = { isPlacedRoot: true, modelId, instanceId }

      // Clone meshes - keep their original relative positions
      const clonedMeshes: AbstractMesh[] = []
      console.log(`Cloning ${templateMeshes.length} meshes for model ${modelId}`)

      templateMeshes.forEach((templateMesh, idx) => {
        try {
          const clone = templateMesh.clone(`${instanceId}_mesh_${idx}`, instanceRoot)
          if (clone) {
            // Keep original position relative to parent
            clone.position = templateMesh.position.clone()
            clone.rotation = templateMesh.rotation.clone()
            clone.scaling = templateMesh.scaling.clone()
            clone.isVisible = true
            clone.isPickable = true // Always pickable now
              ; (clone as any).metadata = { isPlaced: true, modelId, instanceId }
            clonedMeshes.push(clone)
          } else {
            console.warn(`Failed to clone mesh ${idx} for model ${modelId}`)
          }
        } catch (err) {
          console.error(`Error cloning mesh ${idx}:`, err)
        }
      })

      console.log(`Successfully cloned ${clonedMeshes.length} meshes`)

      // Check if we have any cloned meshes
      if (clonedMeshes.length === 0) {
        console.error('No meshes were cloned for model', modelId)
        return
      }

      // Force compute world matrix
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => m.computeWorldMatrix(true))

      // Get the actual bounding box of this new instance at current position
      let instMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let instMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        instMin = Vector3.Minimize(instMin, bb.minimumWorld)
        instMax = Vector3.Maximize(instMax, bb.maximumWorld)
      }

      // First, center this model at origin (so its bounding box center is at 0,0,0)
      const instCenter = Vector3.Center(instMin, instMax)
      instanceRoot.position.x = -instCenter.x
      instanceRoot.position.z = -instCenter.z
      // Position Y so the bottom of the model is at ground level (y=0)
      instanceRoot.position.y = -instMin.y

      console.log(`Model ${modelId} initial positioning:`, {
        instMin: instMin.y,
        instMax: instMax.y,
        rootPosY: instanceRoot.position.y,
      })

      // Recompute bounds after centering
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => m.computeWorldMatrix(true))

      instMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      instMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        instMin = Vector3.Minimize(instMin, bb.minimumWorld)
        instMax = Vector3.Maximize(instMax, bb.maximumWorld)
      }

      // Calculate where to position this model
      const sceneBounds = calculateSceneBounds()
      const gap = 0.1 // Small gap between models to prevent overlap

      if (sceneBounds && placedModelsRef.current.length > 0) {
        // We have existing models - snap edge to edge with small gap
        if (placementMode === 'left') {
          // Snap new model's RIGHT edge to scene's LEFT edge with gap
          const offsetX = sceneBounds.min.x - instMax.x - gap
          instanceRoot.position.x += offsetX
        } else if (placementMode === 'alternate') {
          const totalPlaced = placedModelsRef.current.length
          if (totalPlaced % 2 === 0) {
            // Snap to RIGHT with gap
            const offsetX = sceneBounds.max.x - instMin.x + gap
            instanceRoot.position.x += offsetX
          } else {
            // Snap to LEFT with gap
            const offsetX = sceneBounds.min.x - instMax.x - gap
            instanceRoot.position.x += offsetX
          }
        } else {
          // Default 'right': Snap new model's LEFT edge to scene's RIGHT edge with gap
          const offsetX = sceneBounds.max.x - instMin.x + gap
          instanceRoot.position.x += offsetX
        }

        // Align Z center of new model with Z center of scene
        const sceneZCenter = (sceneBounds.min.z + sceneBounds.max.z) / 2
        const instZCenter = (instMin.z + instMax.z) / 2
        instanceRoot.position.z += sceneZCenter - instZCenter
      } else {
        // First model - place at origin
        instanceRoot.position.x = 0
        instanceRoot.position.z = 0
      }

      // Recompute bounds after positioning
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => m.computeWorldMatrix(true))

      if (clonedMeshes.length === 0) {
        console.error('No meshes available after positioning')
        return
      }

      let newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        newMin = Vector3.Minimize(newMin, bb.minimumWorld)
        newMax = Vector3.Maximize(newMax, bb.maximumWorld)
      }

      // CRITICAL: Ensure model sits exactly on ground (y=0)
      // This is the final adjustment after all positioning
      console.log(
        `Final ground check for model ${modelId}. Current min Y: ${newMin.y}, max Y: ${newMax.y}`
      )

      // Always adjust to ensure bottom is at y=0, regardless of floating point errors
      const yAdjustment = -newMin.y
      if (Math.abs(yAdjustment) > 0.0001) {
        console.log(`Applying ground adjustment: ${yAdjustment}`)
        instanceRoot.position.y += yAdjustment

        // Force update
        instanceRoot.computeWorldMatrix(true)
        clonedMeshes.forEach(m => {
          m.computeWorldMatrix(true)
          m.refreshBoundingInfo({})
        })

        // Recalculate bounds after ground adjustment
        newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
        newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
        for (let i = 1; i < clonedMeshes.length; i++) {
          const bb = clonedMeshes[i].getBoundingInfo().boundingBox
          newMin = Vector3.Minimize(newMin, bb.minimumWorld)
          newMax = Vector3.Maximize(newMax, bb.maximumWorld)
        }
        console.log(`After ground adjustment - new min Y: ${newMin.y}, new max Y: ${newMax.y}`)
      } else {
        console.log(`Model already on ground, no adjustment needed`)
      }

      // Create bounding box
      const bboxLines: Vector3[][] = [
        [new Vector3(newMin.x, newMin.y, newMin.z), new Vector3(newMax.x, newMin.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMin.z), new Vector3(newMax.x, newMin.y, newMax.z)],
        [new Vector3(newMax.x, newMin.y, newMax.z), new Vector3(newMin.x, newMin.y, newMax.z)],
        [new Vector3(newMin.x, newMin.y, newMax.z), new Vector3(newMin.x, newMin.y, newMin.z)],
        [new Vector3(newMin.x, newMax.y, newMin.z), new Vector3(newMax.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMax.y, newMin.z), new Vector3(newMax.x, newMax.y, newMax.z)],
        [new Vector3(newMax.x, newMax.y, newMax.z), new Vector3(newMin.x, newMax.y, newMax.z)],
        [new Vector3(newMin.x, newMax.y, newMax.z), new Vector3(newMin.x, newMax.y, newMin.z)],
        [new Vector3(newMin.x, newMin.y, newMin.z), new Vector3(newMin.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMin.z), new Vector3(newMax.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMax.z), new Vector3(newMax.x, newMax.y, newMax.z)],
        [new Vector3(newMin.x, newMin.y, newMax.z), new Vector3(newMin.x, newMax.y, newMax.z)],
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(
        `${instanceId}_bbox`,
        { lines: bboxLines },
        scene
      )
        ; (bboxMesh as any).color = new Color3(0.2, 0.8, 0.3) // Default green
      bboxMesh.isPickable = false
      bboxMesh.isVisible = false // Hide bounding box

      // Select the new model
      setSelectedInstanceId(instanceId)
      updateBoundingBoxColors(scene, instanceId)

      // Add meshes to shadow generator
      const shadowGen = shadowGeneratorRef.current
      if (shadowGen) {
        clonedMeshes.forEach(mesh => {
          shadowGen.addShadowCaster(mesh)
          mesh.receiveShadows = true
        })
      }

      // Store placed model
      const placedModel: PlacedModel = {
        id: instanceId,
        modelId,
        rootNode: instanceRoot,
        meshes: clonedMeshes,
        boundingBox: { min: newMin, max: newMax },
      }

      placedModelsRef.current = [...placedModelsRef.current, placedModel]
      setPlacedCounts(prev => ({ ...prev, [modelId]: count }))

      // Clear preview
      clearPreview()

      if (settings.cameraAutoFraming) {
        frameCameraToFit()
      }

      // Update total dimensions
      updateTotalDimensions()
    } catch (err) {
      console.error('Error adding model:', err)
    } finally {
      setIsLoading(false)
    }
  }

  // Remove model by instance ID
  const removeModelByInstanceId = (instanceId: string) => {
    const scene = sceneRef.current
    if (!scene) return

    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Remove bounding box
    const bboxMesh = scene.getMeshByName(`${instanceId}_bbox`)
    if (bboxMesh) bboxMesh.dispose()

    // Dispose root node
    model.rootNode.dispose()

    // Update refs and state
    placedModelsRef.current = placedModelsRef.current.filter(m => m.id !== instanceId)
    setPlacedCounts(prev => ({
      ...prev,
      [model.modelId]: Math.max(0, (prev[model.modelId] || 0) - 1),
    }))

    // Clear selection if this was selected
    if (selectedInstanceId === instanceId) {
      setSelectedInstanceId(null)
    }

    if (settings.cameraAutoFraming) {
      frameCameraToFit()
    }

    updateTotalDimensions()
  }

  // Rotate model
  const rotateModel = (instanceId: string, degrees: number) => {
    const scene = sceneRef.current
    if (!scene) return

    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Get the current world position center
    const currentCenter = Vector3.Center(model.boundingBox.min, model.boundingBox.max)

    // Save current root position
    const oldRootPos = model.rootNode.position.clone()

    // Rotate around Y axis at root
    model.rootNode.rotation.y += (degrees * Math.PI) / 180

    // Recompute matrices after rotation
    model.rootNode.computeWorldMatrix(true)
    model.meshes.forEach(m => m.computeWorldMatrix(true))

    // Calculate new world center after rotation
    const meshes = model.meshes
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return

    let newMin = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let newMax = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      if (!meshes[i] || !meshes[i].getBoundingInfo()) continue
      const bb = meshes[i].getBoundingInfo().boundingBox
      newMin = Vector3.Minimize(newMin, bb.minimumWorld)
      newMax = Vector3.Maximize(newMax, bb.maximumWorld)
    }

    const newCenter = Vector3.Center(newMin, newMax)

    // Adjust root position to keep the center in the same place
    const centerDiff = currentCenter.subtract(newCenter)
    model.rootNode.position = oldRootPos.add(centerDiff)

    // Final update
    model.rootNode.computeWorldMatrix(true)
    model.meshes.forEach(m => m.computeWorldMatrix(true))
    updateBoundingBoxPosition(model.rootNode, scene)
    updatePlacedModelBounds(model.rootNode)
    updateTotalDimensions()
  }

  // Duplicate model
  const duplicateModel = async (instanceId: string) => {
    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Add the same model again
    await addModel(model.modelId)
  }

  // Remove model (for catalog compatibility)
  const removeModel = (modelId: number) => {
    const instances = placedModelsRef.current.filter(m => m.modelId === modelId)
    if (instances.length === 0) return
    const lastInstance = instances[instances.length - 1]
    removeModelByInstanceId(lastInstance.id)
  }

  // Apply material to selected model
  const applyMaterial = async (texturePath: string) => {
    const scene = sceneRef.current
    if (!scene || !selectedInstanceId) return

    const model = placedModelsRef.current.find(m => m.id === selectedInstanceId)
    if (!model) return

    const { Texture, StandardMaterial } = await import('@babylonjs/core')

    // Create fabric texture
    const fabricTexture = new Texture(
      `/textures/${texturePath}`,
      scene,
      false,
      true,
      Texture.TRILINEAR_SAMPLINGMODE
    )

    // Wait for texture to load
    await new Promise<void>(resolve => {
      if (fabricTexture.isReady()) {
        resolve()
      } else {
        fabricTexture.onLoadObservable.addOnce(() => resolve())
      }
    })

    // Apply material to each mesh
    model.meshes.forEach((mesh, index) => {
      const matName = `${selectedInstanceId}_fabric_${index}`

      // Check if mesh has UV coordinates
      const hasUVs = mesh.isVerticesDataPresent && mesh.isVerticesDataPresent('uv')
      console.log(`Mesh ${index} has UVs: ${hasUVs}`)

      // If no UVs, try to generate box projection UVs
      if (!hasUVs && mesh.geometry) {
        try {
          // Generate simple planar UVs based on position
          const positions = mesh.getVerticesData('position')
          if (positions) {
            const uvs: number[] = []
            for (let i = 0; i < positions.length; i += 3) {
              // Use X and Z for horizontal surfaces, X and Y for vertical
              const x = positions[i]
              const z = positions[i + 2]
              // Simple box projection
              uvs.push(x, z)
            }
            mesh.setVerticesData('uv', uvs)
            console.log(`Generated UVs for mesh ${index}`)
          }
        } catch (e) {
          console.log(`Could not generate UVs for mesh ${index}`)
        }
      }

      // Calculate mesh dimensions for scaling
      mesh.computeWorldMatrix(true)
      const boundingBox = mesh.getBoundingInfo().boundingBox
      const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)

      // Determine dominant dimensions for UV mapping scaling
      // If it's mostly flat (like a cushion top), we scale based on X/Z
      // If it's vertical, we use Y
      // A simple heuristic is to scale texture so ~50 units = 1 repeat (assuming cms)
      // or if using meters, ~0.5 units = 1 repeat.
      // Adjust this scalar to change texture density globally.
      const TEXTURE_PHYSICAL_SIZE = 50 // e.g. 50cm per tile

      // Create StandardMaterial with fabric texture
      const material = new StandardMaterial(matName, scene)

      // Clone texture for this mesh
      const meshTexture = fabricTexture.clone()

      // Dynamic Scaling:
      // We want the texture to tile based on the physical size of the object
      // uScale = ObjectWidth / TextureSize
      // However, usually UVs are normalized 0..1.
      // If UVs are already world-space (common in architectural models), scale should be 1/TextureSize.
      // If UVs are 0..1 per face, we need to multiply by dimensions.

      // Let's try a robust approach: Scale based on the largest dimension to ensure visible pattern
      const maxDim = Math.max(size.x, size.y, size.z)
      const scale = Math.max(1, maxDim / TEXTURE_PHYSICAL_SIZE)

      // Use a fixed higher scale if the calculated one is too small to avoid "solid color"
      // If the model interprets units as millimeters, 50cm = 500 units.
      // If meters, 50cm = 0.5 units.
      // Let's assume standard GLTF meters first, but if dimensions are huge, treat as mm.

      let finalScale = 2.0 // fallback

      if (maxDim > 4) {
        // Likely Millimeters, Centimeters, or Inches
        // If object is 1000 units wide (mm), request tiling every 500 units
        // If object is 30 units wide (inches), 30 / 15 ≈ 2 (using a heuristic divisor)

        // Let's use a divisor that works for mm (500) and inches (approx 15-20)
        // If 500:
        //   2000mm -> 4 tiles (Good)
        //   30inches -> 0.06 tiles -> Clamped to 2 (Good)
        //   100cm -> 0.2 tiles -> Clamped to 2 (Good)
        finalScale = maxDim / 500
      } else {
        // Likely Meters
        // If object is 1.0 units wide, request tiling every 0.5 units
        finalScale = maxDim / 0.5
      }

      // Ensure minimum tiling to avoid giant pixelated blur
      finalScale = Math.max(finalScale, 2.0)

      meshTexture.uScale = finalScale
      meshTexture.vScale = finalScale

      // Enable seamless tiling
      meshTexture.wrapU = Texture.WRAP_ADDRESSMODE
      meshTexture.wrapV = Texture.WRAP_ADDRESSMODE

      // Apply texture as diffuse (main color/pattern)
      material.diffuseTexture = meshTexture

      // Fix: Reset diffuseColor to WHITE so the texture shows true colors
      // Otherwise it multiplies with the default or previous color (often grey/black)
      material.diffuseColor = new Color3(1, 1, 1)

      // Fabric material properties - matte finish
      material.specularColor = new Color3(0.05, 0.05, 0.05) // Very low specular
      material.specularPower = 4 // Soft, diffuse highlights
      // Do NOT set ambientColor - it washes out the texture and removes shadows
      // material.ambientColor = new Color3(0.5, 0.5, 0.5)
      material.emissiveColor = new Color3(0, 0, 0) // No glow

      // Lighting settings
      material.backFaceCulling = true
      material.twoSidedLighting = true

      // Apply to mesh
      mesh.material = material

      console.log(
        `Applied fabric texture "${texturePath}" to mesh ${index}, scale: ${finalScale.toFixed(2)} (dim: ${maxDim.toFixed(2)})`
      )
    })

    // Store the material name for this instance
    const fabricName = texturePath.replace('_TILE.jpg', '').replace('.jpg', '')
    setModelMaterials(prev => ({
      ...prev,
      [selectedInstanceId]: fabricName,
    }))

    setShowMaterialPicker(false)
    setToast({
      open: true,
      title: 'Fabric Applied',
      description: `Applied ${fabricName} texture`,
      type: 'success',
    })
  }

  // Clear all
  const clearAll = () => {
    const scene = sceneRef.current
    if (!scene) return

    placedModelsRef.current.forEach(model => {
      const bboxMesh = scene.getMeshByName(`${model.id}_bbox`)
      if (bboxMesh) bboxMesh.dispose()

      model.rootNode.dispose()
    })

    placedModelsRef.current = []
    setPlacedCounts({})
    clearPreview()
    frameCameraToFit()

    // Update total dimensions (will remove them since no models)
    updateTotalDimensions()
  }

  // Handle catalog selection - show bounding box briefly then auto-place
  const handleCatalogSelect = async (modelId: number) => {
    console.log('Model selected:', modelId)

    // Show bounding box preview first
    await previewModel(modelId)

    // Auto-place after brief delay to show the bounding box
    setTimeout(() => {
      addModel(modelId)
    }, 300)
  }

  // Handle add instance - directly add model
  const handleAddInstance = (modelId: number) => {
    console.log('Add instance:', modelId)
    addModel(modelId)
  }

  // Handle remove instance
  const handleRemoveInstance = (modelId: number) => {
    if ((placedCounts[modelId] || 0) <= 0) return
    console.log('Remove instance:', modelId)
    removeModel(modelId)
  }



  // Export handlers
  const handleGeneratePDF = async () => {
    const scene = sceneRef.current
    if (!scene) return

    setIsExporting(true)
    try {
      const modelsSummary = Object.entries(placedCounts)
        .filter(([, count]) => count > 0)
        .map(([id, count]) => ({ modelId: parseInt(id), count }))

      const pdfBlob = await generatePDF(scene, modelsSummary)
      downloadBlob(pdfBlob, `design-${Date.now()}.pdf`)
      setToast({
        open: true,
        title: 'PDF Generated!',
        description: 'Your design has been downloaded.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error generating PDF:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Failed to generate PDF. Please try again.',
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportImage = async () => {
    const scene = sceneRef.current
    if (!scene) return

    setIsExporting(true)
    try {
      const imageBlob = await generateHighResImage(scene, 3840, 2160)
      downloadBlob(imageBlob, `design-${Date.now()}.png`)
      setToast({
        open: true,
        title: 'Image Exported!',
        description: 'High-resolution image downloaded.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error exporting image:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Failed to export image. Please try again.',
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportGLB = async () => {
    const scene = sceneRef.current
    if (!scene) return

    if (placedModelsRef.current.length === 0) {
      setToast({
        open: true,
        title: 'No Models',
        description: 'Please add some models before exporting.',
        type: 'info',
      })
      return
    }

    setIsExporting(true)
    try {
      const glbBlob = await exportGLB(scene)
      downloadBlob(glbBlob, `design-${Date.now()}.glb`)
      setToast({
        open: true,
        title: '3D Model Exported!',
        description: 'GLB file downloaded successfully.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error exporting GLB:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Failed to export 3D model. Please try again.',
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleSendEmail = async (email: string, message: string) => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not ready')

    try {
      // Generate PDF and image
      const modelsSummary = Object.entries(placedCounts)
        .filter(([, count]) => count > 0)
        .map(([id, count]) => ({ modelId: parseInt(id), count }))

      const pdfBlob = await generatePDF(scene, modelsSummary)
      const imageBlob = await generateHighResImage(scene, 1920, 1080)

      // Convert blobs to base64
      const pdfBase64 = await blobToBase64(pdfBlob)
      const imageBase64 = await blobToBase64(imageBlob)

      // Send email
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: email,
          subject: '3D Design - Shared with you',
          message: message || 'Please find your 3D design attached.',
          attachments: [
            {
              filename: `design-${Date.now()}.pdf`,
              content: pdfBase64.split(',')[1],
            },
            {
              filename: `design-${Date.now()}.png`,
              content: imageBase64.split(',')[1],
            },
          ],
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.details || 'Failed to send email')
      }

      setToast({
        open: true,
        title: 'Email Sent!',
        description: 'Your design has been shared successfully.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error sending email:', error)
      setToast({
        open: true,
        title: 'Send Failed',
        description: error instanceof Error ? error.message : 'Failed to send email',
        type: 'error',
      })
      throw error
    }
  }

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }

  // Generate shareable design link
  const handleGenerateShare = async (): Promise<string> => {
    try {
      // Collect current design state
      const models: StoredPlacedModel[] = placedModelsRef.current.map(model => ({
        id: model.id,
        modelId: model.modelId,
        position: {
          x: model.rootNode.position.x,
          y: model.rootNode.position.y,
          z: model.rootNode.position.z,
        },
        rotation: {
          x: model.rootNode.rotation.x,
          y: model.rootNode.rotation.y,
          z: model.rootNode.rotation.z,
        },
        scale: {
          x: model.rootNode.scaling.x,
          y: model.rootNode.scaling.y,
          z: model.rootNode.scaling.z,
        },
      }))

      // Get fabric state (if you have it - for now using defaults)
      const designState = {
        models,
        fabricId: null, // Add fabric state when available
        fabricScale: 1,
        fabricRotation: 0,
      }

      // Save design and get ID
      const designId = saveDesign(designState)

      return designId
    } catch (error) {
      console.error('Error generating share link:', error)
      throw new Error('Failed to generate share link')
    }
  }

  // Load shared design from URL parameter
  useEffect(() => {
    const loadSharedDesign = async () => {
      const params = new URLSearchParams(window.location.search)
      const designId = params.get('design')

      if (!designId) return

      try {
        const designState = loadDesign(designId)

        if (!designState) {
          setToast({
            open: true,
            title: 'Design Not Found',
            description: 'The shared design could not be loaded.',
            type: 'error',
          })
          return
        }

        // Wait for scene to be ready
        const scene = sceneRef.current
        if (!scene) {
          setTimeout(loadSharedDesign, 500)
          return
        }

        // Clear existing models
        clearAll()

        // Load each model from the saved state
        for (const savedModel of designState.models) {
          await addModel(savedModel.modelId)

          // Wait a bit for the model to be added
          await new Promise(resolve => setTimeout(resolve, 100))

          // Find the newly added model and update its transform
          const placedModel = placedModelsRef.current.find(m => m.id === savedModel.id)
          if (placedModel) {
            placedModel.rootNode.position.set(
              savedModel.position.x,
              savedModel.position.y,
              savedModel.position.z
            )
            placedModel.rootNode.rotation.set(
              savedModel.rotation.x,
              savedModel.rotation.y,
              savedModel.rotation.z
            )
            placedModel.rootNode.scaling.set(
              savedModel.scale.x,
              savedModel.scale.y,
              savedModel.scale.z
            )
          }
        }

        setToast({
          open: true,
          title: 'Design Loaded',
          description: 'Shared design loaded successfully!',
          type: 'success',
        })
      } catch (error) {
        console.error('Error loading shared design:', error)
        setToast({
          open: true,
          title: 'Load Failed',
          description: 'Failed to load the shared design.',
          type: 'error',
        })
      }
    }

    loadSharedDesign()
  }, []) // Run once on mount

  // Expose for testing
  useEffect(() => {
    ; (window as any).__page = {
      addModel: (id: number) => addModel(id),
      clearAll,
    }
  }, []) // Depend on nothing to avoid re-binding loop, or [addModel] if it's stable

  return (
    <>
      <ToastNotification
        open={toast.open}
        onOpenChange={open => setToast({ ...toast, open })}
        title={toast.title}
        description={toast.description}
        type={toast.type}
      />

      <DocsModal
        open={showDocs}
        onOpenChange={setShowDocs}
        onExportPDF={handleGeneratePDF}
        onExportImage={handleExportImage}
        onExportGLB={handleExportGLB}
      />

      <Box className="app-container">
        {/* Logo in top-left corner */}
        <Box
          className="app-logo"
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 30,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          <img
            src="/Furniture Configurator Dots (1).png"
            alt="Logo"
            style={{
              height: '48px',
              width: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Selection Toolbar */}
        {selectedInstanceId &&
          (() => {
            const selectedModel = placedModelsRef.current.find(m => m.id === selectedInstanceId)
            if (!selectedModel) return null

            return (
              <Box className="selection-toolbar">
                <IconButton
                  onClick={() => rotateModel(selectedInstanceId, -90)}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Rotate Left"
                >
                  <RotateCcw size={16} />
                </IconButton>
                <IconButton
                  onClick={() => rotateModel(selectedInstanceId, 90)}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Rotate Right"
                >
                  <RotateCw size={16} />
                </IconButton>
                <Box
                  className="divider"
                  style={{
                    width: '1px',
                    height: '32px',
                    background: 'var(--gray-6)',
                    flexShrink: 0,
                  }}
                />
                <IconButton
                  onClick={() => duplicateModel(selectedInstanceId)}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Duplicate"
                >
                  <Copy size={16} />
                </IconButton>
                <IconButton
                  onClick={() => removeModelByInstanceId(selectedInstanceId)}
                  style={{
                    backgroundColor: '#d32f2f',
                    color: 'white',
                    border: '1px solid #d32f2f',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Delete"
                >
                  <Trash2 size={16} />
                </IconButton>
                <Box
                  className="divider"
                  style={{
                    width: '1px',
                    height: '32px',
                    background: 'var(--gray-6)',
                    flexShrink: 0,
                  }}
                />
                <IconButton
                  onClick={() => setShowMaterialPicker(true)}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Materials"
                >
                  <Palette size={16} />
                </IconButton>
              </Box>
            )
          })()}

        {/* Controls Modal */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                background: 'rgba(0, 0, 0, 0.7)',
                zIndex: 40,
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
                padding: '0',
              }}
              onClick={() => setShowControls(false)}
            >
              <motion.div
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                style={{
                  background: 'black',
                  width: '100%',
                  maxWidth: '600px',
                  borderRadius: '16px 16px 0 0',
                  padding: '24px',
                  color: 'white',
                  maxHeight: '70vh',
                  overflowY: 'auto',
                }}
                onClick={e => e.stopPropagation()}
              >
                <Flex justify="between" align="center" mb="4">
                  <Text size="6" weight="bold" style={{ color: 'white' }}>
                    CONTROLS
                  </Text>
                  <Button
                    variant="ghost"
                    onClick={() => setShowControls(false)}
                    style={{
                      fontSize: '24px',
                      lineHeight: 1,
                      padding: '8px',
                      color: 'white',
                      cursor: 'pointer',
                    }}
                  >
                    ✕
                  </Button>
                </Flex>

                <Flex direction="column" gap="4" style={{ marginTop: '24px' }}>
                  {/* Click to select */}
                  <Flex gap="3" align="start">
                    <Box style={{ fontSize: '32px', minWidth: '40px' }}>👆</Box>
                    <Box>
                      <Text
                        size="3"
                        weight="medium"
                        style={{ color: 'white', display: 'block', marginBottom: '4px' }}
                      >
                        Click an item to select it
                      </Text>
                    </Box>
                  </Flex>

                  {/* Drag to move */}
                  <Flex gap="3" align="start">
                    <Box style={{ fontSize: '32px', minWidth: '40px' }}>✋</Box>
                    <Box>
                      <Text
                        size="3"
                        weight="medium"
                        style={{ color: 'white', display: 'block', marginBottom: '4px' }}
                      >
                        Click and hold on an item, then drag to move it
                      </Text>
                    </Box>
                  </Flex>

                  {/* Rotate camera */}
                  <Flex gap="3" align="start">
                    <Box style={{ fontSize: '32px', minWidth: '40px' }}>🔄</Box>
                    <Box>
                      <Text
                        size="3"
                        weight="medium"
                        style={{ color: 'white', display: 'block', marginBottom: '4px' }}
                      >
                        Click and hold outside of items, then drag to rotate the camera
                      </Text>
                    </Box>
                  </Flex>

                  {/* Pinch to zoom */}
                  <Flex gap="3" align="start">
                    <Box style={{ fontSize: '32px', minWidth: '40px' }}>🤏</Box>
                    <Box>
                      <Text
                        size="3"
                        weight="medium"
                        style={{ color: 'white', display: 'block', marginBottom: '4px' }}
                      >
                        Use two-finger pinch to zoom
                      </Text>
                    </Box>
                  </Flex>
                </Flex>
              </motion.div>
            </motion.div>

          )}
        </AnimatePresence>

        {/* Material Picker Dialog */}
        <AnimatePresence>
          {showMaterialPicker && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="material-picker-overlay"
              onClick={() => setShowMaterialPicker(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="material-picker-content"
                onClick={e => e.stopPropagation()}
              >
                <Flex justify="between" align="center" mb="4">
                  <Text size="5" weight="bold">
                    Select Material
                  </Text>
                  <Button
                    variant="ghost"
                    onClick={() => setShowMaterialPicker(false)}
                    style={{ fontSize: '24px', lineHeight: 1, padding: '8px' }}
                  >
                    ✕
                  </Button>
                </Flex>
                <Box className="material-grid">
                  {fabricTextures.map(texture => (
                    <Box
                      key={texture}
                      onClick={() => applyMaterial(texture)}
                      style={{
                        cursor: 'pointer',
                        border: '2px solid var(--gray-6)',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        transition: 'all 0.2s',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.borderColor = '#4c8bf5'
                        e.currentTarget.style.transform = 'scale(1.05)'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.borderColor = 'var(--gray-6)'
                        e.currentTarget.style.transform = 'scale(1)'
                      }}
                    >
                      <Box style={{ aspectRatio: '1', overflow: 'hidden' }}>
                        <img
                          src={`/textures/${texture}`}
                          alt={texture}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                          }}
                        />
                      </Box>
                      <Text
                        size="1"
                        align="center"
                        style={{
                          padding: '4px',
                          background: 'var(--gray-2)',
                          fontSize: '10px',
                        }}
                      >
                        {texture.replace('_TILE.jpg', '')}
                      </Text>
                    </Box>
                  ))}
                </Box>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Sidebar - Action Buttons */}
        <Box className="left-sidebar">
          {/* Undo Button */}
          <IconButton
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Undo"
          >
            <RotateCcw size={16} />
          </IconButton>

          {/* Camera Button with Dropdown */}
          <Box style={{ position: 'relative' }}>
            <IconButton
              onClick={() => setShowCameraMenu(!showCameraMenu)}
              className="action-btn"
              style={{
                backgroundColor: 'black',
                color: 'white',
                border: '1px solid white',
              }}
              variant="solid"
              title="Camera Views"
            >
              <Camera size={16} />
            </IconButton>

            {/* Camera Dropdown Menu */}
            <AnimatePresence>
              {showCameraMenu && (
                <>
                  <Box
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 19,
                    }}
                    onClick={() => setShowCameraMenu(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="camera-dropdown"
                    style={{
                      position: 'absolute',
                      zIndex: 30,
                      background: 'white',
                      borderRadius: '8px',
                      border: '1px solid #e5e5e5',
                      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                      minWidth: '160px',
                      overflow: 'hidden',
                    }}
                  >
                    {[
                      { label: 'Front View', value: 'front' as const },
                      { label: 'Top View', value: 'top' as const },
                      { label: 'Left View', value: 'left' as const },
                      { label: 'Right View', value: 'right' as const },
                      { label: 'Center View', value: 'center' as const },
                      { label: 'divider', value: null },
                      { label: 'Download Image', value: 'download' as const },
                    ].map((option, idx) =>
                      option.label === 'divider' ? (
                        <Box
                          key={idx}
                          style={{ height: '1px', background: '#e5e5e5', margin: '4px 0' }}
                        />
                      ) : (
                        <Box
                          key={idx}
                          onClick={() => {
                            if (option.value === 'download') {
                              handleExportImage()
                            } else if (option.value) {
                              setCameraView(option.value)
                            }
                          }}
                          style={{
                            padding: '12px 16px',
                            cursor: 'pointer',
                            transition: 'background 0.2s',
                            fontSize: '14px',
                            color: '#333',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = '#f5f5f5'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          {option.label}
                        </Box>
                      )
                    )}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </Box>

          {/* Fullscreen Button */}
          <IconButton
            onClick={toggleFullscreen}
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Fullscreen"
          >
            <Maximize size={16} />
          </IconButton>

          <IconButton
            onClick={() => setShowControls(true)}
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Controls"
          >
            <MousePointer2 size={16} />
          </IconButton>

          {/* Info Button */}
          <IconButton
            onClick={() => {
              console.log('Info button clicked')
              setShowDocs(true)
            }}
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Documentation"
          >
            <Info size={16} />
          </IconButton>
        </Box>

        {/* Main Content Area */}
        <Box className="main-canvas-area" style={{ order: 1 }}>
          <Box className="canvas-container">
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                outline: 'none',
                touchAction: 'none',
              }}
              onContextMenu={e => e.preventDefault()}
            />

            {isLoading && (
              <Box className="loading-overlay">
                <Text>Loading...</Text>
              </Box>
            )}

            {/* Drag hint - show when snap is disabled */}
            {!settings.snapItems && placedModelsRef.current.length > 0 && (
              <Box className="drag-hint">
                <Text size="1">💡 Drag models to reposition</Text>
              </Box>
            )}
          </Box>
        </Box>

        {/* Right Panel */}
        <Box
          ref={panelRef}
          className={`right-panel ${panelExpanded ? 'expanded' : ''}`}
          onClick={() => !panelExpanded && setPanelExpanded(true)}
          style={{ order: 2 }}
        >
          {/* Mobile drag handle */}
          <Box
            className="right-panel-handle"
            onTouchStart={handlePanelTouchStart}
            onTouchMove={handlePanelTouchMove}
            onTouchEnd={handlePanelTouchEnd}
            onClick={e => {
              e.stopPropagation()
              setPanelExpanded(!panelExpanded)
            }}
          />
          <Tabs.Root
            value={activeTab.toString()}
            onValueChange={value => setActiveTab(parseInt(value))}
            style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
          >
            <Tabs.List style={{ width: '100%', display: 'flex' }}>
              <Tabs.Trigger value="0" className="tab-trigger">
                DESIGN
              </Tabs.Trigger>
              <Tabs.Trigger value="1" className="tab-trigger">
                SUMMARY
              </Tabs.Trigger>
              <Tabs.Trigger value="2" className="tab-trigger">
                NEXT
              </Tabs.Trigger>
              <Tabs.Trigger value="3" className="tab-trigger" style={{ justifyContent: 'center' }}>
                <Settings size={16} />
              </Tabs.Trigger>
            </Tabs.List>

            <Box className="right-panel-tabs">
              <Tabs.Content value="0">
                <ProductCatalog
                  counts={placedCounts}
                  selectedId={selectedModelId}
                  onSelect={handleCatalogSelect}
                  onAddInstance={handleAddInstance}
                  onRemoveInstance={handleRemoveInstance}
                />
              </Tabs.Content>

              <Tabs.Content value="1">
                <Box
                  p="5"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    overflowY: 'auto',
                  }}
                >
                  {/* Total Size of Design */}
                  <Box mb="5">
                    <Text size="5" weight="bold" mb="3" as="div" style={{ color: '#1a1a1a' }}>
                      Total size of design
                    </Text>
                    <Flex gap="4" style={{ marginBottom: '8px' }}>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Width
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const width = bounds.max.x - bounds.min.x
                            return `${(width * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Height
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const height = bounds.max.y - bounds.min.y
                            return `${(height * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Depth
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const depth = bounds.max.z - bounds.min.z
                            return `${(depth * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                    </Flex>
                  </Box>

                  {/* Divider */}
                  <Box style={{ height: '1px', background: '#e5e5e5', marginBottom: '20px' }} />

                  {/* Modules Used */}
                  <Box mb="4">
                    <Text size="5" weight="bold" mb="3" as="div" style={{ color: '#1a1a1a' }}>
                      Modules used
                    </Text>

                    {Object.entries(placedCounts).filter(([, count]) => count > 0).length === 0 ? (
                      <Box style={{ padding: '40px 20px', textAlign: 'center' }}>
                        <Text size="2" style={{ color: '#999' }}>
                          No items in configuration.
                        </Text>
                        <Text
                          size="2"
                          style={{ color: '#999', display: 'block', marginTop: '8px' }}
                        >
                          Click here to add your first item!
                        </Text>
                      </Box>
                    ) : (
                      <Flex direction="column" gap="3">
                        {placedModelsRef.current.map(model => {
                          // Get material for this specific instance
                          const materialName = modelMaterials[model.id] || 'Default Material'
                          const modelName = `Model ${model.modelId}`

                          // Calculate dimensions from bounding box
                          const width = (model.boundingBox.max.x - model.boundingBox.min.x) * 1000
                          const depth = (model.boundingBox.max.z - model.boundingBox.min.z) * 1000
                          const height = (model.boundingBox.max.y - model.boundingBox.min.y) * 1000

                          return (
                            <Box
                              key={model.id}
                              style={{
                                padding: '16px',
                                border: '1px solid #e5e5e5',
                                borderRadius: '8px',
                                backgroundColor: 'white',
                              }}
                            >
                              <Flex justify="between" align="start" mb="2">
                                <Text size="3" weight="bold" style={{ color: '#1a1a1a' }}>
                                  1 × {modelName}
                                </Text>
                              </Flex>

                              <Text
                                size="2"
                                style={{ color: '#666', display: 'block', marginBottom: '8px' }}
                              >
                                RYMS / NORHE200
                              </Text>

                              <Text
                                size="2"
                                style={{ color: '#666', display: 'block', marginBottom: '12px' }}
                              >
                                w{width.toFixed(0)} d{depth.toFixed(0)} h{height.toFixed(0)} (mm)
                              </Text>

                              <Flex direction="column" gap="1">
                                <Flex justify="between">
                                  <Text size="2" weight="medium" style={{ color: '#666' }}>
                                    Seat:
                                  </Text>
                                  <Text size="2" style={{ color: '#1a1a1a' }}>
                                    {materialName}
                                  </Text>
                                </Flex>
                                <Flex justify="between">
                                  <Text size="2" weight="medium" style={{ color: '#666' }}>
                                    Plinth:
                                  </Text>
                                  <Text size="2" style={{ color: '#1a1a1a' }}>
                                    Black Steel
                                  </Text>
                                </Flex>
                              </Flex>
                            </Box>
                          )
                        })}
                      </Flex>
                    )}
                  </Box>

                  {/* Action Buttons */}
                  <Box style={{ marginTop: 'auto', paddingTop: '20px' }}>
                    <Flex direction="column" gap="2">
                      <Button
                        onClick={clearAll}
                        variant="outline"
                        style={{
                          width: '100%',
                          height: '48px',
                          backgroundColor: 'black',
                          color: 'white',
                          border: 'none',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        <RotateCcw size={16} style={{ marginRight: 8 }} />
                        Reset
                      </Button>
                      <Button
                        variant="outline"
                        style={{
                          width: '100%',
                          height: '48px',
                          backgroundColor: 'black',
                          color: 'white',
                          border: 'none',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        <Download size={16} style={{ marginRight: 8 }} />
                        Open configuration ...
                      </Button>
                    </Flex>
                  </Box>
                </Box>
              </Tabs.Content>

              <Tabs.Content value="2">
                <Box p="5" style={{ height: '100%' }}>
                  <Text size="5" weight="bold" mb="2" as="div">
                    Download
                  </Text>
                  <Text size="2" mb="5" as="div" style={{ color: 'var(--gray-11)' }}>
                    Export your design in various formats
                  </Text>

                  <Flex direction="column" gap="2">
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={handleGeneratePDF}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <FileText size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Generating...' : 'Generate PDF'}
                    </Button>
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={handleExportImage}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <Image size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Exporting...' : 'High-res Image'}
                    </Button>
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={handleExportGLB}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <BoxIcon size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Exporting...' : 'GLB 3D Model'}
                    </Button>
                  </Flex>

                  <Text size="5" weight="bold" mt="6" mb="2" as="div">
                    Share
                  </Text>
                  <Text size="2" mb="3" as="div" style={{ color: 'var(--gray-11)' }}>
                    Share your design with others
                  </Text>
                  <Flex direction="column" gap="2">
                    <EmailDialog onSend={handleSendEmail} />
                    <QRDialog onGenerateShare={handleGenerateShare} />
                  </Flex>
                </Box>
              </Tabs.Content>

              <Tabs.Content value="3">
                <Box p="5" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Text size="5" weight="bold" mb="4" as="div">
                    Settings
                  </Text>

                  <Flex direction="column" gap="4">
                    {/* Snap Items */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Copy size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Snap items
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Easily align items to each other
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            S
                          </Box>
                          <Switch
                            checked={settings.snapItems}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, snapItems: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Camera Auto-Framing */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Camera size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Camera auto-framing
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Automatically center in viewport
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            C
                          </Box>
                          <Switch
                            checked={settings.cameraAutoFraming}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, cameraAutoFraming: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Show Measurements */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Ruler size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Show measurements
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Display measurement of your combined configuration
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            M
                          </Box>
                          <Switch
                            checked={settings.showMeasurements}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, showMeasurements: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Show Grid */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Grid3x3 size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Show grid
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Display grid on floor
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            G
                          </Box>
                          <Switch
                            checked={settings.showGrid}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, showGrid: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Use Imperial Units */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Ruler size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Use imperial units
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Show measurements in feet and inches
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            U
                          </Box>
                          <Switch
                            checked={settings.useImperialUnits}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, useImperialUnits: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Lock for Edit */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Lock size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Lock for edit – 'view only' mode
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Prevent items from being unintentionally moved around
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            X
                          </Box>
                          <Switch
                            checked={settings.lockForEdit}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, lockForEdit: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>
                  </Flex>
                </Box>
              </Tabs.Content>
            </Box>
          </Tabs.Root>
        </Box>
      </Box >
    </>
  )
}
