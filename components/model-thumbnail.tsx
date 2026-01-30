'use client'

import { useEffect, useState } from 'react'
import { Box } from '@radix-ui/themes'

// Global cache for generated thumbnails
const thumbnailCache = new Map<string, string>()

// Track active generators to limit parallel loads
let activeGenerators = 0
const MAX_PARALLEL = 3

interface ModelThumbnailProps {
  modelPath: string
  size?: number
  selected?: boolean
  fallbackIcon?: React.ReactNode
}

export default function ModelThumbnail({
  modelPath,
  size = 120,
  selected = false,
  fallbackIcon,
}: ModelThumbnailProps) {
  const [thumbnail, setThumbnail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  useEffect(() => {
    if (!modelPath) {
      setLoading(false)
      setHasError(true)
      return
    }

    // Check cache first
    const cacheKey = modelPath
    if (thumbnailCache.has(cacheKey)) {
      setThumbnail(thumbnailCache.get(cacheKey)!)
      setLoading(false)
      return
    }

    let disposed = false
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let engine: any = null
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let scene: any = null
    let canvas: HTMLCanvasElement | null = null

    const generateThumbnail = async () => {
      // Wait if too many parallel generators
      while (activeGenerators >= MAX_PARALLEL && !disposed) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      
      if (disposed) return
      
      activeGenerators++

      try {
        // Create an offscreen canvas
        canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        canvas.style.display = 'none'
        document.body.appendChild(canvas)

        // Dynamic import to avoid SSR issues
        const BABYLON = await import('@babylonjs/core')
        await import('@babylonjs/loaders/glTF')

        if (disposed) {
          cleanup()
          return
        }

        // Create engine
        engine = new BABYLON.Engine(canvas, true, {
          preserveDrawingBuffer: true,
          stencil: false,
          antialias: true,
        })

        scene = new BABYLON.Scene(engine)
        scene.clearColor = new BABYLON.Color4(0.97, 0.97, 0.97, 1)

        // Camera
        const camera = new BABYLON.ArcRotateCamera(
          'camera',
          Math.PI / 4,
          Math.PI / 3,
          5,
          BABYLON.Vector3.Zero(),
          scene
        )

        // Lighting
        const light1 = new BABYLON.HemisphericLight(
          'light1',
          new BABYLON.Vector3(0, 1, 0),
          scene
        )
        light1.intensity = 1.0

        const light2 = new BABYLON.DirectionalLight(
          'light2',
          new BABYLON.Vector3(-1, -1, -1),
          scene
        )
        light2.intensity = 0.6

        // Build full path
        let fullPath = modelPath
        if (!modelPath.startsWith('/') && !modelPath.startsWith('http')) {
          fullPath = `/${modelPath}`
        }
        
        // For SceneLoader, split into directory and filename
        const lastSlash = fullPath.lastIndexOf('/')
        const rootUrl = fullPath.substring(0, lastSlash + 1)
        const fileName = fullPath.substring(lastSlash + 1)
        
        console.log('[Thumbnail] Loading:', fullPath)
        
        const result = await BABYLON.SceneLoader.ImportMeshAsync(
          '',
          rootUrl,
          fileName,
          scene
        )

        if (disposed) {
          cleanup()
          return
        }

        // Calculate bounds and center camera
        const meshes = result.meshes.filter(m => m.name !== '__root__')
        
        if (meshes.length > 0) {
          // Compute world matrices first
          meshes.forEach(mesh => mesh.computeWorldMatrix(true))
          
          let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

          meshes.forEach(mesh => {
            const bb = mesh.getBoundingInfo().boundingBox
            min = BABYLON.Vector3.Minimize(min, bb.minimumWorld)
            max = BABYLON.Vector3.Maximize(max, bb.maximumWorld)
          })

          const center = BABYLON.Vector3.Center(min, max)
          const modelSize = max.subtract(min)
          const maxDim = Math.max(modelSize.x, modelSize.y, modelSize.z)

          camera.target = center
          camera.radius = maxDim * 2.5
          camera.alpha = Math.PI / 4
          camera.beta = Math.PI / 3.5
          
          // Apply simple materials for better visibility
          meshes.forEach(mesh => {
            const mat = new BABYLON.StandardMaterial(`thumb_mat_${mesh.name}`, scene)
            mat.diffuseColor = new BABYLON.Color3(0.65, 0.65, 0.68)
            mat.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3)
            mat.backFaceCulling = false
            mesh.material = mat
          })
        }

        // Wait for scene to be ready and render
        await new Promise<void>(resolve => {
          scene.executeWhenReady(() => {
            // Render a few frames
            for (let i = 0; i < 3; i++) {
              scene.render()
            }
            resolve()
          })
        })

        // Capture as image
        const dataUrl = canvas.toDataURL('image/png')
        
        console.log('[Thumbnail] Generated:', modelPath)
        
        if (!disposed) {
          thumbnailCache.set(cacheKey, dataUrl)
          setThumbnail(dataUrl)
          setLoading(false)
        }

        cleanup()
      } catch (err) {
        console.warn('[Thumbnail] Failed:', modelPath, err)
        if (!disposed) {
          setHasError(true)
          setLoading(false)
        }
        cleanup()
      }
    }

    const cleanup = () => {
      activeGenerators = Math.max(0, activeGenerators - 1)
      
      if (scene) {
        scene.dispose()
        scene = null
      }
      if (engine) {
        engine.dispose()
        engine = null
      }
      if (canvas && canvas.parentNode) {
        canvas.parentNode.removeChild(canvas)
        canvas = null
      }
    }

    // Start with a small random delay to stagger loading
    const delay = Math.random() * 300
    const timer = setTimeout(generateThumbnail, delay)

    return () => {
      disposed = true
      clearTimeout(timer)
      cleanup()
    }
  }, [modelPath, size])

  // Show thumbnail if available
  if (thumbnail) {
    return (
      <Box
        style={{
          width: '100%',
          aspectRatio: '1',
          backgroundColor: selected ? '#e8f0fe' : '#f8f8f8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <img
          src={thumbnail}
          alt="Model preview"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
          }}
        />
      </Box>
    )
  }

  // Show loading or error state
  return (
    <Box
      style={{
        width: '100%',
        aspectRatio: '1',
        backgroundColor: selected ? '#e8f0fe' : '#f8f8f8',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {loading && !hasError ? (
        <div
          style={{
            width: 24,
            height: 24,
            border: '2px solid #e0e0e0',
            borderTopColor: selected ? '#3b82f6' : '#999',
            borderRadius: '50%',
            animation: 'thumbnail-spin 1s linear infinite',
          }}
        />
      ) : (
        fallbackIcon || (
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke={selected ? '#3b82f6' : '#bbb'}
            strokeWidth="1.5"
          >
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
            <line x1="12" y1="22.08" x2="12" y2="12" />
          </svg>
        )
      )}
    </Box>
  )
}
