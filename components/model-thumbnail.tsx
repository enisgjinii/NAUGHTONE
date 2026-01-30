'use client'

import { useEffect, useRef, useState } from 'react'
import { Box } from '@radix-ui/themes'

// Global cache for generated thumbnails
const thumbnailCache = new Map<string, string>()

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
  const [error, setError] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!modelPath) {
      setLoading(false)
      setError(true)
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
    let engine: any = null
    let scene: any = null

    const generateThumbnail = async () => {
      try {
        const canvas = canvasRef.current
        if (!canvas || disposed) return

        // Dynamic import to avoid SSR issues
        const BABYLON = await import('@babylonjs/core')
        await import('@babylonjs/loaders/glTF')

        // Create a small engine for thumbnail rendering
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
        light1.intensity = 0.8

        const light2 = new BABYLON.DirectionalLight(
          'light2',
          new BABYLON.Vector3(-1, -1, -1),
          scene
        )
        light2.intensity = 0.5

        // Load the model
        const fullPath = modelPath.startsWith('/') ? modelPath : `/${modelPath}`
        
        const result = await BABYLON.SceneLoader.ImportMeshAsync(
          '',
          fullPath,
          '',
          scene
        )

        if (disposed) {
          cleanup()
          return
        }

        // Calculate bounds and center camera
        const meshes = result.meshes.filter(m => m.name !== '__root__')
        if (meshes.length > 0) {
          let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

          meshes.forEach(mesh => {
            mesh.computeWorldMatrix(true)
            const bb = mesh.getBoundingInfo().boundingBox
            min = BABYLON.Vector3.Minimize(min, bb.minimumWorld)
            max = BABYLON.Vector3.Maximize(max, bb.maximumWorld)
          })

          const center = BABYLON.Vector3.Center(min, max)
          const size = max.subtract(min)
          const maxDim = Math.max(size.x, size.y, size.z)

          camera.target = center
          camera.radius = maxDim * 2
          camera.alpha = Math.PI / 4
          camera.beta = Math.PI / 3
        }

        // Apply simple materials for thumbnail
        meshes.forEach(mesh => {
          if (mesh.material) {
            const mat = mesh.material as any
            if (mat.backFaceCulling !== undefined) {
              mat.backFaceCulling = false
            }
          }
        })

        // Render once
        scene.render()

        // Capture as image
        const dataUrl = canvas.toDataURL('image/png', 0.8)
        
        if (!disposed) {
          thumbnailCache.set(cacheKey, dataUrl)
          setThumbnail(dataUrl)
          setLoading(false)
        }

        // Cleanup
        cleanup()
      } catch (err) {
        console.warn('Thumbnail generation failed for:', modelPath, err)
        if (!disposed) {
          setError(true)
          setLoading(false)
        }
        cleanup()
      }
    }

    const cleanup = () => {
      if (scene) {
        scene.dispose()
        scene = null
      }
      if (engine) {
        engine.dispose()
        engine = null
      }
    }

    // Delay to avoid loading all at once
    const delay = Math.random() * 500
    const timer = setTimeout(generateThumbnail, delay)

    return () => {
      disposed = true
      clearTimeout(timer)
      cleanup()
    }
  }, [modelPath])

  // If we have a cached thumbnail, show it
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

  // Show loading state or error
  if (loading) {
    return (
      <Box
        style={{
          width: '100%',
          aspectRatio: '1',
          backgroundColor: selected ? '#e8f0fe' : '#f8f8f8',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {/* Hidden canvas for rendering */}
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          style={{
            position: 'absolute',
            opacity: 0,
            pointerEvents: 'none',
          }}
        />
        {/* Loading spinner */}
        <div
          style={{
            width: 24,
            height: 24,
            border: '2px solid #e0e0e0',
            borderTopColor: '#3b82f6',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}
        />
        <style jsx>{`
          @keyframes spin {
            to {
              transform: rotate(360deg);
            }
          }
        `}</style>
      </Box>
    )
  }

  // Show fallback icon on error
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
      {fallbackIcon || (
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
      )}
    </Box>
  )
}
