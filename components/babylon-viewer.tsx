"use client"

import { useEffect, useRef } from 'react'
import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, SceneLoader, Color4 } from '@babylonjs/core'
import '@babylonjs/loaders'

interface BabylonViewerProps {
  modelPath: string
  // allow numeric pixel sizes or CSS strings like '100%'
  width?: number | string
  height?: number | string
}

export default function BabylonViewer({ modelPath, width, height }: BabylonViewerProps) {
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
        
        // Get all meshes in the scene (exclude cameras and lights)
        const meshes = scene.meshes.filter(m => m && m.getClassName && m.getClassName() === 'Mesh')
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

          // Set camera target to center and choose a radius that fits the model
          camera.setTarget(center)
          // Add a small factor so the model isn't clipped or touching edges
          camera.radius = maxDimension * 1.6

          // Optional: constrain zoom limits relative to model size
          camera.lowerRadiusLimit = Math.max(0.1, maxDimension * 0.2)
          camera.upperRadiusLimit = maxDimension * 10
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