/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Engine,
  Scene,
  ArcRotateCamera,
  HemisphericLight,
  DirectionalLight,
  PointerEventTypes,
  Vector3,
  SceneLoader,
  Color4,
  MeshBuilder,
  Color3,
  Plane,
  TransformNode,
  CubeTexture,
  PBRMaterial,
  GlowLayer,
  DefaultRenderingPipeline,
  ImageProcessingConfiguration,
  ShadowGenerator,
  Texture,
  StandardMaterial,
} from '@babylonjs/core'
import '@babylonjs/loaders'
import { Box, Button, Flex, IconButton } from '@radix-ui/themes'
import { Plus, Minus, RotateCcw, RotateCw } from 'lucide-react'
import '@radix-ui/themes/styles.css'
// ViewerContextMenu removed - using default camera controls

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
  addSignal?: number
  addModelId?: number | null
  snapStep?: number
  placementMode?: 'right' | 'left' | 'alternate'
  removeSignal?: number
  removeModelId?: number | null
  isThumbnail?: boolean
  fabricTexture?: string | null
}

export default function BabylonViewer({
  modelPath,
  width,
  height,
  onMeshes,
  onCameraReady,
  onSceneReady,
  showGrid,
  activeModel,
  addSignal,
  addModelId,
  snapStep = 100,
  placementMode = 'right',
  removeSignal,
  removeModelId,
  isThumbnail = false,
  fabricTexture,
}: BabylonViewerProps) {
  console.log('🚀 BabylonViewer component rendered with props:', {
    modelPath,
    activeModel,
    addSignal,
    addModelId,
    fabricTexture,
  })

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [debugEnabled, setDebugEnabled] = useState(false)
  const [debugLines, setDebugLines] = useState<string[]>([])
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  // track placed instance counts per group
  const placedCountRef = useRef<Record<number, number>>({})

  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      adaptToDeviceRatio: true, // Better performance on high DPI displays
    })
    engineRef.current = engine

    // Enable hardware scaling for faster initial load on slower devices
    if (!isThumbnail) {
      engine.setHardwareScalingLevel(1 / window.devicePixelRatio)
    }

    const isDebug = typeof window !== 'undefined' && window.location.search.includes('debug=1')
    setDebugEnabled(isDebug)
    const debugLog = (message: string) => {
      console.log(message)
      if (isDebug) {
        setDebugLines(prev => {
          const next = [...prev, message]
          return next.length > 200 ? next.slice(-200) : next
        })
      }
      if (typeof window !== 'undefined') {
        ;(window as any).__babylonDebugLogs = (window as any).__babylonDebugLogs || []
        ;(window as any).__babylonDebugLogs.push(message)
      }
    }

    debugLog('BabylonViewer: engine initialized')

    // Helper functions for manual control
    const zoomIn = () => {
      if (sceneRef.current?.activeCamera) {
        const cam = sceneRef.current.activeCamera as ArcRotateCamera
        cam.radius = Math.max(cam.lowerRadiusLimit || 2, cam.radius - 2)
      }
    }

    const zoomOut = () => {
      if (sceneRef.current?.activeCamera) {
        const cam = sceneRef.current.activeCamera as ArcRotateCamera
        cam.radius = Math.min(cam.upperRadiusLimit || 20, cam.radius + 2)
      }
    }

    const rotateLeft = () => {
      if (sceneRef.current?.activeCamera) {
        const cam = sceneRef.current.activeCamera as ArcRotateCamera
        cam.alpha -= Math.PI / 8
      }
    }

    const rotateRight = () => {
      if (sceneRef.current?.activeCamera) {
        const cam = sceneRef.current.activeCamera as ArcRotateCamera
        cam.alpha += Math.PI / 8
      }
    }

    // Attach to window for use in UI (since UI is outside useEffect)
    // We'll use refs to expose these
    ;(window as any).__babylonControls = { zoomIn, zoomOut, rotateLeft, rotateRight }

    // Advanced camera control interference prevention
    const setupCameraEventListeners = () => {
      if (!canvasRef.current) return

      const canvas = canvasRef.current

      // Prevent text selection and UI interference during camera operations
      const preventInterference = (event: PointerEvent) => {
        // Stop propagation to prevent UI elements from receiving the event
        event.stopPropagation()
        // Prevent default browser behaviors that might interfere
        if (event.type === 'pointerdown' || event.type === 'pointermove') {
          event.preventDefault()
        }
      }

      // Add event listeners to ensure camera gets priority
      const pointerEvents = [
        'pointerdown',
        'pointerup',
        'pointermove',
        'pointerwheel',
        'pointercancel',
      ]
      pointerEvents.forEach(eventType => {
        canvas.addEventListener(eventType, preventInterference as EventListener, { passive: false })
      })

      // Also prevent context menu and text selection
      canvas.addEventListener(
        'contextmenu',
        e => {
          e.preventDefault()
          e.stopPropagation()
        },
        { passive: false }
      )

      canvas.addEventListener(
        'selectstart',
        e => {
          e.preventDefault()
          e.stopPropagation()
        },
        { passive: false }
      )

      // Return cleanup function
      return () => {
        pointerEvents.forEach(eventType => {
          canvas.removeEventListener(eventType, preventInterference as EventListener)
        })
        canvas.removeEventListener('contextmenu', preventInterference as EventListener)
        canvas.removeEventListener('selectstart', preventInterference as EventListener)
      }
    }

    // Setup camera event listeners to prevent UI interference
    const cleanupCameraListeners = setupCameraEventListeners()

    // Advanced camera control interference prevention
    const setupCameraEventListeners = () => {
      if (!canvasRef.current) return

      const canvas = canvasRef.current

      // Prevent text selection and UI interference during camera operations
      const preventInterference = (event: PointerEvent) => {
        // Stop propagation to prevent UI elements from receiving the event
        event.stopPropagation()
        // Prevent default browser behaviors that might interfere
        if (event.type === 'pointerdown' || event.type === 'pointermove') {
          event.preventDefault()
        }
      }

      // Add event listeners to ensure camera gets priority
      const pointerEvents = [
        'pointerdown',
        'pointerup',
        'pointermove',
        'pointerwheel',
        'pointercancel',
      ]
      pointerEvents.forEach(eventType => {
        canvas.addEventListener(eventType, preventInterference as EventListener, { passive: false })
      })

      // Also prevent context menu and text selection
      canvas.addEventListener(
        'contextmenu',
        e => {
          e.preventDefault()
          e.stopPropagation()
        },
        { passive: false }
      )

      canvas.addEventListener(
        'selectstart',
        e => {
          e.preventDefault()
          e.stopPropagation()
        },
        { passive: false }
      )

      // Return cleanup function
      return () => {
        pointerEvents.forEach(eventType => {
          canvas.removeEventListener(eventType, preventInterference as EventListener)
        })
        canvas.removeEventListener('contextmenu', preventInterference as EventListener)
        canvas.removeEventListener('selectstart', preventInterference as EventListener)
      }
    }

    const createScene = async () => {
      const scene = new Scene(engine)
      sceneRef.current = scene

      debugLog('BabylonViewer: createScene start')

      // Disable Babylon's default loading screen if available
      try {
        ;(SceneLoader as any).ShowLoadingScreen = false
      } catch (_e) {
        /* ignore */
      }

      scene.clearColor = new Color4(0, 0, 0, 0)

      // Camera
      const camera = new ArcRotateCamera(
        'camera',
        Math.PI / 2,
        Math.PI / 2.5,
        10,
        Vector3.Zero(),
        scene
      )
      scene.activeCamera = camera
      // Relaxed camera movement
      camera.lowerBetaLimit = 0.1
      camera.upperBetaLimit = Math.PI / 2 - 0.1
      camera.lowerRadiusLimit = 2
      camera.upperRadiusLimit = 20
      camera.checkCollisions = true
      camera.collisionRadius = new Vector3(0.1, 0.1, 0.1)

      // RESTORED: Enhanced camera interaction with middle mouse support
      // Enable preventDefault to capture zoom events
      camera.attachControl(canvas, false)

      // Default inputs are now enabled for full 3D navigation
      // - Left click + drag: Rotate
      // - Middle click + drag: Pan
      // - Right click + drag: Zoom
      // - Scroll wheel: Zoom
      camera.wheelPrecision = 200 // Increased for smoother zoom steps

      if (onCameraReady) {
        try {
          onCameraReady(camera)
        } catch (_e) {
          /* ignore */
        }
      }

      // === ENHANCED PBR LIGHTING SETUP ===

      // 1. Ambient/Fill light (softer)
      const hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene)
      hemiLight.intensity = 0.3
      hemiLight.groundColor = new Color3(0.2, 0.2, 0.25) // Subtle cool bounce from ground

      // 2. Main directional light (key light) with shadows
      const dirLight = new DirectionalLight('dirLight', new Vector3(-1, -2, -1), scene)
      dirLight.position = new Vector3(10, 20, 10)
      dirLight.intensity = 1.2
      dirLight.shadowEnabled = true

      // 3. Shadow generator for realistic shadows (optimized resolution)
      const shadowGenerator = new ShadowGenerator(512, dirLight)
      shadowGenerator.useBlurExponentialShadowMap = true
      shadowGenerator.blurKernel = 16
      shadowGenerator.darkness = 0.4

      // 4. Environment texture for realistic reflections (using Babylon's built-in)
      const envTexture = CubeTexture.CreateFromPrefilteredData(
        'https://assets.babylonjs.com/environments/environmentSpecular.env',
        scene
      )
      scene.environmentTexture = envTexture
      scene.environmentIntensity = 0.8

      // 5. Image processing for tone mapping and better color
      scene.imageProcessingConfiguration.toneMappingEnabled = true
      scene.imageProcessingConfiguration.toneMappingType =
        ImageProcessingConfiguration.TONEMAPPING_ACES
      scene.imageProcessingConfiguration.exposure = 1.1
      scene.imageProcessingConfiguration.contrast = 1.1

      // Defer post-processing and glow effects until after model loads
      let pipelineCreated = false
      const createPostProcessing = () => {
        if (pipelineCreated || isThumbnail) return
        pipelineCreated = true

        try {
          // 6. Default rendering pipeline for post-processing effects
          const pipeline = new DefaultRenderingPipeline('defaultPipeline', true, scene, [camera])
          pipeline.bloomEnabled = true
          pipeline.bloomThreshold = 0.8
          pipeline.bloomWeight = 0.3
          pipeline.bloomKernel = 64
          pipeline.bloomScale = 0.5

          // Anti-aliasing
          pipeline.fxaaEnabled = true
          pipeline.samples = 4

          // Subtle vignette for depth
          pipeline.imageProcessingEnabled = true
          if (pipeline.imageProcessing) {
            pipeline.imageProcessing.vignetteEnabled = true
            pipeline.imageProcessing.vignetteWeight = 1.5
            pipeline.imageProcessing.vignetteCameraFov = 0.5
          }

          // Sharpen for crisp details
          pipeline.sharpenEnabled = true
          if (pipeline.sharpen) {
            pipeline.sharpen.edgeAmount = 0.2
          }

          // 7. Glow layer for subtle material highlights
          const glowLayer = new GlowLayer('glow', scene, {
            mainTextureFixedSize: 512,
            blurKernelSize: 32,
          })
          glowLayer.intensity = 0.3
        } catch (error) {
          console.warn('Failed to create rendering pipeline:', error)
        }
      }

      try {
        const modelPathUrl =
          typeof window !== 'undefined' ? `${window.location.origin}${modelPath}` : modelPath
        setIsLoading(true)
        setError(null)

        if (typeof window !== 'undefined') {
          const response = await fetch(modelPathUrl, { method: 'HEAD' })
          if (!response.ok) {
            throw new Error(`Model file not found: ${modelPathUrl} (Status: ${response.status})`)
          }
        }

        // Configure SceneLoader for faster loading
        SceneLoader.ShowLoadingScreen = false
        SceneLoader.ForceFullSceneLoadingForIncremental = false

        debugLog(`BabylonViewer: loading model ${modelPathUrl}`)
        await SceneLoader.AppendAsync(modelPathUrl, undefined, scene)
        debugLog('BabylonViewer: model loaded')
        setIsLoading(false)

        // Defer heavy post-processing to after model is visible
        setTimeout(() => createPostProcessing(), 50)

        // === MATERIAL-TO-TEXTURE MAPPING ===
        // Maps material names from 3D models to their corresponding texture files
        const materialTextureMap: Record<
          string,
          {
            texture: string
            roughness: number
            metallic: number
            normalScale?: number
            type: 'wood' | 'fabric' | 'plastic' | 'metal'
          }
        > = {
          // Oak wood materials
          'P4- Oak': {
            texture: '/textures/wood-024_oak-european-1_d_03.png',
            roughness: 0.6,
            metallic: 0.0,
            normalScale: 0.3,
            type: 'wood',
          },
          'P4-Oak': {
            texture: '/textures/wood-024_oak-european-1_d_03.png',
            roughness: 0.6,
            metallic: 0.0,
            normalScale: 0.3,
            type: 'wood',
          },
          // Kvadrat fabric materials
          'Kvadrat - Moss 0012': {
            texture: '/textures/Kvadrat-Moss-0012-Diffuse-01.jpg',
            roughness: 0.85,
            metallic: 0.0,
            normalScale: 0.5,
            type: 'fabric',
          },
          'Kvadrat-Moss-0012': {
            texture: '/textures/Kvadrat-Moss-0012-Diffuse-01.jpg',
            roughness: 0.85,
            metallic: 0.0,
            normalScale: 0.5,
            type: 'fabric',
          },
          // Plastic materials (no texture, just PBR properties)
          'Plastic - Black': {
            texture: '',
            roughness: 0.3,
            metallic: 0.0,
            type: 'plastic',
          },
          'Plastic-Black': {
            texture: '',
            roughness: 0.3,
            metallic: 0.0,
            type: 'plastic',
          },
        }

        // Helper function to find matching material config by name (fuzzy match)
        const findMaterialConfig = (materialName: string) => {
          // Try exact match first
          if (materialTextureMap[materialName]) {
            return { key: materialName, config: materialTextureMap[materialName] }
          }

          // Try matching without _pbr suffix
          const nameWithoutPbr = materialName.replace(/_pbr$/, '')
          if (materialTextureMap[nameWithoutPbr]) {
            return { key: nameWithoutPbr, config: materialTextureMap[nameWithoutPbr] }
          }

          // Try partial/fuzzy matching (case-insensitive, handle spaces/dashes)
          const normalizedName = materialName.toLowerCase().replace(/[\s\-_]/g, '')
          for (const [key, config] of Object.entries(materialTextureMap)) {
            const normalizedKey = key.toLowerCase().replace(/[\s\-_]/g, '')
            if (normalizedName.includes(normalizedKey) || normalizedKey.includes(normalizedName)) {
              return { key, config }
            }
          }

          // Try matching key terms
          if (normalizedName.includes('oak') || normalizedName.includes('p4oak')) {
            return { key: 'P4- Oak', config: materialTextureMap['P4- Oak'] }
          }
          if (normalizedName.includes('kvadrat') || normalizedName.includes('moss')) {
            return { key: 'Kvadrat - Moss 0012', config: materialTextureMap['Kvadrat - Moss 0012'] }
          }
          if (normalizedName.includes('plastic') && normalizedName.includes('black')) {
            return { key: 'Plastic - Black', config: materialTextureMap['Plastic - Black'] }
          }

          return null
        }

        // Helper function to apply material-specific textures
        const applyMaterialTexture = (mesh: any, pbrMat: PBRMaterial, materialName: string) => {
          const match = findMaterialConfig(materialName)
          if (!match) {
            console.log(`📦 No texture mapping for material: ${materialName}`)
            return
          }

          const matConfig = match.config
          console.log(
            `🎨 Applying texture config for material: ${materialName} (matched: ${match.key})`,
            matConfig
          )

          // Set PBR properties
          pbrMat.metallic = matConfig.metallic
          pbrMat.roughness = matConfig.roughness

          if (matConfig.texture && matConfig.texture !== '') {
            try {
              // Calculate mesh dimensions for texture scaling
              mesh.computeWorldMatrix(true)
              const boundingBox = mesh.getBoundingInfo().boundingBox
              const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)
              const maxDim = Math.max(size.x, size.y, size.z)

              // Calculate dynamic texture scale based on mesh size and material type
              let textureScale = 1.0
              if (matConfig.type === 'wood') {
                // Wood grain should be larger/less tiled
                if (maxDim > 4) {
                  textureScale = maxDim / 800 // For mm/cm units
                } else {
                  textureScale = maxDim / 0.8 // For meter units
                }
                textureScale = Math.max(textureScale, 0.5)
              } else if (matConfig.type === 'fabric') {
                // Fabric should have visible weave pattern
                if (maxDim > 4) {
                  textureScale = maxDim / 400 // For mm/cm units
                } else {
                  textureScale = maxDim / 0.4 // For meter units
                }
                textureScale = Math.max(textureScale, 1.0)
              }

              console.log(
                `📐 Mesh ${mesh.name}: maxDim=${maxDim.toFixed(2)}, textureScale=${textureScale.toFixed(2)}`
              )

              // Create and configure texture
              const albedoTexture = new Texture(matConfig.texture, scene)
              albedoTexture.uScale = textureScale
              albedoTexture.vScale = textureScale
              albedoTexture.wrapU = Texture.WRAP_ADDRESSMODE
              albedoTexture.wrapV = Texture.WRAP_ADDRESSMODE

              pbrMat.albedoTexture = albedoTexture

              // Use texture as subtle bump map for surface detail
              if (matConfig.normalScale) {
                const bumpTexture = new Texture(matConfig.texture, scene)
                bumpTexture.uScale = textureScale
                bumpTexture.vScale = textureScale
                bumpTexture.wrapU = Texture.WRAP_ADDRESSMODE
                bumpTexture.wrapV = Texture.WRAP_ADDRESSMODE
                pbrMat.bumpTexture = bumpTexture
                pbrMat.bumpTexture.level = matConfig.normalScale
              }

              // Apply material-specific sheen for fabric
              if (matConfig.type === 'fabric') {
                pbrMat.sheen.isEnabled = true
                pbrMat.sheen.intensity = 0.4
                pbrMat.sheen.color = new Color3(1, 1, 1)
              }

              console.log(`✅ Applied texture to mesh ${mesh.name} with material ${materialName}`)
            } catch (e) {
              console.warn(`Failed to apply texture for material ${materialName}:`, e)
            }
          } else if (matConfig.type === 'plastic') {
            // For plastic, set a nice black color
            pbrMat.albedoColor = new Color3(0.05, 0.05, 0.05)
            pbrMat.clearCoat.isEnabled = true
            pbrMat.clearCoat.intensity = 0.3
            console.log(`✅ Applied plastic properties to mesh ${mesh.name}`)
          }
        }

        // === STEP 1: Find all unique materials in the scene ===
        debugLog('BabylonViewer: material scan start')
        console.log('========================================')
        console.log('🔍 === SCANNING ALL MATERIALS IN SCENE ===')
        console.log('========================================')
        const allMaterials = scene.materials
        console.log(`Found ${allMaterials.length} materials in scene`)

        allMaterials.forEach((mat, index) => {
          console.log(`  [${index}] Material: "${mat.name}" (type: ${mat.getClassName()})`)
        })

        // === ALSO LOG ALL MESHES AND THEIR MATERIALS ===
        console.log('========================================')
        console.log('🧊 === ALL MESHES IN SCENE ===')
        console.log('========================================')
        scene.meshes.forEach((mesh, index) => {
          const matName = mesh.material?.name || 'NO MATERIAL'
          const matType = mesh.material?.getClassName() || 'N/A'
          console.log(`  [${index}] Mesh: "${mesh.name}" -> Material: "${matName}" (${matType})`)
        })

        // === STEP 2: Find meshes for each material ===
        const materialMeshMap = new Map<string, any[]>()
        scene.meshes.forEach(mesh => {
          if (mesh.material) {
            const matName = mesh.material.name
            if (!materialMeshMap.has(matName)) {
              materialMeshMap.set(matName, [])
            }
            materialMeshMap.get(matName)!.push(mesh)
          }
        })

        console.log('========================================')
        console.log('📋 === MATERIAL TO MESH MAPPING ===')
        console.log('========================================')
        materialMeshMap.forEach((meshes, matName) => {
          console.log(`  Material "${matName}" is used by ${meshes.length} meshes:`)
          meshes.forEach(m => console.log(`    - ${m.name}`))
        })

        // === STEP 3: Apply textures to materials (affects all meshes using that material) ===
        console.log('========================================')
        console.log('🎨 === APPLYING TEXTURES TO MATERIALS ===')
        console.log('========================================')

        allMaterials.forEach(material => {
          const materialName = material.name
          console.log(`\n🔎 Checking material: "${materialName}"`)

          const match = findMaterialConfig(materialName)

          if (!match) {
            console.log(`  ❌ No texture config found for: "${materialName}"`)
            return
          }

          const matConfig = match.config
          console.log(`  ✅ MATCH FOUND: "${materialName}" -> "${match.key}"`)
          console.log(`  📝 Config: texture="${matConfig.texture}", type="${matConfig.type}"`)

          // Get meshes using this material for size calculation
          const meshesUsingMaterial = materialMeshMap.get(materialName) || []
          console.log(`  🧊 Meshes using this material: ${meshesUsingMaterial.length}`)

          // Calculate average mesh size for texture scaling
          let avgMaxDim = 1.0
          if (meshesUsingMaterial.length > 0) {
            let totalMaxDim = 0
            meshesUsingMaterial.forEach(mesh => {
              mesh.computeWorldMatrix(true)
              const boundingBox = mesh.getBoundingInfo().boundingBox
              const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)
              totalMaxDim += Math.max(size.x, size.y, size.z)
            })
            avgMaxDim = totalMaxDim / meshesUsingMaterial.length
          }

          // Convert material to PBR if needed
          let pbrMat: PBRMaterial
          if (material.getClassName() === 'StandardMaterial') {
            const stdMat = material as any
            pbrMat = new PBRMaterial(`${materialName}`, scene)
            if (stdMat.diffuseColor) pbrMat.albedoColor = stdMat.diffuseColor

            // Update all meshes using this material to use the new PBR material
            meshesUsingMaterial.forEach(mesh => {
              mesh.material = pbrMat
            })
          } else if (material.getClassName() === 'PBRMaterial') {
            pbrMat = material as PBRMaterial
          } else {
            console.log(`⚠️ Unsupported material type: ${material.getClassName()}`)
            return
          }

          // Set PBR properties
          pbrMat.metallic = matConfig.metallic
          pbrMat.roughness = matConfig.roughness
          pbrMat.environmentIntensity = 1.0
          pbrMat.useRadianceOcclusion = true
          pbrMat.useHorizonOcclusion = true

          if (matConfig.texture && matConfig.texture !== '') {
            // Calculate texture scale based on mesh size and material type
            let textureScale = 1.0
            if (matConfig.type === 'wood') {
              if (avgMaxDim > 4) {
                textureScale = avgMaxDim / 800
              } else {
                textureScale = avgMaxDim / 0.8
              }
              textureScale = Math.max(textureScale, 0.5)
            } else if (matConfig.type === 'fabric') {
              if (avgMaxDim > 4) {
                textureScale = avgMaxDim / 400
              } else {
                textureScale = avgMaxDim / 0.4
              }
              textureScale = Math.max(textureScale, 1.0)
            }

            console.log(
              `📐 Material "${materialName}": avgMaxDim=${avgMaxDim.toFixed(2)}, textureScale=${textureScale.toFixed(2)}`
            )

            // Create and configure albedo texture with lazy loading
            const albedoTexture = new Texture(
              matConfig.texture,
              scene,
              false,
              false,
              Texture.TRILINEAR_SAMPLINGMODE
            )
            albedoTexture.uScale = textureScale
            albedoTexture.vScale = textureScale
            albedoTexture.wrapU = Texture.WRAP_ADDRESSMODE
            albedoTexture.wrapV = Texture.WRAP_ADDRESSMODE
            pbrMat.albedoTexture = albedoTexture

            // Use texture as subtle bump map for surface detail (lazy loaded)
            if (matConfig.normalScale) {
              const bumpTexture = new Texture(
                matConfig.texture,
                scene,
                false,
                false,
                Texture.TRILINEAR_SAMPLINGMODE
              )
              bumpTexture.uScale = textureScale
              bumpTexture.vScale = textureScale
              bumpTexture.wrapU = Texture.WRAP_ADDRESSMODE
              bumpTexture.wrapV = Texture.WRAP_ADDRESSMODE
              pbrMat.bumpTexture = bumpTexture
              pbrMat.bumpTexture.level = matConfig.normalScale
            }

            // Apply fabric-specific sheen
            if (matConfig.type === 'fabric') {
              pbrMat.sheen.isEnabled = true
              pbrMat.sheen.intensity = 0.4
              pbrMat.sheen.color = new Color3(1, 1, 1)
            }

            console.log(
              `✅ Applied texture "${matConfig.texture}" to material "${materialName}" (${meshesUsingMaterial.length} meshes)`
            )
          } else if (matConfig.type === 'plastic') {
            pbrMat.albedoColor = new Color3(0.05, 0.05, 0.05)
            pbrMat.clearCoat.isEnabled = true
            pbrMat.clearCoat.intensity = 0.3
            console.log(
              `✅ Applied plastic properties to material "${materialName}" (${meshesUsingMaterial.length} meshes)`
            )
          }
        })

        // === STEP 4: Set up shadows for all meshes ===
        scene.meshes.forEach(mesh => {
          if (mesh.getClassName() !== 'LinesMesh') {
            shadowGenerator.addShadowCaster(mesh)
            mesh.receiveShadows = true
          }
        })

        // === STEP 5: Create shadow-only ground plane for furniture ===
        // Calculate model bounding box for proper shadow plane sizing
        let minX = Infinity,
          maxX = -Infinity
        let minY = Infinity
        let minZ = Infinity,
          maxZ = -Infinity

        scene.meshes.forEach(mesh => {
          if (mesh.name !== '__root__' && mesh.getClassName() !== 'LinesMesh') {
            mesh.computeWorldMatrix(true)
            const boundingInfo = mesh.getBoundingInfo()
            const min = boundingInfo.boundingBox.minimumWorld
            const max = boundingInfo.boundingBox.maximumWorld

            minX = Math.min(minX, min.x)
            maxX = Math.max(maxX, max.x)
            minY = Math.min(minY, min.y)
            minZ = Math.min(minZ, min.z)
            maxZ = Math.max(maxZ, max.z)
          }
        })

        // Create shadow ground plane slightly below the model
        const modelWidth = maxX - minX
        const modelDepth = maxZ - minZ
        const groundSize = Math.max(modelWidth, modelDepth) * 1.5 // 50% larger than model

        if (isFinite(groundSize) && groundSize > 0) {
          const shadowGround = MeshBuilder.CreateGround(
            'shadowGround',
            {
              width: groundSize,
              height: groundSize,
            },
            scene
          )

          // Position at the bottom of the model
          shadowGround.position.y = minY - 0.01 // Slightly below model base
          shadowGround.position.x = (minX + maxX) / 2
          shadowGround.position.z = (minZ + maxZ) / 2

          // Create shadow-receiving material matching the white background
          const shadowMaterial = new StandardMaterial('shadowMaterial', scene)
          shadowMaterial.diffuseColor = new Color3(1, 1, 1)
          shadowMaterial.specularColor = new Color3(0, 0, 0)
          shadowMaterial.backFaceCulling = false

          shadowGround.material = shadowMaterial
          shadowGround.receiveShadows = true
          shadowGround.isPickable = false

          console.log('🌑 Created shadow ground plane for furniture')
        }

        // === APPLY FABRIC TEXTURE IF PROVIDED ===
        if (fabricTexture) {
          console.log('🧵 Applying fabric texture:', fabricTexture)
          scene.meshes.forEach(mesh => {
            if (mesh.material && mesh.material.getClassName() === 'PBRMaterial') {
              const pbrMat = mesh.material as PBRMaterial
              try {
                // 1. Check if mesh has UV coordinates
                const hasUVs = mesh.isVerticesDataPresent && mesh.isVerticesDataPresent('uv')
                console.log(`Mesh ${mesh.name} has UVs: ${hasUVs}`)

                // 2. Generate UVs if missing (simple box projection)
                if (!hasUVs && mesh.geometry) {
                  try {
                    const positions = mesh.getVerticesData('position')
                    if (positions) {
                      const uvs: number[] = []
                      for (let i = 0; i < positions.length; i += 3) {
                        const x = positions[i]
                        const z = positions[i + 2]
                        // Simple box projection using X and Z
                        uvs.push(x, z)
                      }
                      mesh.setVerticesData('uv', uvs)
                      console.log(`Generated UVs for mesh ${mesh.name}`)
                    }
                  } catch (e) {
                    console.log(`Could not generate UVs for mesh ${mesh.name}`)
                  }
                }

                // 3. Calculate mesh dimensions for dynamic scaling
                mesh.computeWorldMatrix(true)
                const boundingBox = mesh.getBoundingInfo().boundingBox
                const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)
                const maxDim = Math.max(size.x, size.y, size.z)

                // 4. Calculate dynamic texture scale based on mesh size
                let finalScale = 2.0 // fallback

                if (maxDim > 4) {
                  // Likely Millimeters, Centimeters, or Inches
                  finalScale = maxDim / 500
                } else {
                  // Likely Meters
                  finalScale = maxDim / 0.5
                }

                // Ensure minimum tiling to avoid giant blurry texture
                finalScale = Math.max(finalScale, 2.0)

                console.log(
                  `Applying fabric to ${mesh.name}: maxDim=${maxDim.toFixed(2)}, scale=${finalScale.toFixed(2)}`
                )

                // 5. Create and configure fabric texture
                const fabricImg = new Texture(fabricTexture, scene)
                fabricImg.uScale = finalScale
                fabricImg.vScale = finalScale
                fabricImg.wrapU = Texture.WRAP_ADDRESSMODE
                fabricImg.wrapV = Texture.WRAP_ADDRESSMODE

                // Apply to albedo (color) channel
                pbrMat.albedoTexture = fabricImg

                // Use as bump map for surface depth
                pbrMat.bumpTexture = fabricImg.clone()
                pbrMat.bumpTexture.level = 0.5 // Subtle depth

                // Fabric-like PBR properties
                pbrMat.metallic = 0.0
                pbrMat.roughness = 0.8 // Matte fabric

                // Enable Sheen for realistic fabric appearance (simulates micro-fibers)
                pbrMat.sheen.isEnabled = true
                pbrMat.sheen.intensity = 0.5 // Softer sheen
                pbrMat.sheen.color = new Color3(1, 1, 1)
              } catch (e) {
                console.warn('Failed to apply fabric texture to mesh:', mesh.name, e)
              }
            }
          })
        }

        // collect meshes (exclude cameras/lights)
        const meshes = scene.meshes.filter(
          m => m.getClassName() !== 'ArcRotateCamera' && m.getClassName() !== 'HemisphericLight'
        )

        if (isThumbnail) {
          // For thumbnails, show all meshes and fit camera
          meshes.forEach(m => {
            m.isVisible = true
            m.checkCollisions = false // No need for collisions in thumbnail
          })

          // Compute bounding box of all meshes
          let min = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE)
          let max = new Vector3(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE)

          meshes.forEach(mesh => {
            const boundingInfo = mesh.getBoundingInfo()
            const boundingBox = boundingInfo.boundingBox
            min = Vector3.Minimize(min, boundingBox.minimumWorld)
            max = Vector3.Maximize(max, boundingBox.maximumWorld)
          })

          const center = Vector3.Center(min, max)
          const size = max.subtract(min)
          const maxDimension = Math.max(size.x, size.y, size.z)

          // Create a TransformNode to center and scale the model
          const root = new TransformNode('thumbnailRoot', scene)
          meshes.forEach(mesh => {
            mesh.parent = root
          })

          // Move model to origin
          root.position = center.scale(-1)

          // Keep original scale, center the model at origin so camera target is consistent
          root.scaling = new Vector3(1, 1, 1)
          camera.setTarget(Vector3.Zero())

          // Fixed camera angle for all thumbnails
          const THUMB_ALPHA = Math.PI / 4 // 45deg around Y
          const THUMB_BETA = Math.PI / 3.0 // ~60deg down from top
          camera.alpha = THUMB_ALPHA
          camera.beta = THUMB_BETA

          // Compute bounding sphere radius from the object's bounding box (no scaling)
          const sphereRadius = 0.5 * Math.sqrt(size.x * size.x + size.y * size.y + size.z * size.z)

          // Determine canvas aspect ratio
          const canvasEl = canvasRef.current
          const aspect =
            canvasEl && canvasEl.clientHeight > 0 ? canvasEl.clientWidth / canvasEl.clientHeight : 1

          // Camera fov is vertical fov (radians). Compute horizontal fov from aspect
          const vFov = camera.fov || Math.PI / 4
          const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.0001, aspect))

          // Choose the limiting half-FOV (vertical or horizontal) then apply a fill fraction
          const halfVFov = vFov / 2
          const halfHFov = hFov / 2
          const fillFraction = 0.82 // fraction of half-FOV used for the object (0-1); tweak to fill more/less
          const allowedTheta = Math.min(halfVFov, halfHFov) * fillFraction

          // Avoid tiny angles causing huge distances
          const safeTheta = Math.max(allowedTheta, 0.0001)
          const requiredDistance = sphereRadius / Math.sin(safeTheta)

          // Small extra padding so it doesn't clip at the edges
          const EDGE_PADDING = 1.02
          camera.radius = Math.max(requiredDistance * EDGE_PADDING, 0.01)

          // Do not attach controls for thumbnails (they remain static)

          return scene
        }

        // hide all meshes initially and enable collisions
        meshes.forEach(m => {
          m.isVisible = false
          m.checkCollisions = true
        })

        // mark model groups by mesh name
        const model1MeshNames = [
          'Solid074',
          'Solid073',
          'Solid072',
          'Solid080',
          'Solid081',
          'Solid082',
          'Solid076',
          'Solid075',
          'Solid078',
          'Solid077',
          'Solid079',
        ]
        const model2MeshNames = [
          'Solid064',
          'Solid061',
          'Solid065',
          'Solid066',
          'Solid062',
          'Solid067',
          'Solid063',
          'Solid068',
          'Solid069',
          'Solid070',
          'Solid071',
        ]
        const model1Set = new Set(model1MeshNames)
        const model2Set = new Set(model2MeshNames)

        meshes.forEach(mesh => {
          if (model1Set.has(mesh.name)) {
            // @ts-ignore
            mesh.metadata = mesh.metadata || {}
            // @ts-ignore
            mesh.metadata.modelGroup = 1
            // mark original source meshes so clones aren't re-cloned
            // @ts-ignore
            mesh.metadata.original = true
            mesh.isVisible = false
          } else if (model2Set.has(mesh.name)) {
            // @ts-ignore
            mesh.metadata = mesh.metadata || {}
            // @ts-ignore
            mesh.metadata.modelGroup = 2
            // mark original source meshes so clones aren't re-cloned
            // @ts-ignore
            mesh.metadata.original = true
            mesh.isVisible = false
          }
        })

        // store initial placed counts (start at 0)
        // (we rely on placedCountRef when adding clones later)

        // Ensure templates stay hidden until cloned
        meshes.forEach(mesh => {
          // @ts-ignore
          if (mesh.metadata?.original) {
            mesh.isVisible = false
          }
        })

        // Notify parent about meshes
        if (onMeshes) {
          try {
            const info = meshes.map(m => ({
              id: m.uniqueId.toString(),
              name: m.name,
              center: {
                x: m.getBoundingInfo().boundingBox.centerWorld.x,
                y: m.getBoundingInfo().boundingBox.centerWorld.y,
                z: m.getBoundingInfo().boundingBox.centerWorld.z,
              },
              size: {
                x: m.getBoundingInfo().boundingBox.extendSize.x * 2,
                y: m.getBoundingInfo().boundingBox.extendSize.y * 2,
                z: m.getBoundingInfo().boundingBox.extendSize.z * 2,
              },
            }))
            onMeshes(info)
          } catch (e) {
            /* ignore */
          }
        }
      } catch (err) {
        console.error('Error loading model:', err)
        setIsLoading(false)
        setError(err instanceof Error ? err.message : 'Failed to load 3D model')
      }

      if (onSceneReady) {
        try {
          onSceneReady(scene)
        } catch (_e) {
          /* ignore */
        }
      }

      return scene
    }

    const init = async () => {
      try {
        await new Promise(res => setTimeout(res, 0))
        const scene = await createScene()
        if (scene && engineRef.current) {
          engineRef.current.runRenderLoop(() => {
            if (sceneRef.current) {
              sceneRef.current.render()
            }
          })
        }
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
      try {
        engine.dispose()
      } catch (_e) {
        /* ignore */
      }
      if (sceneRef.current) {
        try {
          sceneRef.current.dispose()
        } catch (_e) {
          /* ignore */
        }
      }
    }
  }, [modelPath])

  // Handlers using the global ref (simplest way to bridge React/Babylon here without context)
  const handleZoomIn = () => (window as any).__babylonControls?.zoomIn()
  const handleZoomOut = () => (window as any).__babylonControls?.zoomOut()
  const handleRotateLeft = () => (window as any).__babylonControls?.rotateLeft()
  const handleRotateRight = () => (window as any).__babylonControls?.rotateRight()

  // Move / Nudge Logic
  const handleMove = (direction: 'up' | 'down' | 'left' | 'right') => {
    const scene = sceneRef.current
    if (!scene) return

    // Find selected model (simplistic approach: check global selection or find last selected)
    // We can use the selectedInstanceId from window if available, or just the global concept of selection
    const selectedId = (window as any)._selectedInstanceId
    if (!selectedId) {
      console.log('No model selected to move')
      return
    }

    // Find the root node
    const root = scene.getTransformNodeByName(selectedId)
    if (!root) return

    const MOVE_STEP = 50 // mm

    // Move relative to camera view
    const camera = scene.activeCamera as ArcRotateCamera
    if (!camera) return

    // Calculate vectors based on camera beta/alpha
    // But for furniture, we usually just want to move on X/Z plane relative to screen
    // Simple approach:
    // Left/Right: Perpendicular to camera-target direction
    // Up/Down (Forward/Back): Along camera-target direction, projected on ground

    const forward = camera.target.subtract(camera.position)
    forward.y = 0
    forward.normalize()

    const right = Vector3.Cross(Vector3.Up(), forward)
    right.normalize()

    const moveVector = Vector3.Zero()

    if (direction === 'left') moveVector.addInPlace(right.scale(MOVE_STEP)) // Actually right vector points right, so add positive for right, sub for left?
    // Wait, Cross(Up, Forward) -> Right?
    // Up=(0,1,0), Forward=(0,0,1) -> (1,0,0) Correct.

    if (direction === 'left') moveVector.subtractInPlace(right.scale(MOVE_STEP))
    if (direction === 'right') moveVector.addInPlace(right.scale(MOVE_STEP))
    if (direction === 'up') moveVector.addInPlace(forward.scale(MOVE_STEP)) // Forward
    if (direction === 'down') moveVector.subtractInPlace(forward.scale(MOVE_STEP)) // Backward

    root.position.addInPlace(moveVector)
  }

  const handleResetView = () => {
    const scene = sceneRef.current
    if (scene && scene.activeCamera) {
      const camera = scene.activeCamera as ArcRotateCamera
      camera.alpha = Math.PI / 2
      camera.beta = Math.PI / 2.5
      camera.radius = 10
      camera.setTarget(Vector3.Zero())
    }
  }

  // Track last processed addSignal to avoid duplicate processing
  const lastAddSignalRef = useRef<number>(0)
  // Track last processed removeSignal to avoid duplicate processing
  const lastRemoveSignalRef = useRef<number>(0)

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
      // Only count actual model meshes (with modelGroup metadata), not bounding box lines
      const relevant = scene.meshes.filter(
        m =>
          m.isVisible &&
          (m as any).metadata?.modelGroup &&
          m.getClassName() !== 'ArcRotateCamera' &&
          m.getClassName() !== 'HemisphericLight' &&
          !m.name.startsWith('bbox_') &&
          !m.name.startsWith('bboxLines')
      )
      if (!relevant.length) return null
      if (!relevant[0] || !relevant[0].getBoundingInfo()) return null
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
      const originals = scene.meshes.filter(
        m => (m as any).metadata?.modelGroup === groupId && (m as any).metadata?.original
      )
      if (originals.length === 0) return
      if (!originals[0] || !originals[0].getBoundingInfo()) {
        console.error('Original mesh missing bounding info')
        return
      }

      const sceneBounds = computeSceneBounds()
      console.log(
        '📏 Scene bounds before placement:',
        sceneBounds
          ? {
              min: { x: sceneBounds.min.x, y: sceneBounds.min.y, z: sceneBounds.min.z },
              max: { x: sceneBounds.max.x, y: sceneBounds.max.y, z: sceneBounds.max.z },
            }
          : 'empty scene'
      )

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
      const originalMaxX = max.x // Right edge of the original model's bounding box
      const originalMinX = min.x

      console.log('=== ORIGINAL MODEL BOUNDING BOX ===')
      console.log('Model Group:', groupId)
      console.log('Min:', { x: min.x, y: min.y, z: min.z })
      console.log('Max:', { x: max.x, y: max.y, z: max.z })
      console.log('Width:', groupWidth)

      // SIMPLE SEQUENTIAL PLACEMENT WITH SNAPPING:
      // Calculate offset to place new instance snapped next to existing ones
      // First instance: place so left edge is at X=0
      // Subsequent: place so left edge touches scene's right edge exactly (snapped)

      let targetLeftEdgeX = 0
      if (sceneBounds) {
        // Default: snap right edge of new model to right side of scene
        // This means: new model's left edge = scene's max.x (edge-to-edge snap)
        targetLeftEdgeX = sceneBounds.max.x
      }

      // Support placement modes: left, right, alternate
      const placedCount = placedCountRef.current[groupId] || 0
      if (placementMode === 'left') {
        // Snap to left: new model's right edge = scene's min.x
        // So: new model's left edge = scene's min.x - groupWidth
        if (sceneBounds) targetLeftEdgeX = sceneBounds.min.x - groupWidth
      } else if (placementMode === 'alternate') {
        // even -> place right, odd -> place left
        if (placedCount % 2 === 0) {
          if (sceneBounds) targetLeftEdgeX = sceneBounds.max.x
        } else {
          if (sceneBounds) targetLeftEdgeX = sceneBounds.min.x - groupWidth
        }
      }

      // Ensure perfect snap by rounding to avoid floating point drift
      targetLeftEdgeX = Math.round(targetLeftEdgeX * 1000) / 1000

      // The offset we need to apply to each mesh
      const offsetX = targetLeftEdgeX - originalMinX

      // Z-axis alignment: keep models aligned on the same Z plane
      // If there are existing models, align to the first one's Z position
      let offsetZ = 0
      if (sceneBounds) {
        // Align Z center of new model with Z center of existing scene
        const sceneZCenter = (sceneBounds.min.z + sceneBounds.max.z) / 2
        const originalZCenter = (min.z + max.z) / 2
        offsetZ = sceneZCenter - originalZCenter
        offsetZ = Math.round(offsetZ * 1000) / 1000
      }

      console.log(`\n=== SIMPLE SEQUENTIAL PLACEMENT WITH SNAP ===`)
      console.log('Original model left edge (min.x):', originalMinX)
      console.log('Original model right edge (max.x):', originalMaxX)
      console.log('Original model width:', groupWidth)
      console.log('Target left edge X:', targetLeftEdgeX)
      console.log('Offset X to apply:', offsetX)
      console.log('Offset Z to apply:', offsetZ)

      // increment placed count (for naming)
      placedCountRef.current[groupId] = (placedCountRef.current[groupId] || 0) + 1
      const idx = placedCountRef.current[groupId]

      // Create a container for organization (position at origin)
      const newRoot = new TransformNode(`model${groupId}_inst_${idx}`, scene)
      newRoot.position = Vector3.Zero()

      console.log('\n=== NEW INSTANCE CREATED ===')
      console.log('Instance name:', `model${groupId}_inst_${idx}`)

      // Clone each original mesh - apply offset directly to world position
      const clonedMeshes: any[] = []
      originals.forEach(orig => {
        try {
          const clone = orig.clone(`${orig.name}_inst_${idx}`, newRoot)
          if (clone) {
            // Copy metadata but ensure cloned meshes are NOT marked as the original source
            const meta = { ...(orig as any).metadata }
            if (meta.original) delete meta.original
            meta.modelGroup = groupId
            ;(clone as any).metadata = meta

            // Get original's world position and apply offset for snapped placement
            const origWorldPos = orig.getAbsolutePosition()
            clone.position = new Vector3(
              origWorldPos.x + offsetX,
              origWorldPos.y,
              origWorldPos.z + offsetZ
            )
            clone.rotation = orig.rotation.clone()
            clone.scaling = orig.scaling.clone()
            clone.isVisible = true
            clonedMeshes.push(clone)
          }
        } catch (e) {
          console.warn('Failed to clone mesh for addSignal', e)
        }
      })

      // Create bounding box for the cloned instance
      try {
        if (clonedMeshes.length > 0 && clonedMeshes[0] && clonedMeshes[0].getBoundingInfo()) {
          // Force bounding info update
          clonedMeshes.forEach(m => m.computeWorldMatrix(true))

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

          console.log('🟩 New instance bounding box:', {
            min: { x: cmin.x, y: cmin.y, z: cmin.z },
            max: { x: cmax.x, y: cmax.y, z: cmax.z },
            width: cmax.x - cmin.x,
          })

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
            [new Vector3(cmin.x, cmax.y, cmin.z), new Vector3(cmin.x, cmax.y, cmax.z)],
          ]
          const bboxMesh = MeshBuilder.CreateLineSystem(`bbox_inst_${idx}`, { lines }, scene)
          ;(bboxMesh as any).color = groupId === 1 ? Color3.Green() : new Color3(0.1, 0.4, 0.9)
          bboxMesh.isPickable = false
          bboxMesh.parent = newRoot
        }
      } catch (err) {
        console.warn('Failed to create bounding box for cloned instance', err)
      }

      console.log('============================================\n')
    } catch (e) {
      console.warn('Failed to handle addSignal', e)
    }
  }, [addSignal])

  // Controls UI - Removed in favor of Mouse Menu
  const ControlsOverride = null

  // respond to remove-signal: dispose the most recent instance for the specified model id
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    if (typeof removeSignal === 'undefined' || removeSignal === null) return
    if (!removeModelId) return
    if (removeSignal === lastRemoveSignalRef.current) return
    lastRemoveSignalRef.current = removeSignal

    try {
      const groupId = removeModelId
      const roots = scene.transformNodes.filter(t => t.name?.startsWith(`model${groupId}_inst_`))
      if (!roots.length) {
        console.log(`No instances found to remove for model ${groupId}`)
        return
      }
      // pick the highest index
      let maxIdx = -1
      let targetRoot: TransformNode | null = null
      for (const r of roots) {
        const parts = r.name.split('_inst_')
        const idx = parts.length > 1 ? parseInt(parts[1]) : NaN
        if (!isNaN(idx) && idx > maxIdx) {
          maxIdx = idx
          targetRoot = r as TransformNode
        }
      }
      if (targetRoot) {
        try {
          targetRoot.dispose()
        } catch (e) {
          /* ignore */
        }
        if (placedCountRef.current[groupId])
          placedCountRef.current[groupId] = Math.max(0, placedCountRef.current[groupId] - 1)
        console.log(`Removed instance model${groupId}_inst_${maxIdx}`)
      }
    } catch (e) {
      console.warn('Failed to handle removeSignal', e)
    }
  }, [removeSignal])

  // react to activeModel changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    try {
      // Keep template meshes hidden; cloned instances remain visible.
      scene.meshes.forEach(m => {
        // @ts-ignore
        const isOriginal = m.metadata?.original
        if (isOriginal) {
          m.isVisible = false
        }
      })
      // Reframe camera to visible model(s)
      const visibleMeshes = scene.meshes.filter(
        m =>
          m.isVisible &&
          m.getClassName() !== 'ArcRotateCamera' &&
          m.getClassName() !== 'HemisphericLight'
      )
      if (visibleMeshes.length > 0 && visibleMeshes[0] && visibleMeshes[0].getBoundingInfo()) {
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
      if (
        (activeModel === 1 || activeModel === 2) &&
        visibleMeshes.length > 0 &&
        visibleMeshes[0] &&
        visibleMeshes[0].getBoundingInfo()
      ) {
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
            [new Vector3(min.x, max.y, min.z), new Vector3(min.x, max.y, max.z)],
          ]
          const bboxMesh = MeshBuilder.CreateLineSystem('bboxLines', { lines }, scene)
          ;(bboxMesh as any).color = Color3.Green()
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
  }, [activeModel])

  // Drag + snapping support
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    let draggingRoot: TransformNode | null = null
    let dragOffset = new Vector3(0, 0, 0)
    let planeY = 0

    function getInstanceRoots(): TransformNode[] {
      // Return instance roots for both model 1 and model 2
      if (!scene) return []
      return scene.transformNodes.filter(
        t =>
          (t.name.startsWith('model1') || t.name.startsWith('model2')) && t.name.includes('_inst_')
      )
    }

    function getBoundingBoxWorld(root: TransformNode) {
      if (!scene) return null
      const meshes = scene.meshes.filter(
        m => m.parent === root || m.parent?.parent === root || m === root
      )
      if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) {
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

    function snapToNeighbor(
      draggedRoot: TransformNode,
      neighbors: TransformNode[],
      threshold = typeof snapStep === 'number' && snapStep > 0 ? snapStep : 50
    ) {
      const draggedBounds = getBoundingBoxWorld(draggedRoot)
      if (!draggedBounds) return

      // Use bounding box edges directly for more accurate snapping
      const draggedMinX = draggedBounds.min.x
      const draggedMaxX = draggedBounds.max.x
      const draggedMinZ = draggedBounds.min.z
      const draggedMaxZ = draggedBounds.max.z

      for (const n of neighbors) {
        if (n === draggedRoot) {
          continue
        }
        const nb = getBoundingBoxWorld(n)
        if (!nb) {
          continue
        }

        const neighborMinX = nb.min.x
        const neighborMaxX = nb.max.x
        const neighborMinZ = nb.min.z
        const neighborMaxZ = nb.max.z

        // Check X-axis snapping (right edge of dragged to left edge of neighbor)
        const gapRightToLeft = Math.abs(draggedMaxX - neighborMinX)
        if (gapRightToLeft < threshold) {
          // Snap: move dragged so its right edge aligns with neighbor's left edge
          const offsetX = neighborMinX - draggedMaxX
          const currentPos = draggedRoot.getAbsolutePosition()
          setRootPositionWorld(
            draggedRoot,
            new Vector3(currentPos.x + offsetX, currentPos.y, currentPos.z)
          )
          console.log('Snapped right-to-left, offset:', offsetX)
          return
        }

        // Check X-axis snapping (left edge of dragged to right edge of neighbor)
        const gapLeftToRight = Math.abs(draggedMinX - neighborMaxX)
        if (gapLeftToRight < threshold) {
          // Snap: move dragged so its left edge aligns with neighbor's right edge
          const offsetX = neighborMaxX - draggedMinX
          const currentPos = draggedRoot.getAbsolutePosition()
          setRootPositionWorld(
            draggedRoot,
            new Vector3(currentPos.x + offsetX, currentPos.y, currentPos.z)
          )
          console.log('Snapped left-to-right, offset:', offsetX)
          return
        }

        // Check Z-axis snapping (front edge of dragged to back edge of neighbor)
        const gapFrontToBack = Math.abs(draggedMaxZ - neighborMinZ)
        if (gapFrontToBack < threshold) {
          // Snap: move dragged so its front edge aligns with neighbor's back edge
          const offsetZ = neighborMinZ - draggedMaxZ
          const currentPos = draggedRoot.getAbsolutePosition()
          setRootPositionWorld(
            draggedRoot,
            new Vector3(currentPos.x, currentPos.y, currentPos.z + offsetZ)
          )
          console.log('Snapped front-to-back, offset:', offsetZ)
          return
        }

        // Check Z-axis snapping (back edge of dragged to front edge of neighbor)
        const gapBackToFront = Math.abs(draggedMinZ - neighborMaxZ)
        if (gapBackToFront < threshold) {
          // Snap: move dragged so its back edge aligns with neighbor's front edge
          const offsetZ = neighborMaxZ - draggedMinZ
          const currentPos = draggedRoot.getAbsolutePosition()
          setRootPositionWorld(
            draggedRoot,
            new Vector3(currentPos.x, currentPos.y, currentPos.z + offsetZ)
          )
          console.log('Snapped back-to-front, offset:', offsetZ)
          return
        }
      }
    }

    // Pointer handlers
    const pointerCallback = scene.onPointerObservable.add(pi => {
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
            if (
              node.name &&
              (node.name.startsWith('model1') || node.name.startsWith('model2')) &&
              node.name.includes('_inst_')
            ) {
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
          const distance = ray.intersectsPlane(plane)
          if (typeof distance !== 'number') return
          const intersection = ray.origin.add(ray.direction.scale(distance))
          dragOffset = root.getAbsolutePosition().subtract(intersection)
          break
        }
        case PointerEventTypes.POINTERMOVE: {
          if (!draggingRoot || !scene) return
          const pick = scene.createPickingRay(
            scene.pointerX,
            scene.pointerY,
            null,
            scene.activeCamera || null
          )
          const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), new Vector3(0, 1, 0))
          const distance = pick.intersectsPlane(plane)
          if (typeof distance !== 'number') return
          const intersection = pick.origin.add(pick.direction.scale(distance))
          const newWorld = intersection.add(dragOffset)
          // keep height constant
          newWorld.y = draggingRoot.getAbsolutePosition().y
          setRootPositionWorld(draggingRoot, newWorld)

          // Real-time snapping while dragging (with visual feedback)
          const roots = getInstanceRoots()
          snapToNeighbor(draggingRoot, roots)
          break
        }
        case PointerEventTypes.POINTERUP: {
          if (!draggingRoot) return
          // Final snap on release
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
      } catch (_e) {
        /* ignore */
      }
    }
  }, [sceneRef.current, snapStep])

  // Apply fabric texture when it changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene || !fabricTexture) return

    console.log('🧵 Applying fabric texture to all visible meshes:', fabricTexture)

    // Find all meshes (including cloned instances)
    const allMeshes = scene.meshes.filter(
      m =>
        m.getClassName() !== 'ArcRotateCamera' &&
        m.getClassName() !== 'HemisphericLight' &&
        m.getClassName() !== 'LinesMesh'
    )

    allMeshes.forEach(mesh => {
      if (!mesh.material) {
        // Create a new PBR material if mesh has no material
        const pbrMat = new PBRMaterial(`fabric_${mesh.name}`, scene)
        mesh.material = pbrMat
      }

      if (mesh.material && mesh.material.getClassName() === 'PBRMaterial') {
        const pbrMat = mesh.material as PBRMaterial
        try {
          // Create or get fabric texture
          const fabricImg = new Texture(fabricTexture, scene)
          fabricImg.uScale = 2.0 // tile the fabric
          fabricImg.vScale = 2.0

          // Apply to albedo (color) channel
          pbrMat.albedoTexture = fabricImg

          // Fabric-like properties
          pbrMat.metallic = 0.0
          pbrMat.roughness = 0.8 // Fabric is matte

          console.log(`✅ Fabric texture applied to mesh: ${mesh.name}`)
        } catch (e) {
          console.warn(`Failed to apply fabric texture to mesh ${mesh.name}:`, e)
        }
      }
    })
  }, [fabricTexture])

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
          ;(grid as any).color = new Color3(0.78, 0.78, 0.78)
          grid.isPickable = false
          grid.parent = r
          r.position = new Vector3(0, 0, 0)
        } catch (_e) {
          console.warn('Failed to create grid')
        }
      } else {
        root.setEnabled(true)
      }
    } else {
      if (root) root.setEnabled(false)
    }
  }, [showGrid])

  const styleWidth = typeof width === 'number' ? `${width}px` : (width ?? '100%')
  const styleHeight = typeof height === 'number' ? `${height}px` : (height ?? '100%')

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
        onContextMenu={e => e.preventDefault()}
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
            backgroundColor: 'rgba(255,255,255,0.9)',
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
              fontWeight: 500,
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
            backgroundColor: 'rgba(255,255,255,0.9)',
            zIndex: 1000,
            padding: '20px',
            textAlign: 'center',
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
              marginBottom: '8px',
            }}
          >
            Error Loading Model
          </Box>
          <Box as="span" style={{ fontSize: '12px', color: 'var(--gray-11)', maxWidth: '80%' }}>
            {error}
          </Box>
        </Box>
      )}
      {debugEnabled && (
        <Box
          position="absolute"
          bottom="8px"
          left="8px"
          right="8px"
          style={{
            maxHeight: '35%',
            overflow: 'auto',
            backgroundColor: 'rgba(0,0,0,0.75)',
            color: '#fff',
            padding: '10px',
            borderRadius: '8px',
            fontSize: '11px',
            zIndex: 1200,
            whiteSpace: 'pre-wrap',
          }}
        >
          <Box style={{ fontWeight: 600, marginBottom: '6px' }}>Debug Log (append ?debug=1)</Box>
          {debugLines.length === 0 ? 'No logs yet...' : debugLines.join('\n')}
        </Box>
      )}
      {ControlsOverride}
    </Box>
  )
}
