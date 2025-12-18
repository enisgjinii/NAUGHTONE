'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  DirectionalLight,
  Vector3,
  SceneLoader,
  Color4,
  Color3,
  MeshBuilder,
  TransformNode,
  AbstractMesh,
  PointerEventTypes,
  Plane,
  StandardMaterial,
} from '@babylonjs/core'
import '@babylonjs/loaders'
import { Box } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'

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

interface MultiModelViewerProps {
  width?: number | string
  height?: number | string
  showGrid?: boolean
  snapEnabled?: boolean
  snapThreshold?: number
  onModelPlaced?: (modelId: number, count: number) => void
  onModelRemoved?: (modelId: number, count: number) => void
}

// Store model templates (original loaded models)
const modelTemplates: Map<number, AbstractMesh[]> = new Map()

export default function MultiModelViewer({
  width,
  height,
  showGrid = false,
  snapEnabled = true,
  snapThreshold = 50,
  onModelPlaced,
  onModelRemoved,
}: MultiModelViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [placedModels, setPlacedModels] = useState<PlacedModel[]>([])
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [previewModel, setPreviewModel] = useState<{
    modelId: number
    rootNode: TransformNode | null
    boundingBoxMesh: AbstractMesh | null
  } | null>(null)
  const [modelCounts, setModelCounts] = useState<Record<number, number>>({})

  const placedModelsRef = useRef<PlacedModel[]>([])
  const draggingRef = useRef<{
    root: TransformNode
    offset: Vector3
    planeY: number
  } | null>(null)

  // Initialize scene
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
    scene.clearColor = new Color4(0.95, 0.95, 0.95, 1)

    // Camera
    const camera = new ArcRotateCamera(
      'camera',
      Math.PI / 4,
      Math.PI / 3,
      20,
      Vector3.Zero(),
      scene
    )
    camera.attachControl(canvas, true)
    camera.lowerBetaLimit = 0.1
    camera.upperBetaLimit = Math.PI / 2 - 0.1
    camera.lowerRadiusLimit = 2
    camera.upperRadiusLimit = 50 // Limit zoom out
    camera.wheelPrecision = 50
    camera.panningSensibility = 100
    cameraRef.current = camera

    // Lights
    const hemisphericLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene)
    hemisphericLight.intensity = 0.6

    const directionalLight = new DirectionalLight('dirLight', new Vector3(-1, -2, -1), scene)
    directionalLight.intensity = 0.4

    // Ground plane (invisible, for picking)
    const ground = MeshBuilder.CreateGround('ground', { width: 1000, height: 1000 }, scene)
    ground.isVisible = false
    ground.isPickable = true

    // Pointer events for dragging
    scene.onPointerObservable.add(pointerInfo => {
      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERDOWN:
          handlePointerDown(pointerInfo)
          break
        case PointerEventTypes.POINTERMOVE:
          handlePointerMove(pointerInfo)
          break
        case PointerEventTypes.POINTERUP:
          handlePointerUp()
          break
      }
    })

    engine.runRenderLoop(() => {
      scene.render()
    })

    const handleResize = () => engine.resize()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      engine.dispose()
      scene.dispose()
    }
  }, [])

  // Grid toggle
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const existingGrid = scene.getTransformNodeByName('__gridRoot')
    if (existingGrid) {
      existingGrid.setEnabled(showGrid)
      return
    }

    if (showGrid) {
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
        ; (gridMesh as any).color = new Color3(0.8, 0.8, 0.8)
      gridMesh.isPickable = false
      gridMesh.parent = gridRoot
    }
  }, [showGrid])

  // Handle pointer down for dragging
  const handlePointerDown = useCallback((pointerInfo: any) => {
    const scene = sceneRef.current
    if (!scene) return

    const pick = scene.pick(scene.pointerX, scene.pointerY)
    if (!pick?.pickedMesh) return

    // Find if this mesh belongs to a placed model
    let currentNode: any = pick.pickedMesh
    let foundRoot: TransformNode | null = null

    while (currentNode) {
      if (currentNode.name?.startsWith('placedModel_')) {
        foundRoot = currentNode
        break
      }
      currentNode = currentNode.parent
    }

    if (!foundRoot) return

    // Start dragging
    const planeY = foundRoot.position.y
    const ray = pick.ray
    if (!ray) return

    const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
    const distance = ray.intersectsPlane(plane)
    if (typeof distance !== 'number') return
    const intersection = ray.origin.add(ray.direction.scale(distance))

    draggingRef.current = {
      root: foundRoot,
      offset: foundRoot.position.subtract(intersection),
      planeY,
    }

    // Disable camera controls while dragging
    if (cameraRef.current) {
      cameraRef.current.detachControl()
    }
  }, [])

  // Handle pointer move for dragging
  const handlePointerMove = useCallback(
    (pointerInfo: any) => {
      if (!draggingRef.current) return
      const scene = sceneRef.current
      if (!scene) return

      const { root, offset, planeY } = draggingRef.current
      const ray = scene.createPickingRay(
        scene.pointerX,
        scene.pointerY,
        null,
        cameraRef.current || null
      )

      const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
      const distance = ray.intersectsPlane(plane)
      if (typeof distance !== 'number') return
      const intersection = ray.origin.add(ray.direction.scale(distance))

      const newPos = intersection.add(offset)
      newPos.y = planeY
      root.position = newPos

      // Apply snapping if enabled
      if (snapEnabled) {
        snapToNeighbors(root)
      }
    },
    [snapEnabled, snapThreshold]
  )

  // Handle pointer up
  const handlePointerUp = useCallback(() => {
    if (draggingRef.current) {
      // Final snap
      if (snapEnabled) {
        snapToNeighbors(draggingRef.current.root)
      }
      draggingRef.current = null

      // Re-enable camera controls
      if (cameraRef.current && canvasRef.current) {
        cameraRef.current.attachControl(canvasRef.current, true)
      }
    }
  }, [snapEnabled])

  // Snap to neighboring models
  const snapToNeighbors = useCallback(
    (root: TransformNode) => {
      const scene = sceneRef.current
      if (!scene) return

      const currentModel = placedModelsRef.current.find(m => m.rootNode === root)
      if (!currentModel) return

      const threshold = snapThreshold

      for (const neighbor of placedModelsRef.current) {
        if (neighbor.rootNode === root) continue

        const currentBounds = getBoundsWorld(root, scene)
        const neighborBounds = getBoundsWorld(neighbor.rootNode, scene)
        if (!currentBounds || !neighborBounds) continue

        // Check X-axis snapping
        const gapRightToLeft = Math.abs(currentBounds.max.x - neighborBounds.min.x)
        if (gapRightToLeft < threshold) {
          const offsetX = neighborBounds.min.x - currentBounds.max.x
          root.position.x += offsetX
          return
        }

        const gapLeftToRight = Math.abs(currentBounds.min.x - neighborBounds.max.x)
        if (gapLeftToRight < threshold) {
          const offsetX = neighborBounds.max.x - currentBounds.min.x
          root.position.x += offsetX
          return
        }

        // Check Z-axis snapping
        const gapFrontToBack = Math.abs(currentBounds.max.z - neighborBounds.min.z)
        if (gapFrontToBack < threshold) {
          const offsetZ = neighborBounds.min.z - currentBounds.max.z
          root.position.z += offsetZ
          return
        }

        const gapBackToFront = Math.abs(currentBounds.min.z - neighborBounds.max.z)
        if (gapBackToFront < threshold) {
          const offsetZ = neighborBounds.max.z - currentBounds.min.z
          root.position.z += offsetZ
          return
        }
      }
    },
    [snapThreshold]
  )

  // Get bounding box in world space
  const getBoundsWorld = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m => m.parent === root || (m.parent && m.parent.parent === root)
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

  // Load model template
  const loadModelTemplate = useCallback(async (modelId: number): Promise<AbstractMesh[]> => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not initialized')

    // Check if already loaded
    if (modelTemplates.has(modelId)) {
      return modelTemplates.get(modelId)!
    }

    const modelPath = `/Models [ UK ]/Model_${modelId}.glb`
    const fullPath = `${window.location.origin}${modelPath}`

    // Check if file exists
    const response = await fetch(fullPath, { method: 'HEAD' })
    if (!response.ok) {
      throw new Error(`Model file not found: ${modelPath}`)
    }

    // Load the model
    const result = await SceneLoader.ImportMeshAsync('', fullPath, '', scene)
    const meshes = result.meshes.filter(m => m.name !== '__root__')

    // Hide template meshes and mark them
    meshes.forEach(mesh => {
      mesh.isVisible = false
      mesh.isPickable = false
        ; (mesh as any).metadata = {
          ...((mesh as any).metadata || {}),
          isTemplate: true,
          templateModelId: modelId,
        }
    })

    modelTemplates.set(modelId, meshes)
    return meshes
  }, [])

  // Preview model (show bounding box)
  const previewModelById = useCallback(
    async (modelId: number) => {
      const scene = sceneRef.current
      if (!scene) return

      // Clear previous preview
      clearPreview()

      setIsLoading(true)
      setError(null)

      try {
        const templateMeshes = await loadModelTemplate(modelId)

        // Calculate bounding box of template
        let min = templateMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
        let max = templateMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

        for (let i = 1; i < templateMeshes.length; i++) {
          const bb = templateMeshes[i].getBoundingInfo().boundingBox
          min = Vector3.Minimize(min, bb.minimumWorld)
          max = Vector3.Maximize(max, bb.maximumWorld)
        }

        // Create preview root
        const previewRoot = new TransformNode(`preview_${modelId}`, scene)

        // Calculate preview position in circular arrangement
        const totalModels = placedModelsRef.current.length + 1
        const radius = Math.max(5, totalModels * 0.8)
        const angleStep = (2 * Math.PI) / Math.max(totalModels, 8)
        const currentIndex = placedModelsRef.current.length
        const angle = currentIndex * angleStep - Math.PI / 2

        previewRoot.position.x = Math.cos(angle) * radius
        previewRoot.position.z = Math.sin(angle) * radius
        previewRoot.rotation.y = angle + Math.PI / 2

        // Create bounding box visualization
        const boxWidth = max.x - min.x
        const boxHeight = max.y - min.y
        const boxDepth = max.z - min.z
        const center = Vector3.Center(min, max)

        // Create wireframe bounding box
        const lines: Vector3[][] = [
          // Bottom face
          [new Vector3(min.x, min.y, min.z), new Vector3(max.x, min.y, min.z)],
          [new Vector3(max.x, min.y, min.z), new Vector3(max.x, min.y, max.z)],
          [new Vector3(max.x, min.y, max.z), new Vector3(min.x, min.y, max.z)],
          [new Vector3(min.x, min.y, max.z), new Vector3(min.x, min.y, min.z)],
          // Top face
          [new Vector3(min.x, max.y, min.z), new Vector3(max.x, max.y, min.z)],
          [new Vector3(max.x, max.y, min.z), new Vector3(max.x, max.y, max.z)],
          [new Vector3(max.x, max.y, max.z), new Vector3(min.x, max.y, max.z)],
          [new Vector3(min.x, max.y, max.z), new Vector3(min.x, max.y, min.z)],
          // Vertical edges
          [new Vector3(min.x, min.y, min.z), new Vector3(min.x, max.y, min.z)],
          [new Vector3(max.x, min.y, min.z), new Vector3(max.x, max.y, min.z)],
          [new Vector3(max.x, min.y, max.z), new Vector3(max.x, max.y, max.z)],
          [new Vector3(min.x, min.y, max.z), new Vector3(min.x, max.y, max.z)],
        ]

        // Offset lines to be relative to center (since they'll be parented to previewRoot)
        const offsetLines = lines.map(line => line.map(v => v.subtract(center)))

        const bboxMesh = MeshBuilder.CreateLineSystem(
          `previewBBox_${modelId}`,
          { lines: offsetLines },
          scene
        )
          ; (bboxMesh as any).color = new Color3(0.2, 0.6, 1) // Blue color for preview
        bboxMesh.isPickable = false
        bboxMesh.parent = previewRoot

        // Adjust preview root position to account for center offset
        previewRoot.position.y = center.y

        setPreviewModel({
          modelId,
          rootNode: previewRoot,
          boundingBoxMesh: bboxMesh,
        })

        setSelectedModelId(modelId)

        // Frame camera to show preview
        frameCameraToFit()
      } catch (err) {
        console.error('Error previewing model:', err)
        setError(err instanceof Error ? err.message : 'Failed to preview model')
      } finally {
        setIsLoading(false)
      }
    },
    [loadModelTemplate]
  )

  // Clear preview
  const clearPreview = useCallback(() => {
    if (previewModel?.rootNode) {
      previewModel.rootNode.dispose()
    }
    setPreviewModel(null)
  }, [previewModel])

  // Add model to canvas (confirm placement)
  const addModelToCanvas = useCallback(
    async (modelId: number) => {
      const scene = sceneRef.current
      if (!scene) return

      setIsLoading(true)

      try {
        const templateMeshes = await loadModelTemplate(modelId)

        // Calculate bounding box
        let min = templateMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
        let max = templateMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

        for (let i = 1; i < templateMeshes.length; i++) {
          const bb = templateMeshes[i].getBoundingInfo().boundingBox
          min = Vector3.Minimize(min, bb.minimumWorld)
          max = Vector3.Maximize(max, bb.maximumWorld)
        }

        const center = Vector3.Center(min, max)
        const modelWidth = max.x - min.x

        // Create instance root
        const instanceCount = (modelCounts[modelId] || 0) + 1
        const instanceId = `placedModel_${modelId}_${instanceCount}`
        const instanceRoot = new TransformNode(instanceId, scene)

        // Calculate placement position in a circular arrangement
        const totalModels = placedModelsRef.current.length + 1
        const radius = Math.max(5, totalModels * 0.8) // Dynamic radius based on model count
        const angleStep = (2 * Math.PI) / Math.max(totalModels, 8) // Divide circle evenly
        const currentIndex = placedModelsRef.current.length
        const angle = currentIndex * angleStep - Math.PI / 2 // Start from top

        // Position on circle
        instanceRoot.position.x = Math.cos(angle) * radius
        instanceRoot.position.z = Math.sin(angle) * radius

        // Rotate model to face center of circle
        instanceRoot.rotation.y = angle + Math.PI / 2

        // Clone meshes
        const clonedMeshes: AbstractMesh[] = []
        templateMeshes.forEach((templateMesh, index) => {
          const clone = templateMesh.clone(`${instanceId}_mesh_${index}`, instanceRoot)
          if (clone) {
            // Position relative to center
            const offset = templateMesh.getAbsolutePosition().subtract(center)
            clone.position = offset
            clone.isVisible = true
            clone.isPickable = true
              ; (clone as any).metadata = {
                instanceId,
                modelId,
                isPlaced: true,
              }
            clonedMeshes.push(clone)
          }
        })

        // Update bounding box after cloning
        clonedMeshes.forEach(m => m.computeWorldMatrix(true))

        let newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
        let newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

        for (let i = 1; i < clonedMeshes.length; i++) {
          const bb = clonedMeshes[i].getBoundingInfo().boundingBox
          newMin = Vector3.Minimize(newMin, bb.minimumWorld)
          newMax = Vector3.Maximize(newMax, bb.maximumWorld)
        }

        // Create visible bounding box for placed model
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

        const placedBBox = MeshBuilder.CreateLineSystem(
          `${instanceId}_bbox`,
          { lines: bboxLines },
          scene
        )
          ; (placedBBox as any).color = new Color3(0.2, 0.8, 0.2) // Green for placed
        placedBBox.isPickable = false

        // Store placed model
        const placedModel: PlacedModel = {
          id: instanceId,
          modelId,
          rootNode: instanceRoot,
          meshes: clonedMeshes,
          boundingBox: { min: newMin, max: newMax },
        }

        setPlacedModels(prev => {
          const newList = [...prev, placedModel]
          placedModelsRef.current = newList
          return newList
        })

        // Update count
        setModelCounts(prev => {
          const newCount = (prev[modelId] || 0) + 1
          onModelPlaced?.(modelId, newCount)
          return { ...prev, [modelId]: newCount }
        })

        // Clear preview after adding
        clearPreview()

        // Frame camera
        frameCameraToFit()
      } catch (err) {
        console.error('Error adding model:', err)
        setError(err instanceof Error ? err.message : 'Failed to add model')
      } finally {
        setIsLoading(false)
      }
    },
    [loadModelTemplate, modelCounts, clearPreview, onModelPlaced]
  )

  // Remove last instance of a model
  const removeModelInstance = useCallback(
    (modelId: number) => {
      const scene = sceneRef.current
      if (!scene) return

      // Find last instance of this model
      const instances = placedModelsRef.current.filter(m => m.modelId === modelId)
      if (instances.length === 0) return

      const lastInstance = instances[instances.length - 1]

      // Remove from scene
      lastInstance.rootNode.dispose()

      // Update state
      setPlacedModels(prev => {
        const newList = prev.filter(m => m.id !== lastInstance.id)
        placedModelsRef.current = newList
        return newList
      })

      // Update count
      setModelCounts(prev => {
        const newCount = Math.max(0, (prev[modelId] || 0) - 1)
        onModelRemoved?.(modelId, newCount)
        return { ...prev, [modelId]: newCount }
      })

      frameCameraToFit()
    },
    [onModelRemoved]
  )

  // Calculate scene bounds (all placed models)
  const calculateSceneBounds = useCallback(() => {
    const scene = sceneRef.current
    if (!scene) return null

    const visibleMeshes = scene.meshes.filter(
      m => m.isVisible && (m as any).metadata?.isPlaced && m.getClassName() !== 'LinesMesh'
    )

    if (visibleMeshes.length === 0) return null

    let min = visibleMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = visibleMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

    for (let i = 1; i < visibleMeshes.length; i++) {
      const bb = visibleMeshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    return { min, max }
  }, [])

  // Frame camera to fit all content
  const frameCameraToFit = useCallback(() => {
    const scene = sceneRef.current
    const camera = cameraRef.current
    if (!scene || !camera) return

    const bounds = calculateSceneBounds()
    if (!bounds) {
      camera.setTarget(Vector3.Zero())
      camera.radius = 15
      return
    }

    const center = Vector3.Center(bounds.min, bounds.max)
    const size = bounds.max.subtract(bounds.min)
    const maxDim = Math.max(size.x, size.y, size.z)

    camera.setTarget(center)
    camera.radius = Math.max(maxDim * 1.5, 10)
  }, [calculateSceneBounds])

  // Clear all placed models
  const clearAll = useCallback(() => {
    placedModelsRef.current.forEach(model => {
      model.rootNode.dispose()
    })
    setPlacedModels([])
    placedModelsRef.current = []
    setModelCounts({})
    clearPreview()
    frameCameraToFit()
  }, [clearPreview, frameCameraToFit])

  // Expose methods for parent component
  useEffect(() => {
    // Attach methods to window for debugging
    ; (window as any).__multiModelViewer = {
      previewModel: previewModelById,
      addModel: addModelToCanvas,
      removeModel: removeModelInstance,
      clearAll,
      getModelCounts: () => modelCounts,
      getPlacedModels: () => placedModelsRef.current,
    }
  }, [previewModelById, addModelToCanvas, removeModelInstance, clearAll, modelCounts])

  const styleWidth = typeof width === 'number' ? `${width}px` : (width ?? '100%')
  const styleHeight = typeof height === 'number' ? `${height}px` : (height ?? '100%')

  return (
    <Box position="relative" style={{ width: styleWidth, height: styleHeight }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          outline: 'none',
        }}
        onContextMenu={e => e.preventDefault()}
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
            backgroundColor: 'rgba(255,255,255,0.8)',
            zIndex: 10,
          }}
        >
          <Box style={{ textAlign: 'center' }}>
            <div style={{ marginBottom: 8 }}>Loading model...</div>
          </Box>
        </Box>
      )}

      {error && (
        <Box
          position="absolute"
          style={{
            top: 10,
            left: 10,
            right: 10,
            padding: 10,
            backgroundColor: '#fee',
            borderRadius: 4,
            color: '#c00',
            zIndex: 10,
          }}
        >
          {error}
        </Box>
      )}

      {/* Floating controls */}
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
          zIndex: 10,
        }}
      >
        {previewModel && (
          <button
            onClick={() => addModelToCanvas(previewModel.modelId)}
            style={{
              padding: '8px 16px',
              backgroundColor: '#4c8bf5',
              color: 'white',
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            Add Model {previewModel.modelId}
          </button>
        )}
        {placedModels.length > 0 && (
          <button
            onClick={clearAll}
            style={{
              padding: '8px 16px',
              backgroundColor: '#f44',
              color: 'white',
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 14,
            }}
          >
            Clear All
          </button>
        )}
      </Box>
    </Box>
  )
}

// Export methods as named exports for use in parent components
export type MultiModelViewerRef = {
  previewModel: (modelId: number) => Promise<void>
  addModel: (modelId: number) => Promise<void>
  removeModel: (modelId: number) => void
  clearAll: () => void
  getModelCounts: () => Record<number, number>
}
