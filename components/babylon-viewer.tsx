"use client"

import { useEffect, useRef, useState } from 'react'
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  PointerEventTypes,
  Vector3,
  SceneLoader,
  Color4,
  MeshBuilder,
  Color3,
  Plane,
  TransformNode
} from '@babylonjs/core'
import '@babylonjs/loaders'
import { Box } from '@radix-ui/themes';
import '@radix-ui/themes/styles.css';

interface MeshInfo {
  id: string
  name: string
  center: { x: number; y: number; z: number }
  size: { x: number; y: number; z: number }
}

interface BabylonViewerProps {
  modelPath: string
  width?: number | string
  height?: number | string
  onMeshes?: (meshes: MeshInfo[]) => void
  onCameraReady?: (camera: ArcRotateCamera) => void
  onSceneReady?: (scene: Scene) => void
  showGrid?: boolean
  activeModel?: number | null
  shownModels?: number[]
  addSignal?: number
  addModelId?: number | null
  snapStep?: number
  placementMode?: 'right' | 'left' | 'alternate'
}

export default function BabylonViewer({ modelPath, width, height, onMeshes, onCameraReady, onSceneReady, showGrid, activeModel, shownModels, addSignal, addModelId, snapStep = 100, placementMode = 'right' }: BabylonViewerProps) {
  console.log('🚀 BabylonViewer component rendered with props:', { modelPath, activeModel, addSignal, addModelId })
  
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  // track placed instance counts per group
  const placedCountRef = useRef<Record<number, number>>({})
  // track rightmost X position per group for snapping
  const placedRightmostRef = useRef<Record<number, number>>({})

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true
    })
    engineRef.current = engine

    const createScene = async () => {
      const scene = new Scene(engine)
      sceneRef.current = scene

      // Disable Babylon's default loading screen if available
      try { (SceneLoader as any).ShowLoadingScreen = false } catch (e) { /* ignore */ }

      scene.clearColor = new Color4(0, 0, 0, 0)

      // Camera
      const camera = new ArcRotateCamera('camera', Math.PI / 2, Math.PI / 2.5, 10, Vector3.Zero(), scene)
      scene.activeCamera = camera
      camera.attachControl(canvas, true)
      
      // Restrict camera movement to external views only
      camera.lowerBetaLimit = 0.1;
      camera.upperBetaLimit = Math.PI / 2 - 0.1; // Prevent viewing from below
      camera.lowerRadiusLimit = 5;
      camera.checkCollisions = true;
      camera.collisionRadius = new Vector3(0.1, 0.1, 0.1);
      
      // Disable panning to prevent moving inside models
      camera.panningSensibility = 0;

      if (onCameraReady) {
        try { onCameraReady(camera) } catch (e) { /* ignore */ }
      }

      // Light
      const light = new HemisphericLight('light', new Vector3(0, 1, 0), scene)
      light.intensity = 0.7

      try {
        const modelPathUrl = typeof window !== 'undefined' ? `${window.location.origin}${modelPath}` : modelPath
        setIsLoading(true)
        setError(null)

        if (typeof window !== 'undefined') {
          const response = await fetch(modelPathUrl, { method: 'HEAD' })
          if (!response.ok) {
            throw new Error(`Model file not found: ${modelPathUrl} (Status: ${response.status})`)
          }
        }

        // small delay
        await new Promise(res => setTimeout(res, 100))

        await SceneLoader.AppendAsync(modelPathUrl, undefined, scene)
        setIsLoading(false)

        // collect meshes (exclude cameras/lights)
        const meshes = scene.meshes.filter(m => m.getClassName() !== 'ArcRotateCamera' && m.getClassName() !== 'HemisphericLight')

        // hide all meshes initially and enable collisions
        meshes.forEach(m => {
          m.isVisible = false;
          m.checkCollisions = true;
        })

        // mark model groups by mesh name
        const model1MeshNames = [
          "Solid074", "Solid073", "Solid072", "Solid080", "Solid081",
          "Solid082", "Solid076", "Solid075", "Solid078", "Solid077", "Solid079"
        ];
        const model2MeshNames = [
          "Solid064", "Solid061", "Solid065", "Solid066", "Solid062",
          "Solid067", "Solid063", "Solid068", "Solid069", "Solid070", "Solid071"
        ];
        const model1Set = new Set(model1MeshNames);
        const model2Set = new Set(model2MeshNames);

        meshes.forEach(mesh => {
          if (model1Set.has(mesh.name)) {
            // @ts-ignore
            mesh.metadata = mesh.metadata || {};
            // @ts-ignore
            mesh.metadata.modelGroup = 1;
            // mark original source meshes so clones aren't re-cloned
            // @ts-ignore
            mesh.metadata.original = true;
          } else if (model2Set.has(mesh.name)) {
            // @ts-ignore
            mesh.metadata = mesh.metadata || {};
            // @ts-ignore
            mesh.metadata.modelGroup = 2;
            // mark original source meshes so clones aren't re-cloned
            // @ts-ignore
            mesh.metadata.original = true;
          }
        });

        // store initial placed counts (start at 0)
        // (we rely on placedCountRef when adding clones later)

        // Set initial visibility based on `shownModels` (if provided) or `activeModel`.
        // Only show original source meshes for preview; clones will be created
        // later and should remain visible when added.
        meshes.forEach(mesh => {
          // @ts-ignore
          const group = mesh.metadata?.modelGroup
          // @ts-ignore
          const isOriginal = mesh.metadata?.original
          if (group) {
            if (isOriginal) {
              const isShown = Array.isArray(shownModels) ? shownModels.includes(group) : (activeModel === group)
              mesh.isVisible = isShown
            } else {
              mesh.isVisible = true
            }
          } else {
            mesh.isVisible = false
          }
        })

        // Notify parent about meshes
        if (onMeshes) {
          try {
            const info = meshes.map(m => ({
              id: m.uniqueId.toString(),
              name: m.name,
              center: { x: m.getBoundingInfo().boundingBox.centerWorld.x, y: m.getBoundingInfo().boundingBox.centerWorld.y, z: m.getBoundingInfo().boundingBox.centerWorld.z },
              size: { x: m.getBoundingInfo().boundingBox.extendSize.x * 2, y: m.getBoundingInfo().boundingBox.extendSize.y * 2, z: m.getBoundingInfo().boundingBox.extendSize.z * 2 }
            }))
            onMeshes(info)
          } catch (e) { /* ignore */ }
        }

      } catch (err) {
        console.error('Error loading model:', err)
        setIsLoading(false)
        setError(err instanceof Error ? err.message : 'Failed to load 3D model')
      }

      if (onSceneReady) {
        try { onSceneReady(scene) } catch (e) { /* ignore */ }
      }

      return scene
    }

    const init = async () => {
      try {
        await new Promise(res => setTimeout(res, 0))
        const scene = await createScene()
        engine.runRenderLoop(() => {
          if (sceneRef.current) sceneRef.current.render()
        })
      } catch (e) {
        console.error('Error initializing scene', e)
        setIsLoading(false)
      }
    }

    init()

    const handleResize = () => engineRef.current && engineRef.current.resize()
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      try { engine.dispose() } catch (e) { /* ignore */ }
      if (sceneRef.current) {
        try { sceneRef.current.dispose() } catch (e) { /* ignore */ }
      }
    }
  }, [modelPath])

  // Track last processed addSignal to avoid duplicate processing
  const lastAddSignalRef = useRef<number>(0)

  // respond to add-signal: clone original meshes belonging to addModelId and place them as exact duplicate
  useEffect(() => {
    console.log('🔵 addSignal effect triggered. addSignal:', addSignal, 'addModelId:', addModelId)
    
    const scene = sceneRef.current
    if (!scene) {
      console.log('❌ No scene available')
      return
    }
    if (typeof addSignal === 'undefined' || addSignal === null || addSignal === 0) {
      console.log('❌ Invalid addSignal:', addSignal)
      return
    }
    if (!addModelId) {
      console.log('❌ No addModelId')
      return
    }
    // Prevent duplicate processing of the same signal
    if (addSignal === lastAddSignalRef.current) {
      console.log('⚠️ Duplicate signal detected, skipping. Signal:', addSignal)
      return
    }
    lastAddSignalRef.current = addSignal
    
    console.log('✅ Processing addSignal:', addSignal, 'for model:', addModelId)

    const computeSceneBounds = () => {
      const relevant = scene.meshes.filter(m => m.isVisible && m.getClassName() !== 'ArcRotateCamera' && m.getClassName() !== 'HemisphericLight')
      if (!relevant.length) return null
      let minVec = relevant[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let maxVec = relevant[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < relevant.length; i++) {
        const bi = relevant[i].getBoundingInfo().boundingBox
        minVec.x = Math.min(minVec.x, bi.minimumWorld.x)
        minVec.y = Math.min(minVec.y, bi.minimumWorld.y)
        minVec.z = Math.min(minVec.z, bi.minimumWorld.z)
        maxVec.x = Math.max(maxVec.x, bi.maximumWorld.x)
        maxVec.y = Math.max(maxVec.y, bi.maximumWorld.y)
        maxVec.z = Math.max(maxVec.z, bi.maximumWorld.z)
      }
      return { min: minVec, max: maxVec }
    }

    try {
      const groupId = addModelId
      // only original source meshes (avoid cloning previously cloned instances)
      const originals = scene.meshes.filter(m => (m as any).metadata?.modelGroup === groupId && (m as any).metadata?.original)
      if (originals.length === 0) return

      // compute group bounding box in world space for the originals
      let min = originals[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let max = originals[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < originals.length; i++) {
        const bi = originals[i].getBoundingInfo().boundingBox
        min.x = Math.min(min.x, bi.minimumWorld.x)
        min.y = Math.min(min.y, bi.minimumWorld.y)
        min.z = Math.min(min.z, bi.minimumWorld.z)
        max.x = Math.max(max.x, bi.maximumWorld.x)
        max.y = Math.max(max.y, bi.maximumWorld.y)
        max.z = Math.max(max.z, bi.maximumWorld.z)
      }
      const groupWidth = max.x - min.x
      const originalMaxX = max.x  // Right edge of the original model's bounding box
      const originalMinX = min.x
      const groupCenter = min.add(max).scale(0.5)
      
      console.log('=== ORIGINAL MODEL BOUNDING BOX ===')
      console.log('Min:', { x: min.x, y: min.y, z: min.z })
      console.log('Max:', { x: max.x, y: max.y, z: max.z })
      console.log('Group Width:', groupWidth)
      console.log('Original Right Edge (max.x):', originalMaxX)

      // Count existing cloned instances (roots only)
      const existingRoots = scene.transformNodes.filter(t => t.name.startsWith(`model${groupId}_inst_`))
      const instanceCount = existingRoots.length

      console.log('\n=== INSTANCE COUNT ===')
      console.log('Existing instances:', instanceCount)

      // Determine placement offset so new instance follows overall placement order.
      // By default we append to the current rightmost edge of the entire scene.
      const sceneBounds = computeSceneBounds()
      let offsetX = 0
      if (placementMode === 'right') {
        const baseLeftEdge = sceneBounds ? sceneBounds.max.x : originalMinX
        offsetX = baseLeftEdge - originalMinX
      } else if (placementMode === 'left') {
        const baseRightEdge = sceneBounds ? sceneBounds.min.x : originalMaxX
        offsetX = baseRightEdge - originalMaxX
      } else {
        // alternate mode: fall back to previous even/odd spacing so users can still mirror around origin
        const k = Math.floor(instanceCount / 2) + 1
        const sign = (instanceCount % 2 === 0) ? 1 : -1
        offsetX = sign * k * groupWidth
      }

      console.log(`\n=== INSTANCE CALCULATION (${placementMode}) ===`)
      if (placementMode === 'right') {
        console.log('Scene right edge:', sceneBounds?.max.x ?? '(none)', '=> offsetX:', offsetX)
      } else if (placementMode === 'left') {
        console.log('Scene left edge:', sceneBounds?.min.x ?? '(none)', '=> offsetX:', offsetX)
      } else {
        console.log('Alternate placement using symmetric spacing, offsetX =', offsetX)
      }

      // increment placed count (for naming)
      placedCountRef.current[groupId] = (placedCountRef.current[groupId] || 0) + 1
      const idx = placedCountRef.current[groupId]

      // Create a root transform node positioned at the original group center plus offsetX.
      const newRoot = new TransformNode(`model${groupId}_inst_${idx}`, scene)
      newRoot.position = new Vector3(groupCenter.x + offsetX, groupCenter.y, groupCenter.z)
      
      console.log('\n=== NEW INSTANCE CREATED ===')
      console.log('Instance name:', `model${groupId}_inst_${idx}`)
      console.log('Root position:', { x: offsetX, y: 0, z: 0 })

      // Clone each original mesh and parent to the root
      // Reset clone position to zero so root offset handles placement
      originals.forEach(orig => {
        try {
          const clone = orig.clone(`${orig.name}_inst_${idx}`, newRoot)
          if (clone) {
            // Copy metadata but ensure cloned meshes are NOT marked as the original source
            const meta = { ...(orig as any).metadata }
            if (meta.original) delete meta.original
            meta.modelGroup = groupId
            ;(clone as any).metadata = meta
            // Position relative to the new root: compute original absolute position
            // and convert to a local offset from the group's world center so that
            // when parented to `newRoot` the clone appears at `origAbs + offsetX`.
            try {
              const origAbs = (orig as any).getAbsolutePosition ? (orig as any).getAbsolutePosition() : null
              if (origAbs) {
                const local = origAbs.subtract(groupCenter)
                clone.position = local
              } else {
                // fallback to original local position if absolute not available
                clone.position = orig.position.clone()
              }
            } catch (e) {
              clone.position = orig.position.clone()
            }
            clone.rotation = orig.rotation.clone()
            clone.scaling = orig.scaling.clone()
            clone.isVisible = true
            try {
              // Debug: log original vs cloned absolute positions to detect placement offsets
              const origAbs = (orig as any).getAbsolutePosition ? (orig as any).getAbsolutePosition() : null
              const cloneAbs = (clone as any).getAbsolutePosition ? (clone as any).getAbsolutePosition() : null
              console.log('Cloned mesh positions:', { name: orig.name, origAbs: origAbs ? { x: origAbs.x, y: origAbs.y, z: origAbs.z } : null, cloneAbs: cloneAbs ? { x: cloneAbs.x, y: cloneAbs.y, z: cloneAbs.z } : null })
            } catch (e) { /* ignore logging errors */ }
          }
        } catch (e) {
          console.warn('Failed to clone mesh for addSignal', e)
        }
      })

      // Create bounding box for the cloned instance and snap to intended edge
      try {
        const clonedMeshes = scene.meshes.filter(m => m.parent === newRoot && m.isVisible)
        if (clonedMeshes.length > 0) {
          let cmin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let cmax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
          for (let i = 1; i < clonedMeshes.length; i++) {
            const bi = clonedMeshes[i].getBoundingInfo().boundingBox
            cmin.x = Math.min(cmin.x, bi.minimumWorld.x)
            cmin.y = Math.min(cmin.y, bi.minimumWorld.y)
            cmin.z = Math.min(cmin.z, bi.minimumWorld.z)
            cmax.x = Math.max(cmax.x, bi.maximumWorld.x)
            cmax.y = Math.max(cmax.y, bi.maximumWorld.y)
            cmax.z = Math.max(cmax.z, bi.maximumWorld.z)
          }

          // Determine desired contact edge based on placementMode and instanceCount
          let desiredLeftEdge: number | null = null
          let desiredRightEdge: number | null = null
          if (placementMode === 'right') {
            desiredLeftEdge = originalMaxX + instanceCount * groupWidth
          } else if (placementMode === 'left') {
            desiredRightEdge = min.x - instanceCount * groupWidth
          } else { // alternate
            if (instanceCount % 2 === 0) {
              // even -> right side, k = instanceCount/2
              const k = Math.floor(instanceCount / 2)
              desiredLeftEdge = originalMaxX + k * groupWidth
            } else {
              // odd -> left side, k = (instanceCount-1)/2
              const k = Math.floor(instanceCount / 2)
              desiredRightEdge = min.x - k * groupWidth
            }
          }

          // Compute delta to snap
          let deltaX = 0
          if (desiredLeftEdge !== null) {
            deltaX = desiredLeftEdge - cmin.x
          } else if (desiredRightEdge !== null) {
            deltaX = desiredRightEdge - cmax.x
          }

          if (deltaX !== 0) {
            newRoot.position.x += deltaX
            // recompute bounds after snapping
            cmin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
            cmax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
            for (let i = 1; i < clonedMeshes.length; i++) {
              const bi2 = clonedMeshes[i].getBoundingInfo().boundingBox
              cmin.x = Math.min(cmin.x, bi2.minimumWorld.x)
              cmin.y = Math.min(cmin.y, bi2.minimumWorld.y)
              cmin.z = Math.min(cmin.z, bi2.minimumWorld.z)
              cmax.x = Math.max(cmax.x, bi2.maximumWorld.x)
              cmax.y = Math.max(cmax.y, bi2.maximumWorld.y)
              cmax.z = Math.max(cmax.z, bi2.maximumWorld.z)
            }
          }

          console.log('\n=== NEW INSTANCE BOUNDING BOX ===')
          console.log('Min:', { x: cmin.x, y: cmin.y, z: cmin.z })
          console.log('Max:', { x: cmax.x, y: cmax.y, z: cmax.z })
          console.log('Left edge (min.x):', cmin.x)
          console.log('Right edge (max.x):', cmax.x)
          console.log('Width:', cmax.x - cmin.x)

          const lines: Vector3[][] = [
            [new Vector3(cmin.x, cmin.y, cmin.z), new Vector3(cmax.x, cmin.y, cmin.z)],
            [new Vector3(cmax.x, cmin.y, cmin.z), new Vector3(cmax.x, cmax.y, cmin.z)],
            [new Vector3(cmax.x, cmax.y, cmin.z), new Vector3(cmin.x, cmax.y, cmin.z)],
            [new Vector3(cmin.x, cmax.y, cmin.z), new Vector3(cmin.x, cmin.y, cmin.z)],
            [new Vector3(cmin.x, cmin.y, cmax.z), new Vector3(cmax.x, cmin.y, cmax.z)],
            [new Vector3(cmax.x, cmin.y, cmax.z), new Vector3(cmax.x, cmax.y, cmax.z)],
            [new Vector3(cmax.x, cmax.y, cmax.z), new Vector3(cmin.x, cmax.y, cmax.z)],
            [new Vector3(cmin.x, cmax.y, cmax.z), new Vector3(cmin.x, cmin.y, cmax.z)],
            [new Vector3(cmin.x, cmin.y, cmin.z), new Vector3(cmin.x, cmin.y, cmax.z)],
            [new Vector3(cmax.x, cmin.y, cmin.z), new Vector3(cmax.x, cmin.y, cmax.z)],
            [new Vector3(cmax.x, cmax.y, cmin.z), new Vector3(cmax.x, cmax.y, cmax.z)],
            [new Vector3(cmin.x, cmax.y, cmin.z), new Vector3(cmin.x, cmax.y, cmax.z)]
          ]
          const bboxMesh = MeshBuilder.CreateLineSystem(`bbox_inst_${idx}`, { lines }, scene)
          ;(bboxMesh as any).color = Color3.Green()
          bboxMesh.isPickable = false
          bboxMesh.parent = newRoot
        }
      } catch (err) {
        console.warn('Failed to create bounding box for cloned instance', err)
      }

      // Update rightmost tracking (world coordinate): original right edge plus offset
      placedRightmostRef.current[groupId] = originalMaxX + offsetX
      
      // Final summary reflecting the chosen placement mode
      console.log('\n=== SUMMARY ===')
      if (placementMode === 'right') {
        const expectedLeft = originalMaxX + instanceCount * groupWidth
        console.log('Expected connection: Right side')
        console.log('Expected left edge:', expectedLeft)
      } else if (placementMode === 'left') {
        const expectedRight = min.x - instanceCount * groupWidth
        console.log('Expected connection: Left side')
        console.log('Expected right edge:', expectedRight)
      } else {
        if (instanceCount % 2 === 0) {
          const k = Math.floor(instanceCount / 2)
          const expectedLeft = originalMaxX + k * groupWidth
          console.log('Expected connection: Alternate (right)')
          console.log('Expected left edge:', expectedLeft)
        } else {
          const k = Math.floor(instanceCount / 2)
          const expectedRight = min.x - k * groupWidth
          console.log('Expected connection: Alternate (left)')
          console.log('Expected right edge:', expectedRight)
        }
      }
      console.log('============================================\n')
    } catch (e) {
      console.warn('Failed to handle addSignal', e)
    }
  }, [addSignal])

  // react to activeModel changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    try {
      // Only toggle visibility for original source meshes. Instances (clones)
      // should remain visible so multiple model types can coexist in the scene.
      scene.meshes.forEach(m => {
        // @ts-ignore
        const group = m.metadata?.modelGroup
        // @ts-ignore
        const isOriginal = m.metadata?.original
        if (group) {
          if (isOriginal) {
            // show original mesh when its group is either the activeModel
            // or included in the `shownModels` array (if provided).
            const isShown = Array.isArray(shownModels) ? shownModels.includes(group) : (activeModel === group)
            m.isVisible = isShown
          } else {
            // cloned instances remain visible regardless of which model is active
            m.isVisible = true
          }
        } else {
          m.isVisible = false
        }
      })
      // Reframe camera to visible model(s)
      const visibleMeshes = scene.meshes.filter(m => m.isVisible && m.getClassName() !== 'ArcRotateCamera' && m.getClassName() !== 'HemisphericLight')
      if (visibleMeshes.length > 0) {
        try {
          let min = visibleMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let max = visibleMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
          for (let i = 1; i < visibleMeshes.length; i++) {
            const bi = visibleMeshes[i].getBoundingInfo().boundingBox
            min.x = Math.min(min.x, bi.minimumWorld.x)
            min.y = Math.min(min.y, bi.minimumWorld.y)
            min.z = Math.min(min.z, bi.minimumWorld.z)
            max.x = Math.max(max.x, bi.maximumWorld.x)
            max.y = Math.max(max.y, bi.maximumWorld.y)
            max.z = Math.max(max.z, bi.maximumWorld.z)
          }
          const center = min.add(max).scale(0.5)
          const size = max.subtract(min)
          const camera = scene.activeCamera as ArcRotateCamera
          if (camera) {
            camera.setTarget(center)
            const radius = size.length() * 0.5
            const distance = radius / Math.tan(camera.fov / 2)
            camera.radius = Math.max(distance * 1.5, 5)
            camera.lowerRadiusLimit = Math.max(5, radius * 0.5)
            camera.upperRadiusLimit = radius * 10
            camera.beta = Math.min(camera.beta, Math.PI / 2 - 0.1) // Prevent viewing from below
            camera.alpha = Math.PI / 2
            camera.upperBetaLimit = Math.PI / 2 - 0.1 // Maintain restriction on viewing from below
          }
        } catch (err) {
          console.warn('Failed to reframe camera for visible meshes', err)
        }
      }

      // Handle bounding box for Model 1 and Model 2
      const bboxRoot = scene.getTransformNodeByName('__bboxRoot') as TransformNode | null
      if (bboxRoot) {
        bboxRoot.dispose()
      }
      if ((activeModel === 1 || activeModel === 2) && visibleMeshes.length > 0) {
        try {
          let min = visibleMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let max = visibleMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
          for (let i = 1; i < visibleMeshes.length; i++) {
            const bi = visibleMeshes[i].getBoundingInfo().boundingBox
            min.x = Math.min(min.x, bi.minimumWorld.x)
            min.y = Math.min(min.y, bi.minimumWorld.y)
            min.z = Math.min(min.z, bi.minimumWorld.z)
            max.x = Math.max(max.x, bi.maximumWorld.x)
            max.y = Math.max(max.y, bi.maximumWorld.y)
            max.z = Math.max(max.z, bi.maximumWorld.z)
          }
          
          console.log('\n=== ORIGINAL MODEL BBOX (activeModel changed) ===')
          console.log('Original model visible meshes:', visibleMeshes.length)
          console.log('Original Min:', { x: min.x, y: min.y, z: min.z })
          console.log('Original Max:', { x: max.x, y: max.y, z: max.z })
          console.log('Original Width:', max.x - min.x)
          console.log('Original Left Edge:', min.x)
          console.log('Original Right Edge:', max.x)
          console.log('============================================\n')
          
          const r = new TransformNode('__bboxRoot', scene)
          const lines: Vector3[][] = [
            [new Vector3(min.x, min.y, min.z), new Vector3(max.x, min.y, min.z)],
            [new Vector3(max.x, min.y, min.z), new Vector3(max.x, max.y, min.z)],
            [new Vector3(max.x, max.y, min.z), new Vector3(min.x, max.y, min.z)],
            [new Vector3(min.x, max.y, min.z), new Vector3(min.x, min.y, min.z)],
            [new Vector3(min.x, min.y, max.z), new Vector3(max.x, min.y, max.z)],
            [new Vector3(max.x, min.y, max.z), new Vector3(max.x, max.y, max.z)],
            [new Vector3(max.x, max.y, max.z), new Vector3(min.x, max.y, max.z)],
            [new Vector3(min.x, max.y, max.z), new Vector3(min.x, min.y, max.z)],
            [new Vector3(min.x, min.y, min.z), new Vector3(min.x, min.y, max.z)],
            [new Vector3(max.x, min.y, min.z), new Vector3(max.x, min.y, max.z)],
            [new Vector3(max.x, max.y, min.z), new Vector3(max.x, max.y, max.z)],
            [new Vector3(min.x, max.y, min.z), new Vector3(min.x, max.y, max.z)]
          ]
          const bboxMesh = MeshBuilder.CreateLineSystem('bboxLines', { lines }, scene)
            ; (bboxMesh as any).color = Color3.Green()
          bboxMesh.isPickable = false
          bboxMesh.parent = r
        } catch (err) {
          console.warn('Failed to create bounding box', err)
        }
      }

      scene.render(true, false)
    } catch (e) {
      console.warn('Failed to toggle activeModel', e)
    }
  }, [activeModel, shownModels])

  // Drag + snapping support
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    let draggingRoot: TransformNode | null = null
    let dragOffset = new Vector3(0, 0, 0)
    let planeY = 0

    function getInstanceRoots(): TransformNode[] {
      // Return instance roots for both model 1 and model 2
      return scene.transformNodes.filter(t => 
        (t.name.startsWith('model1') || t.name.startsWith('model2')) && t.name.includes('_inst_')
      )
    }

    function getBoundingBoxWorld(root: TransformNode) {
      const meshes = scene.meshes.filter(m => m.parent === root || m.parent?.parent === root || m === root)
      if (meshes.length === 0) {
        // no meshes, fallback
        return null
      }
      let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < meshes.length; i++) {
        const bi = meshes[i].getBoundingInfo().boundingBox
        min.x = Math.min(min.x, bi.minimumWorld.x)
        min.y = Math.min(min.y, bi.minimumWorld.y)
        min.z = Math.min(min.z, bi.minimumWorld.z)
        max.x = Math.max(max.x, bi.maximumWorld.x)
        max.y = Math.max(max.y, bi.maximumWorld.y)
        max.z = Math.max(max.z, bi.maximumWorld.z)
      }
      return { min, max }
    }

    function getLocalAnchorsFromBounds(min: Vector3, max: Vector3) {
      const center = min.add(max).scale(0.5)
      const size = max.subtract(min)
      // anchors relative to group center (root origin is at center when created)
      const halfX = size.x / 2
      const halfZ = size.z / 2
      return {
        right: new Vector3(halfX, 0, 0),
        left: new Vector3(-halfX, 0, 0),
        front: new Vector3(0, 0, halfZ),
        back: new Vector3(0, 0, -halfZ)
      }
    }

    function getWorldAnchor(root: TransformNode, localAnchor: Vector3) {
      // anchors are defined in root-local space (root origin is group center)
      return Vector3.TransformCoordinates(localAnchor, root.getWorldMatrix())
    }

    function setRootPositionWorld(root: TransformNode, worldPos: Vector3) {
      const p = root.parent
      if (!p) {
        root.position = worldPos
        return
      }
      try {
        const inv = p.getWorldMatrix().clone()
        inv.invert()
        const local = Vector3.TransformCoordinates(worldPos, inv)
        root.position = local
      } catch (e) {
        // fallback
        root.position = worldPos
      }
    }

    function snapToNeighbor(draggedRoot: TransformNode, neighbors: TransformNode[], threshold = (typeof snapStep === 'number' ? snapStep / 2 : 0.25)) {
      const draggedBounds = getBoundingBoxWorld(draggedRoot)
      if (!draggedBounds) return
      const anchors = getLocalAnchorsFromBounds(draggedBounds.min, draggedBounds.max)
      const worldDraggedRight = getWorldAnchor(draggedRoot, anchors.right)
      const worldDraggedLeft = getWorldAnchor(draggedRoot, anchors.left)
      const worldDraggedFront = getWorldAnchor(draggedRoot, anchors.front)
      const worldDraggedBack = getWorldAnchor(draggedRoot, anchors.back)

      for (const n of neighbors) {
        if (n === draggedRoot) continue
        const nb = getBoundingBoxWorld(n)
        if (!nb) continue
        const nAnchors = getLocalAnchorsFromBounds(nb.min, nb.max)
        const worldNeighborRight = getWorldAnchor(n, nAnchors.right)
        const worldNeighborLeft = getWorldAnchor(n, nAnchors.left)
        const worldNeighborFront = getWorldAnchor(n, nAnchors.front)
        const worldNeighborBack = getWorldAnchor(n, nAnchors.back)

        // Right (dragged) to Left (neighbor)
        let dist = Vector3.Distance(worldDraggedRight, worldNeighborLeft)
        if (dist < threshold) {
          const delta = worldNeighborLeft.subtract(worldDraggedRight)
          const draggedWorldPos = draggedRoot.getAbsolutePosition()
          const newWorldPos = draggedWorldPos.add(delta)
          // set position while keeping Y
          newWorldPos.y = draggedRoot.getAbsolutePosition().y
          setRootPositionWorld(draggedRoot, newWorldPos)
          return
        }

        // Left (dragged) to Right (neighbor)
        dist = Vector3.Distance(worldDraggedLeft, worldNeighborRight)
        if (dist < threshold) {
          const delta = worldNeighborRight.subtract(worldDraggedLeft)
          const draggedWorldPos = draggedRoot.getAbsolutePosition()
          const newWorldPos = draggedWorldPos.add(delta)
          newWorldPos.y = draggedRoot.getAbsolutePosition().y
          setRootPositionWorld(draggedRoot, newWorldPos)
          return
        }

        // Front (dragged) to Back (neighbor)
        dist = Vector3.Distance(worldDraggedFront, worldNeighborBack)
        if (dist < threshold) {
          const delta = worldNeighborBack.subtract(worldDraggedFront)
          const draggedWorldPos = draggedRoot.getAbsolutePosition()
          const newWorldPos = draggedWorldPos.add(delta)
          newWorldPos.y = draggedRoot.getAbsolutePosition().y
          setRootPositionWorld(draggedRoot, newWorldPos)
          return
        }

        // Back (dragged) to Front (neighbor)
        dist = Vector3.Distance(worldDraggedBack, worldNeighborFront)
        if (dist < threshold) {
          const delta = worldNeighborFront.subtract(worldDraggedBack)
          const draggedWorldPos = draggedRoot.getAbsolutePosition()
          const newWorldPos = draggedWorldPos.add(delta)
          newWorldPos.y = draggedRoot.getAbsolutePosition().y
          setRootPositionWorld(draggedRoot, newWorldPos)
          return
        }
      }
    }

    // Pointer handlers
    const pointerCallback = scene.onPointerObservable.add((pi) => {
      switch (pi.type) {
        case PointerEventTypes.POINTERDOWN: {
          const pick = scene.pick(scene.pointerX, scene.pointerY)
          if (!pick || !pick.pickedMesh) return
          // Only allow picking meshes that belong to model group 1 or 2
          const pickedMesh = pick.pickedMesh
          const meshGroup = (pickedMesh as any).metadata?.modelGroup
          if (meshGroup !== 1 && meshGroup !== 2) return
          // find transform root (model1_inst_* or model2_inst_*) for the picked mesh
          let node: any = pickedMesh
          let root: TransformNode | null = null
          while (node) {
            if (node.name && (node.name.startsWith('model1') || node.name.startsWith('model2')) && node.name.includes('_inst_')) {
              root = node as unknown as TransformNode
              break
            }
            if (node.parent) node = node.parent as any
            else break
          }
          if (!root) {
            // not a model instance
            return
          }
          draggingRoot = root
          planeY = root.getAbsolutePosition().y
          // compute drag offset
          const ray = pick.ray
          if (!ray) return
          const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), new Vector3(0, 1, 0))
          const intersection = ray.intersectsPlane(plane)
          if (!intersection) return
          dragOffset = root.getAbsolutePosition().subtract(intersection)
          break
        }
        case PointerEventTypes.POINTERMOVE: {
          if (!draggingRoot) return
          const pick = scene.createPickingRay(scene.pointerX, scene.pointerY, undefined, scene)
          const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), new Vector3(0, 1, 0))
          const intersection = pick.intersectsPlane(plane)
          if (!intersection) return
          const newWorld = intersection.add(dragOffset)
          // keep height constant
          newWorld.y = draggingRoot.getAbsolutePosition().y
          setRootPositionWorld(draggingRoot, newWorld)
          break
        }
        case PointerEventTypes.POINTERUP: {
          if (!draggingRoot) return
          const roots = getInstanceRoots()
          snapToNeighbor(draggingRoot, roots)
          draggingRoot = null
          dragOffset = new Vector3(0, 0, 0)
          break
        }
      }
    })

    return () => {
      try {
        scene.onPointerObservable.remove(pointerCallback)
      } catch (e) { /* ignore */ }
    }
  }, [sceneRef.current, snapStep])

  // grid toggling
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const root = scene.getTransformNodeByName('__gridRoot') as TransformNode | null

    if (showGrid) {
      if (!root) {
        const r = new TransformNode('__gridRoot', scene)
        const size = 4000
        const divisions = 40
        const half = size / 2
        const step = size / divisions
        const lines: Vector3[][] = []
        for (let i = 0; i <= divisions; i++) {
          const x = -half + i * step
          lines.push([new Vector3(x, 0, -half), new Vector3(x, 0, half)])
          const z = -half + i * step
          lines.push([new Vector3(-half, 0, z), new Vector3(half, 0, z)])
        }
        try {
          const grid = MeshBuilder.CreateLineSystem('gridLines', { lines }, scene)
            ; (grid as any).color = new Color3(0.78, 0.78, 0.78)
          grid.isPickable = false
          grid.parent = r
          r.position = new Vector3(0, 0, 0)
        } catch (e) {
          console.warn('Failed to create grid', e)
        }
      } else {
        root.setEnabled(true)
      }
    } else {
      if (root) root.setEnabled(false)
    }
  }, [showGrid])



















  const styleWidth = typeof width === 'number' ? `${width}px` : width ?? '100%'
  const styleHeight = typeof height === 'number' ? `${height}px` : height ?? '100%'

  return (
    <Box position="relative" width={styleWidth as string} height={styleHeight as string}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', outline: 'none', WebkitTapHighlightColor: 'transparent' }}
        onContextMenu={(e) => e.preventDefault()}
      />

      {isLoading && !error && (
        <Box position="absolute" top="0" left="0" right="0" bottom="0" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)', zIndex: 1000 }}>
          <Box style={{ width: '48px', height: '48px' }} className="rt-rotate-animation">
            <svg viewBox="0 0 24 24" style={{ width: '100%', height: '100%' }}>
              <circle cx="12" cy="12" r="10" fill="none" stroke="var(--accent-9)" strokeWidth="4" strokeLinecap="round" strokeDasharray="60" strokeDashoffset="15" />
            </svg>
          </Box>
          <Box as="span" style={{ marginTop: '16px', fontSize: '14px', color: 'var(--gray-12)', fontWeight: 500 }}>Loading 3D model...</Box>
        </Box>
      )}

      {error && (
        <Box position="absolute" top="0" left="0" right="0" bottom="0" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)', zIndex: 1000, padding: '20px', textAlign: 'center' }}>
          <Box style={{ width: '48px', height: '48px', marginBottom: '16px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="red" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          </Box>
          <Box as="span" style={{ fontSize: '14px', color: 'var(--gray-12)', fontWeight: 500, marginBottom: '8px' }}>Error Loading Model</Box>
          <Box as="span" style={{ fontSize: '12px', color: 'var(--gray-11)', maxWidth: '80%' }}>{error}</Box>
        </Box>
      )}
    </Box>
  )
}