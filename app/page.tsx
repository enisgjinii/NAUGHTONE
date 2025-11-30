"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { ArcRotateCamera, Scene, AbstractMesh, Vector3, TransformNode, MeshBuilder, Color3, SceneLoader, Engine, HemisphericLight, DirectionalLight, Color4, PointerEventTypes, Plane } from "@babylonjs/core"
import '@babylonjs/loaders'
import ProductCatalog from "@/components/product-catalog"
import {
  Box,
  Text,
  IconButton,
  Button,
  Flex,
  Tabs,
  Select,
  Switch
} from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { FileText, Image, Box as BoxIcon, Mail, QrCode, Plus, Minus } from 'lucide-react'
import { RotateCcw, Grid, Camera, Image as ImageIcon, Download, Settings } from 'lucide-react'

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
const modelTemplates: Map<number, { meshes: AbstractMesh[], bounds: { min: Vector3, max: Vector3 } }> = new Map()

export default function Page() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const placedModelsRef = useRef<PlacedModel[]>([])
  const draggingRef = useRef<{
    root: TransformNode
    offset: Vector3
    planeY: number
  } | null>(null)

  const [activeTab, setActiveTab] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [previewModelId, setPreviewModelId] = useState<number | null>(null)
  const [placedCounts, setPlacedCounts] = useState<Record<number, number>>({})
  const [placementMode, setPlacementMode] = useState<'right' | 'left' | 'alternate'>('right')

  // Settings state
  const [settings, setSettings] = useState({
    snapItems: true,
    cameraAutoFraming: true,
    showMeasurements: true,
    showGrid: false,
    useImperialUnits: false,
    lockForEdit: false,
  })

  // Initialize Babylon scene
  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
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
    dirLight.intensity = 0.5

    // Ground plane (invisible, for picking)
    const ground = MeshBuilder.CreateGround('ground', { width: 500, height: 500 }, scene)
    ground.isVisible = false
    ground.isPickable = true

    // Pointer events
    scene.onPointerObservable.add((pointerInfo) => {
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

  // Handle pointer down - only allow dragging when snap is OFF
  const handlePointerDown = (pointerInfo: any, scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement) => {
    // Only allow dragging when snapItems is disabled
    if (settings.snapItems) return

    const pick = scene.pick(scene.pointerX, scene.pointerY)
    if (!pick?.pickedMesh) return

    // Find parent root node
    let node: any = pick.pickedMesh
    let foundRoot: TransformNode | null = null
    while (node) {
      if (node.name?.startsWith('placedModel_')) {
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
    const intersection = ray.intersectsPlane(plane)
    if (!intersection) return

    draggingRef.current = {
      root: foundRoot,
      offset: foundRoot.position.subtract(intersection),
      planeY
    }
    camera.detachControl()
  }

  // Handle pointer move - only when snap is OFF
  const handlePointerMove = (scene: Scene, camera: ArcRotateCamera) => {
    if (!draggingRef.current) return
    // Only allow dragging when snapItems is disabled
    if (settings.snapItems) {
      draggingRef.current = null
      return
    }

    const { root, offset, planeY } = draggingRef.current
    const ray = scene.createPickingRay(scene.pointerX, scene.pointerY, undefined, camera)
    const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
    const intersection = ray.intersectsPlane(plane)
    if (!intersection) return

    const newPos = intersection.add(offset)
    newPos.y = planeY
    root.position = newPos
  }

  // Handle pointer up
  const handlePointerUp = (scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement) => {
    if (draggingRef.current) {
      draggingRef.current = null
      camera.attachControl(canvas, true)
    }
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
      const divisions = 20
      const half = size / 2
      const step = size / divisions
      const lines: Vector3[][] = []

      for (let i = 0; i <= divisions; i++) {
        const pos = -half + i * step
        lines.push([new Vector3(pos, 0, -half), new Vector3(pos, 0, half)])
        lines.push([new Vector3(-half, 0, pos), new Vector3(half, 0, pos)])
      }

      const gridMesh = MeshBuilder.CreateLineSystem('gridLines', { lines }, scene)
      ;(gridMesh as any).color = new Color3(0.85, 0.85, 0.85)
      gridMesh.isPickable = false
      gridMesh.parent = gridRoot
    }
  }, [settings.showGrid])

  // Update mesh pickability when snap setting changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Update all placed meshes pickability
    scene.meshes.forEach(mesh => {
      if ((mesh as any).metadata?.isPlaced) {
        mesh.isPickable = !settings.snapItems
      }
    })
  }, [settings.snapItems])

  // Load model template
  const loadModelTemplate = async (modelId: number): Promise<{ meshes: AbstractMesh[], bounds: { min: Vector3, max: Vector3 } }> => {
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
    const meshes = result.meshes.filter(m => m.name !== '__root__')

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
      ;(mesh as any).metadata = { isTemplate: true, modelId }
    })

    const template = { meshes, bounds: { min, max } }
    modelTemplates.set(modelId, template)
    return template
  }

  // Calculate scene bounds
  const calculateSceneBounds = () => {
    const scene = sceneRef.current
    if (!scene) return null

    const meshes = scene.meshes.filter(
      m => m.isVisible && (m as any).metadata?.isPlaced
    )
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
      ;(previewRoot as any).metadata = { isPreview: true, modelId }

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
        [new Vector3(-halfW, -halfH, halfD), new Vector3(-halfW, halfH, halfD)]
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(`previewBbox_${modelId}`, { lines }, scene)
      ;(bboxMesh as any).color = new Color3(0.2, 0.5, 1)
      bboxMesh.isPickable = false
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
      ;(instanceRoot as any).metadata = { isPlacedRoot: true, modelId, instanceId }

      // Clone meshes - keep their original relative positions
      const clonedMeshes: AbstractMesh[] = []
      templateMeshes.forEach((templateMesh, idx) => {
        const clone = templateMesh.clone(`${instanceId}_mesh_${idx}`, instanceRoot)
        if (clone) {
          // Keep original position relative to parent
          clone.position = templateMesh.position.clone()
          clone.rotation = templateMesh.rotation.clone()
          clone.scaling = templateMesh.scaling.clone()
          clone.isVisible = true
          clone.isPickable = !settings.snapItems
          ;(clone as any).metadata = { isPlaced: true, modelId, instanceId }
          clonedMeshes.push(clone)
        }
      })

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
      // Keep Y so model sits on the ground
      instanceRoot.position.y = -instMin.y
      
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
      
      if (sceneBounds && placedModelsRef.current.length > 0) {
        // We have existing models - snap edge to edge
        if (placementMode === 'left') {
          // Snap new model's RIGHT edge to scene's LEFT edge
          const offsetX = sceneBounds.min.x - instMax.x
          instanceRoot.position.x += offsetX
        } else if (placementMode === 'alternate') {
          const totalPlaced = placedModelsRef.current.length
          if (totalPlaced % 2 === 0) {
            // Snap to RIGHT
            const offsetX = sceneBounds.max.x - instMin.x
            instanceRoot.position.x += offsetX
          } else {
            // Snap to LEFT
            const offsetX = sceneBounds.min.x - instMax.x
            instanceRoot.position.x += offsetX
          }
        } else {
          // Default 'right': Snap new model's LEFT edge to scene's RIGHT edge
          const offsetX = sceneBounds.max.x - instMin.x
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

      let newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        newMin = Vector3.Minimize(newMin, bb.minimumWorld)
        newMax = Vector3.Maximize(newMax, bb.maximumWorld)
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
        [new Vector3(newMin.x, newMin.y, newMax.z), new Vector3(newMin.x, newMax.y, newMax.z)]
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(`${instanceId}_bbox`, { lines: bboxLines }, scene)
      ;(bboxMesh as any).color = new Color3(0.2, 0.8, 0.3)
      bboxMesh.isPickable = false

      // Store placed model
      const placedModel: PlacedModel = {
        id: instanceId,
        modelId,
        rootNode: instanceRoot,
        meshes: clonedMeshes,
        boundingBox: { min: newMin, max: newMax }
      }

      placedModelsRef.current = [...placedModelsRef.current, placedModel]
      setPlacedCounts(prev => ({ ...prev, [modelId]: count }))

      // Clear preview
      clearPreview()

      if (settings.cameraAutoFraming) {
        frameCameraToFit()
      }
    } catch (err) {
      console.error('Error adding model:', err)
    } finally {
      setIsLoading(false)
    }
  }

  // Remove model
  const removeModel = (modelId: number) => {
    const scene = sceneRef.current
    if (!scene) return

    const instances = placedModelsRef.current.filter(m => m.modelId === modelId)
    if (instances.length === 0) return

    const lastInstance = instances[instances.length - 1]

    // Remove bounding box mesh
    const bboxMesh = scene.getMeshByName(`${lastInstance.id}_bbox`)
    if (bboxMesh) bboxMesh.dispose()

    lastInstance.rootNode.dispose()

    placedModelsRef.current = placedModelsRef.current.filter(m => m.id !== lastInstance.id)
    setPlacedCounts(prev => ({
      ...prev,
      [modelId]: Math.max(0, (prev[modelId] || 0) - 1)
    }))

    if (settings.cameraAutoFraming) {
      frameCameraToFit()
    }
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
          { label: "Undo", icon: <RotateCcw size={16} /> },
          { label: "Grid", icon: <Grid size={16} />, action: () => setSettings(s => ({ ...s, showGrid: !s.showGrid })) },
          { label: "Camera", icon: <Camera size={16} />, action: frameCameraToFit },
          { label: "Image", icon: <ImageIcon size={16} /> },
          { label: "Download", icon: <Download size={16} /> },
        ].map((item, index) => (
          <IconButton
            key={index}
            onClick={item.action}
            style={{
              width: 40,
              height: 40,
              backgroundColor: item.label === "Grid" && settings.showGrid ? "#4c8bf5" : "black",
              color: "white",
              borderRadius: "8px",
              border: "1px solid white",
            }}
            variant="solid"
          >
            {item.icon}
          </IconButton>
        ))}
      </Box>

      {/* Main Content Area */}
      <Box style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <Box
          style={{
            flex: 1,
            backgroundColor: "white",
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid #e0e0e0",
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              outline: 'none'
            }}
            onContextMenu={(e) => e.preventDefault()}
          />

          {isLoading && (
            <Box
              position="absolute"
              style={{
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255,255,255,0.7)',
                zIndex: 5
              }}
            >
              <Text>Loading...</Text>
            </Box>
          )}

          {/* Bottom action bar - only show Clear All when models are placed */}
          {placedModelsRef.current.length > 0 && (
            <Box
              position="absolute"
              style={{
                bottom: 16,
                left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex',
                gap: 8,
                backgroundColor: 'white',
                padding: '8px 16px',
                borderRadius: 8,
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                zIndex: 10
              }}
            >
              <Button
                onClick={clearAll}
                variant="outline"
                color="red"
              >
                Clear All
              </Button>
              {!settings.snapItems && (
                <Text size="1" style={{ color: '#666', alignSelf: 'center' }}>
                  Drag models to reposition
                </Text>
              )}
            </Box>
          )}
        </Box>
      </Box>

      {/* Right Panel */}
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
          display: "flex",
          flexDirection: "column"
        }}
      >
        <Tabs.Root value={activeTab.toString()} onValueChange={(value) => setActiveTab(parseInt(value))}>
          <Tabs.List style={{ width: '100%', display: 'flex' }}>
            <Tabs.Trigger value="0" style={{ flex: 1, height: '44px' }}>DESIGN</Tabs.Trigger>
            <Tabs.Trigger value="1" style={{ flex: 1, height: '44px' }}>SUMMARY</Tabs.Trigger>
            <Tabs.Trigger value="2" style={{ flex: 1, height: '44px' }}>NEXT STEP</Tabs.Trigger>
            <Tabs.Trigger value="3" style={{ flex: 1, height: '44px', justifyContent: 'center' }}>
              <Settings size={16} />
            </Tabs.Trigger>
          </Tabs.List>

          <Box style={{ flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 44px - 32px)' }}>
            <Tabs.Content value="0" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <Box style={{ flex: 1, overflow: 'hidden' }}>
                <ProductCatalog
                  counts={placedCounts}
                  selectedId={selectedModelId}
                  onSelect={handleCatalogSelect}
                  onAddInstance={handleAddInstance}
                  onRemoveInstance={handleRemoveInstance}
                />
              </Box>
            </Tabs.Content>

            <Tabs.Content value="1" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <Box p="5" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Text size="5" weight="bold" mb="4" as="div">Summary</Text>

                <Box mb="6">
                  <Text size="3" weight="medium" mb="3" as="div">Placed Models</Text>
                  <Flex direction="column" gap="2">
                    {Object.entries(placedCounts).filter(([, count]) => count > 0).map(([id, count]) => (
                      <Box key={id} p="3" style={{ backgroundColor: 'var(--gray-2)', borderRadius: '6px' }}>
                        <Flex justify="between" align="center">
                          <Text size="2">Model {id}</Text>
                          <Flex gap="2" align="center">
                            <Text size="2" weight="medium">×{count}</Text>
                            <IconButton
                              size="1"
                              variant="soft"
                              onClick={() => handleRemoveInstance(parseInt(id))}
                            >
                              <Minus size={12} />
                            </IconButton>
                            <IconButton
                              size="1"
                              variant="soft"
                              onClick={() => handleAddInstance(parseInt(id))}
                            >
                              <Plus size={12} />
                            </IconButton>
                          </Flex>
                        </Flex>
                      </Box>
                    ))}
                    {Object.values(placedCounts).every(c => c === 0) && (
                      <Text size="2" style={{ color: 'var(--gray-11)' }}>No models placed yet</Text>
                    )}
                  </Flex>
                </Box>

                <Box style={{ marginTop: 'auto' }}>
                  <Button onClick={clearAll} variant="outline" style={{ width: '100%' }}>
                    <RotateCcw size={14} style={{ marginRight: 8 }} />
                    Clear All
                  </Button>
                </Box>
              </Box>
            </Tabs.Content>

            <Tabs.Content value="2" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <Box p="5" style={{ flex: 1 }}>
                <Text size="5" weight="bold" mb="2" as="div">Download</Text>
                <Text size="2" mb="5" as="div" style={{ color: 'var(--gray-11)' }}>
                  Export your design in various formats
                </Text>

                <Flex direction="column" gap="3">
                  <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                    <FileText size={16} style={{ marginRight: 8 }} />
                    Generate PDF
                  </Button>
                  <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                    <Image size={16} style={{ marginRight: 8 }} />
                    High-res Image
                  </Button>
                  <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                    <BoxIcon size={16} style={{ marginRight: 8 }} />
                    GLB 3D Model
                  </Button>
                </Flex>

                <Text size="5" weight="bold" mt="6" mb="2" as="div">Share</Text>
                <Flex direction="column" gap="3">
                  <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                    <Mail size={16} style={{ marginRight: 8 }} />
                    Share by Email
                  </Button>
                  <Button size="3" variant="outline" style={{ height: "44px", justifyContent: "flex-start" }}>
                    <QrCode size={16} style={{ marginRight: 8 }} />
                    Generate QR Code
                  </Button>
                </Flex>
              </Box>
            </Tabs.Content>

            <Tabs.Content value="3" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <Box p="5" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Text size="5" weight="bold" mb="4" as="div">Settings</Text>

                <Flex direction="column" gap="4">
                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium">Snap Items (Auto-Placement)</Text>
                      <Switch
                        checked={settings.snapItems}
                        onCheckedChange={(checked) => setSettings(prev => ({ ...prev, snapItems: checked }))}
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }}>
                      {settings.snapItems 
                        ? "Models auto-snap edge-to-edge. Turn OFF to drag models freely."
                        : "Models can be dragged freely on the floor/grid."
                      }
                    </Text>
                    {!settings.snapItems && (
                      <Box mt="2" p="2" style={{ backgroundColor: '#e8f4e8', borderRadius: 4 }}>
                        <Text size="1" style={{ color: '#2a7a2a' }}>
                          ✓ Free movement enabled - click and drag any model to reposition
                        </Text>
                      </Box>
                    )}
                  </Box>

                  <Box>
                    <Text size="3" weight="medium" mb="2">Placement Mode</Text>
                    <Text size="1" style={{ color: 'var(--gray-11)', marginBottom: 8, display: 'block' }}>
                      Direction for auto-placing new models
                    </Text>
                    <Select.Root value={placementMode} onValueChange={(val) => setPlacementMode(val as any)}>
                      <Select.Trigger style={{ width: '100%' }} />
                      <Select.Content>
                        <Select.Item value="right">Right</Select.Item>
                        <Select.Item value="left">Left</Select.Item>
                        <Select.Item value="alternate">Alternate</Select.Item>
                      </Select.Content>
                    </Select.Root>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium">Camera Auto Framing</Text>
                      <Switch
                        checked={settings.cameraAutoFraming}
                        onCheckedChange={(checked) => setSettings(prev => ({ ...prev, cameraAutoFraming: checked }))}
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }}>
                      Automatically adjust camera to frame the design
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium">Show Grid</Text>
                      <Switch
                        checked={settings.showGrid}
                        onCheckedChange={(checked) => setSettings(prev => ({ ...prev, showGrid: checked }))}
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }}>
                      Display reference grid in the 3D view
                    </Text>
                  </Box>

                  <Box>
                    <Flex align="center" justify="between" mb="2">
                      <Text size="3" weight="medium">Show Measurements</Text>
                      <Switch
                        checked={settings.showMeasurements}
                        onCheckedChange={(checked) => setSettings(prev => ({ ...prev, showMeasurements: checked }))}
                      />
                    </Flex>
                    <Text size="2" style={{ color: 'var(--gray-11)' }}>
                      Display dimensions on screen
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
