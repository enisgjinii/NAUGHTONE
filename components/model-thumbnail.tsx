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
  onThumbnailReady?: (dataUrl: string) => void
}

export default function ModelThumbnail({
  modelPath,
  size = 120,
  selected = false,
  fallbackIcon,
  onThumbnailReady,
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
      if (onThumbnailReady) {
        onThumbnailReady(thumbnailCache.get(cacheKey)!)
      }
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
        // Create a HIGH RESOLUTION offscreen canvas for better quality
        const renderSize = size * 2 // 2x resolution for crisp thumbnails
        canvas = document.createElement('canvas')
        canvas.width = renderSize
        canvas.height = renderSize
        canvas.style.display = 'none'
        document.body.appendChild(canvas)

        // Dynamic import to avoid SSR issues
        const BABYLON = await import('@babylonjs/core')
        await import('@babylonjs/loaders/glTF')

        if (disposed) {
          cleanup()
          return
        }

        // Create engine with high quality settings
        engine = new BABYLON.Engine(canvas, true, {
          preserveDrawingBuffer: true,
          stencil: true,
          antialias: true,
          alpha: true,
        })

        scene = new BABYLON.Scene(engine)
        // Light gradient background
        scene.clearColor = new BABYLON.Color4(0.96, 0.96, 0.97, 1)

        // Camera with better positioning
        const camera = new BABYLON.ArcRotateCamera(
          'camera',
          Math.PI / 5,      // Better horizontal angle
          Math.PI / 3.2,    // Better vertical angle
          5,
          BABYLON.Vector3.Zero(),
          scene
        )
        camera.minZ = 0.01

        // Enhanced 3-point lighting setup for professional look
        // Key light (main light from top-front-right)
        const keyLight = new BABYLON.DirectionalLight(
          'keyLight',
          new BABYLON.Vector3(-0.5, -1, -0.5),
          scene
        )
        keyLight.intensity = 1.2
        keyLight.diffuse = new BABYLON.Color3(1, 0.98, 0.95)

        // Fill light (softer from opposite side)
        const fillLight = new BABYLON.HemisphericLight(
          'fillLight',
          new BABYLON.Vector3(0.5, 0.3, 0.5),
          scene
        )
        fillLight.intensity = 0.6
        fillLight.diffuse = new BABYLON.Color3(0.9, 0.92, 1)
        fillLight.groundColor = new BABYLON.Color3(0.4, 0.4, 0.45)

        // Rim light (back light for edge definition)
        const rimLight = new BABYLON.DirectionalLight(
          'rimLight',
          new BABYLON.Vector3(0.3, -0.2, 1),
          scene
        )
        rimLight.intensity = 0.4
        rimLight.diffuse = new BABYLON.Color3(1, 1, 1)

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
          camera.radius = maxDim * 2.2  // Slightly closer for better detail
          camera.alpha = Math.PI / 5    // Refined angle
          camera.beta = Math.PI / 3.2   // Better top-down view
          
          // Apply enhanced materials with subtle color variation
          meshes.forEach((mesh, index) => {
            const mat = new BABYLON.StandardMaterial(`thumb_mat_${mesh.name}`, scene)
            
            // Subtle color variation based on mesh for visual interest
            const baseGray = 0.62 + (index % 3) * 0.04
            mat.diffuseColor = new BABYLON.Color3(baseGray, baseGray, baseGray + 0.02)
            mat.specularColor = new BABYLON.Color3(0.35, 0.35, 0.38)
            mat.specularPower = 32
            mat.backFaceCulling = false
            
            // Add subtle ambient for depth
            mat.ambientColor = new BABYLON.Color3(0.15, 0.15, 0.16)
            
            mesh.material = mat
          })
        }

        // Wait for scene to be ready and render multiple frames for quality
        await new Promise<void>(resolve => {
          scene.executeWhenReady(() => {
            // Render multiple frames to ensure proper shading and anti-aliasing
            for (let i = 0; i < 5; i++) {
              scene.render()
            }
            resolve()
          })
        })

        // Capture as high-quality image (PNG for best quality)
        const dataUrl = canvas.toDataURL('image/png', 1.0)
        
        if (!disposed) {
          thumbnailCache.set(cacheKey, dataUrl)
          setThumbnail(dataUrl)
          setLoading(false)
          if (onThumbnailReady) {
            onThumbnailReady(dataUrl)
          }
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
