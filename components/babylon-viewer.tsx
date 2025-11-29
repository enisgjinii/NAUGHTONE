"use client"

import { useEffect, useRef, useState } from 'react'
import { Engine, Scene, ArcRotateCamera, HemisphericLight, Vector3, SceneLoader, Color4, MeshBuilder, StandardMaterial, Color3, TransformNode, BoundingInfo } from '@babylonjs/core'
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
  // allow numeric pixel sizes or CSS strings like '100%'
  width?: number | string
  height?: number | string
  onMeshes?: (meshes: MeshInfo[]) => void
  onCameraReady?: (camera: ArcRotateCamera) => void
  onSceneReady?: (scene: Scene) => void
  showGrid?: boolean
}

export default function BabylonViewer({ modelPath, width, height, onMeshes, onCameraReady, onSceneReady, showGrid }: BabylonViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)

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

      // Disable Babylon's default loading screen
      try {
        SceneLoader.ShowLoadingScreen = false
      } catch (e) {
        // ignore if not available
      }

      // Make scene background transparent
      scene.clearColor = new Color4(0, 0, 0, 0)

      // Disable mesh highlighting and selection effects
      scene.onPointerObservable.add((pointerInfo) => {
        // Prevent default mesh selection highlighting
        if (pointerInfo.type === 1) { // POINTERDOWN
          pointerInfo.event.preventDefault()
        }
      })

      // Disable default Babylon.js highlighting
      scene.highlightLayer = null

      // Camera
      const camera = new ArcRotateCamera(
        'camera',
        Math.PI / 2,  // Front view
        Math.PI / 2.5,
        10,
        Vector3.Zero(),
        scene
      )
      scene.activeCamera = camera
      camera.attachControl(canvas, true)
      
      // Notify parent that camera is ready
      if (onCameraReady) {
        try { onCameraReady(camera) } catch (e) { /* ignore */ }
      }

      // Light
      const light = new HemisphericLight('light', new Vector3(0, 1, 0), scene)
      light.intensity = 0.7

      // Load GLTF/GLB model
      try {
        const modelPathUrl = typeof window !== 'undefined' ? `${window.location.origin}${modelPath}` : modelPath
        setIsLoading(true)
        setError(null)
        
        // Check if file exists before trying to load
        if (typeof window !== 'undefined') {
          const response = await fetch(modelPathUrl, { method: 'HEAD' });
          if (!response.ok) {
            throw new Error(`Model file not found: ${modelPathUrl} (Status: ${response.status})`);
          }
        }
        
        // Add a small delay to ensure DOM is ready
        await new Promise(resolve => setTimeout(resolve, 100))
        
        await SceneLoader.AppendAsync(modelPathUrl, undefined, scene)
        setIsLoading(false)

        // Get all meshes in the scene (exclude cameras and lights)
        let meshes = scene.meshes.filter(m => 
          m.getClassName() !== "ArcRotateCamera" && 
          m.getClassName() !== "HemisphericLight"
        )
        
        // Hide all meshes initially
        meshes.forEach(mesh => {
          mesh.isVisible = false
        })
        
        // Filter to show only Model 1 meshes
        const model1MeshNames = [
          "Solid074", "Solid073", "Solid072", "Solid080", "Solid081", 
          "Solid082", "Solid076", "Solid075", "Solid078", "Solid077", "Solid079"
        ]
        
        const model1MeshNamesSet = new Set(model1MeshNames)
        
        const model1Meshes = meshes.filter(mesh => {
          const isModel1Mesh = model1MeshNamesSet.has(mesh.name)
          if (isModel1Mesh) {
            mesh.isVisible = true
          }
          return isModel1Mesh
        })
        
        meshes = model1Meshes
        
        if (meshes.length > 0) {
          // Wait for a frame to ensure meshes are fully initialized
          requestAnimationFrame(() => {
            try {
              // Compute combined bounding box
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

              // Position camera to look at the center of the model
              camera.setTarget(center)
              
              // Calculate appropriate distance based on model size
              const radius = size.length() * 0.5
              const distance = radius / Math.tan(camera.fov / 2)
              camera.radius = Math.max(distance * 1.5, 5)
              camera.lowerRadiusLimit = Math.max(0.1, radius * 0.1)
              camera.upperRadiusLimit = radius * 10
              
              // Set camera angles for front view
              camera.beta = Math.PI / 2.5
              camera.alpha = Math.PI / 2
              
              // Force immediate render
              scene.render(false, true)
            } catch (error) {
              console.error('Error processing model:', error)
            }
          })
        } else {
          console.log("No meshes matched the filter criteria")
        }
      } catch (error) {
        console.error('Error loading model:', error)
        setIsLoading(false)
        setError(error instanceof Error ? error.message : 'Failed to load 3D model')
      }

      // Notify parent that scene is ready
      if (onSceneReady) {
        try { onSceneReady(scene) } catch (e) { /* ignore */ }
      }

      return scene
    }

    const init = async () => {
      try {
        // Wait for next tick to ensure canvas is properly sized
        await new Promise(resolve => setTimeout(resolve, 0))
        const scene = await createScene()
        
        const renderLoop = () => {
          if (sceneRef.current) {
            sceneRef.current.render()
          }
        }

        engine.runRenderLoop(renderLoop)
      } catch (error) {
        console.error('Error initializing scene:', error)
        setIsLoading(false)
      }
    }

    init()

    const handleResize = () => {
      if (engineRef.current) {
        engineRef.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener('resize', handleResize)
      if (engineRef.current) {
        engineRef.current.dispose()
      }
      if (sceneRef.current) {
        sceneRef.current.dispose()
      }
    }
  }, [modelPath])

  // Create or toggle a simple grid of lines on the XZ plane
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const gridRoot = scene.getTransformNodeByName('__gridRoot') as TransformNode | null

    if (showGrid) {
      if (!gridRoot) {
        const root = new TransformNode('__gridRoot', scene)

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
          // color and interaction
          ;(grid as any).color = new Color3(0.78, 0.78, 0.78)
          grid.isPickable = false
          grid.parent = root
          root.position = new Vector3(0, 0, 0)
        } catch (err) {
          console.warn('Failed to create grid lines', err)
        }
      } else {
        gridRoot.setEnabled(true)
      }
    } else {
      if (gridRoot) {
        gridRoot.setEnabled(false)
      }
    }

    // no explicit cleanup here: scene dispose will clean up created nodes
  }, [showGrid])

  // Determine CSS width/height values
  const styleWidth = typeof width === 'number' ? `${width}px` : width ?? '100%'
  const styleHeight = typeof height === 'number' ? `${height}px` : height ?? '100%'

  return (
    <Box position="relative" width={styleWidth as string} height={styleHeight as string}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          outline: 'none',
          WebkitTapHighlightColor: 'transparent',
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      {isLoading && !error && (
        <Box
          position="absolute"
          top="0"
          left="0"
          right="0"
          bottom="0"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            zIndex: 1000,
          }}
        >
          <Box style={{ width: '48px', height: '48px' }} className="rt-rotate-animation">
            <svg viewBox="0 0 24 24" style={{ width: '100%', height: '100%' }}>
              <circle
                cx="12"
                cy="12"
                r="10"
                fill="none"
                stroke="var(--accent-9)"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="60"
                strokeDashoffset="15"
              />
            </svg>
          </Box>
          <Box 
            as="span" 
            style={{ 
              marginTop: '16px', 
              fontSize: '14px', 
              color: 'var(--gray-12)',
              fontWeight: 500
            }}
          >
            Loading 3D model...
          </Box>
        </Box>
      )}
      {error && (
        <Box
          position="absolute"
          top="0"
          left="0"
          right="0"
          bottom="0"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.9)',
            zIndex: 1000,
            padding: '20px',
            textAlign: 'center'
          }}
        >
          <Box style={{ width: '48px', height: '48px', marginBottom: '16px' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="red" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </Box>
          <Box 
            as="span" 
            style={{ 
              fontSize: '14px', 
              color: 'var(--gray-12)',
              fontWeight: 500,
              marginBottom: '8px'
            }}
          >
            Error Loading Model
          </Box>
          <Box 
            as="span" 
            style={{ 
              fontSize: '12px', 
              color: 'var(--gray-11)',
              maxWidth: '80%'
            }}
          >
            {error}
          </Box>
        </Box>
      )}
    </Box>
  )
}