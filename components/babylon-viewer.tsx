"use client"

import { useEffect, useRef } from 'react'
import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, SceneLoader } from '@babylonjs/core'
import '@babylonjs/loaders'

interface BabylonViewerProps {
  modelPath: string
  width?: number
  height?: number
}

export default function BabylonViewer({ modelPath, width = 800, height = 600 }: BabylonViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true)

    const createScene = async () => {
      const scene = new Scene(engine)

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
        
        // Get all meshes in the scene
        const meshes = scene.meshes.filter(m => m !== scene.activeCamera && m !== scene.activeLight)
        if (meshes.length > 0) {
          // Center the model
          const boundingInfo = meshes[0].getBoundingInfo()
          const center = boundingInfo.boundingBox.centerWorld
          camera.setTarget(center)

          // Adjust camera distance based on model size
          const size = boundingInfo.boundingBox.maximumWorld.subtract(boundingInfo.boundingBox.minimumWorld)
          const maxDimension = Math.max(size.x, size.y, size.z)
          camera.radius = maxDimension * 2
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

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: width,
        height: height,
        border: '1px solid #e0e0e0',
        borderRadius: '4px'
      }}
    />
  )
}