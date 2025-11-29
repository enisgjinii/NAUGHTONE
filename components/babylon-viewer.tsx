"use client"

import { useEffect, useRef } from 'react'
import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, SceneLoader, Color4, MeshBuilder, StandardMaterial, Color3, TransformNode, BoundingInfo } from '@babylonjs/core'
import '@babylonjs/loaders'

interface MeshInfo {
  id: string
  name: string
  center: { x: number; y: number; z: number }
  size: { x: number; y: number; z: number }
}

interface BabylonViewerProps {
  modelPath: string
  // allow numeric pixel sizes or CSS strings like '100%'
  width?: number | string
  height?: number | string
  onMeshes?: (meshes: MeshInfo[]) => void
}

export default function BabylonViewer({ modelPath, width, height, onMeshes }: BabylonViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true)

    const createScene = async () => {
      const scene = new Scene(engine)

      // Disable Babylon's default loading screen (the small Babylon logo)
      // This prevents the default splash/logo from appearing while models load.
      try {
        SceneLoader.ShowLoadingScreen = false
      } catch (e) {
        // ignore if not available in this build
      }

      // Make scene background transparent so the canvas shows page background
      scene.clearColor = new Color4(0, 0, 0, 0)

      // Camera
      const camera = new ArcRotateCamera(
        'camera',
        -Math.PI / 2,
        Math.PI / 2.5,
        10,
        Vector3.Zero(),
        scene
      )
      scene.activeCamera = camera
      camera.attachControl(canvas, true)

      // Light
      const light = new HemisphericLight('light', new Vector3(0, 1, 0), scene)
      light.intensity = 0.7

      // Load GLTF/GLB model
      try {
        const modelUrl = typeof window !== 'undefined' ? `${window.location.origin}${modelPath}` : modelPath
        await SceneLoader.AppendAsync(modelUrl, undefined, scene)
        
        // Get all meshes in the scene (exclude cameras)
        const meshes = scene.meshes.filter(m => m.getClassName() !== "ArcRotateCamera" && m.getClassName() !== "HemisphericLight")
        if (meshes.length > 0) {
          // Compute combined bounding box across all meshes
          let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

          for (let i = 1; i < meshes.length; i++) {
            const bi = meshes[i].getBoundingInfo().boundingBox
            const mMin = bi.minimumWorld
            const mMax = bi.maximumWorld
            min.x = Math.min(min.x, mMin.x)
            min.y = Math.min(min.y, mMin.y)
            min.z = Math.min(min.z, mMin.z)
            max.x = Math.max(max.x, mMax.x)
            max.y = Math.max(max.y, mMax.y)
            max.z = Math.max(max.z, mMax.z)
          }

          // Center and size
          const center = min.add(max).scale(0.5)
          const size = max.subtract(min)
          const maxDimension = Math.max(size.x, size.y, size.z)

          // Auto-size: create a root node, reparent meshes under it, translate to origin and scale
          try {
            const root = new TransformNode('model_root', scene)
            // move model so center is at origin by placing root at -center
            root.position = center.scale(-1)

            meshes.forEach((m) => {
              try {
                m.setParent(root)
              } catch (e) {
                // ignore
              }
            })

            // Desired size in world units for the largest dimension (tweakable)
            const desiredSize = 2.0
            const scaleFactor = maxDimension > 0 ? (desiredSize / maxDimension) : 1
            root.scaling = new Vector3(scaleFactor, scaleFactor, scaleFactor)

            // Calculate bounding sphere for better camera framing
            const boundingInfo = new BoundingInfo(min, max);
            const radius = boundingInfo.boundingSphere.radius * scaleFactor;

            // After scaling, set camera to target the origin (model centered) and set radius
            camera.setTarget(Vector3.Zero())
            
            // Improved camera positioning to ensure the model fits perfectly in view
            const distance = radius / Math.tan(camera.fov / 2)
            camera.radius = Math.max(distance * 1.2, desiredSize * 1.2)
            camera.lowerRadiusLimit = Math.max(0.01, radius * 0.1)
            camera.upperRadiusLimit = radius * 5
            
            // Set camera angles to better frame the model
            camera.beta = Math.PI / 2.5
            camera.alpha = -Math.PI / 2
            
            // Ensure the model is visible by adjusting camera position if needed
            camera.onViewMatrixChangedObservable.addOnce(() => {
              // Force a render to ensure everything is positioned correctly
              scene.render()
            })
          } catch (e) {
            // fallback: center camera on computed center
            camera.setTarget(center)
            const boundingSize = max.subtract(min);
            const radius = boundingSize.length() * 0.5;
            camera.radius = Math.max(radius * 1.5, 5)
            camera.lowerRadiusLimit = Math.max(0.1, radius * 0.1)
            camera.upperRadiusLimit = radius * 10
          }

          // Create a single green wireframe material for bounding boxes
          const bboxMat = new StandardMaterial('bboxMat', scene)
          bboxMat.diffuseColor = new Color3(0, 0.8, 0)
          bboxMat.emissiveColor = new Color3(0, 0.9, 0)
          bboxMat.alpha = 1
          bboxMat.wireframe = true
          bboxMat.backFaceCulling = false

          // For each mesh, add a green bounding box (wireframe)
          const reported: MeshInfo[] = []
          meshes.forEach((m, idx) => {
            try {
              const bi = m.getBoundingInfo().boundingBox
              const mMin = bi.minimumWorld
              const mMax = bi.maximumWorld
              const center2 = mMin.add(mMax).scale(0.5)
              const size2 = mMax.subtract(mMin)

              // Avoid zero-size boxes
              const safeSize = new Vector3(
                Math.max(0.0001, Math.abs(size2.x)),
                Math.max(0.0001, Math.abs(size2.y)),
                Math.max(0.0001, Math.abs(size2.z))
              )

              const box = MeshBuilder.CreateBox(`bbox-${idx}-${m.name || 'mesh'}`, {
                width: safeSize.x,
                height: safeSize.y,
                depth: safeSize.z,
              }, scene)
              box.position = center2
              box.material = bboxMat
              box.isPickable = false
              box.visibility = 1
              // collect info for callback
              reported.push({
                id: box.id,
                name: m.name || `mesh-${idx}`,
                center: { x: center2.x, y: center2.y, z: center2.z },
                size: { x: safeSize.x, y: safeSize.y, z: safeSize.z },
              })
            } catch (e) {
              // ignore per-mesh errors
            }
          })

          // notify parent with mesh infos
          if (onMeshes && reported.length > 0) {
            try { onMeshes(reported) } catch (e) { /* ignore */ }
          }
        }
      } catch (error) {
        console.error('Error loading model:', error)
      }

      return scene
    }

    const scenePromise = createScene()

    const renderLoop = async () => {
      const scene = await scenePromise
      scene.render()
    }

    engine.runRenderLoop(renderLoop)

    const handleResize = () => {
      engine.resize()
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      engine.dispose()
    }
  }, [modelPath])

  // Determine CSS width/height values. Default to 100% of parent.
  const styleWidth = typeof width === 'number' ? `${width}px` : width ?? '100%'
  const styleHeight = typeof height === 'number' ? `${height}px` : height ?? '100%'

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: styleWidth,
        height: styleHeight,
        display: 'block',
        border: '1px solid #e0e0e0',
        borderRadius: '4px'
      }}
    />
  )
}