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
  onCameraReady?: (camera: ArcRotateCamera) => void
  onSceneReady?: (scene: Scene) => void
}

export default function BabylonViewer({ modelPath, width, height, onMeshes, onCameraReady, onSceneReady }: BabylonViewerProps) {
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
        await SceneLoader.AppendAsync(modelPathUrl, undefined, scene)
        
        // Get all meshes in the scene (exclude cameras and lights)
        let meshes = scene.meshes.filter(m => 
          m.getClassName() !== "ArcRotateCamera" && 
          m.getClassName() !== "HemisphericLight"
        )
        
        // Hide all meshes initially
        meshes.forEach(mesh => {
          mesh.isVisible = false;
        });
        
        // Filter to show only Model 1 meshes (Solid074, Solid073, Solid072, Solid080, Solid081, Solid082, Solid076, Solid075, Solid078, Solid077, Solid079)
        const model1MeshNames = [
          "Solid074", "Solid073", "Solid072", "Solid080", "Solid081", 
          "Solid082", "Solid076", "Solid075", "Solid078", "Solid077", "Solid079"
        ];
        
        // Create a Set for faster lookup
        const model1MeshNamesSet = new Set(model1MeshNames);
        
        // Filter meshes to only include those in our Model 1 list and make them visible
        const model1Meshes = meshes.filter(mesh => {
          const isModel1Mesh = model1MeshNamesSet.has(mesh.name);
          if (isModel1Mesh) {
            mesh.isVisible = true;
          }
          return isModel1Mesh;
        });
        
        // Use only the Model 1 meshes for the rest of the processing
        meshes = model1Meshes;
        
        if (meshes.length > 0) {
          // Small delay to ensure meshes are fully loaded
          setTimeout(() => {
            try {
              // Compute combined bounding box across all meshes (the ones we want to show)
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
              camera.setTarget(center);
              
              // Calculate appropriate distance based on model size
              const radius = size.length() * 0.5;
              const distance = radius / Math.tan(camera.fov / 2);
              camera.radius = Math.max(distance * 1.5, 5);
              camera.lowerRadiusLimit = Math.max(0.1, radius * 0.1);
              camera.upperRadiusLimit = radius * 10;
              
              // Set camera angles
              camera.beta = Math.PI / 2.5;
              camera.alpha = -Math.PI / 2;
              
              // Force render to apply changes
              scene.render();
            } catch (error) {
              console.error('Error processing model:', error)
            }
          }, 100); // Small delay to ensure meshes are fully loaded
        } else {
          console.log("No meshes matched the filter criteria");
        }
      } catch (error) {
        console.error('Error loading model:', error)
      }

      // Notify parent that scene is ready
      if (onSceneReady) {
        try { onSceneReady(scene) } catch (e) { /* ignore */ }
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