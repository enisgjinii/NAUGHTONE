'use client'
/* eslint-disable @typescript-eslint/no-explicit-any */

import { useState, useRef, useEffect, memo } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArcRotateCamera,
  Scene,
  AbstractMesh,
  Mesh,
  Vector3,
  TransformNode,
  MeshBuilder,
  Color3,
  SceneLoader,
  Engine,
  HemisphericLight,
  DirectionalLight,
  Color4,
  PointerEventTypes,
  Plane,
  Matrix,
  Ray,
  Quaternion,
  StandardMaterial,
  Texture,
  ShadowGenerator,
} from '@babylonjs/core'
import '@babylonjs/loaders'
import ProductCatalog from '@/components/product-catalog'
import QRDialog from '@/components/qr-dialog'
import ToastNotification from '@/components/toast-notification'
import DocsModal from '@/components/docs-modal'
import { AppSkeleton, Skeleton as SkeletonLoader } from '@/components/ui/skeleton'
import { Box, Text, IconButton, Button, Flex, Tabs, Switch } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import {
  FileText,
  Image,
  Box as BoxIcon,
  Ruler,
  Lock,
  Grid3x3,
  MousePointer2,
  Hand,
  Rotate3d,
  ZoomIn,
  Move,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Settings,
  RotateCcw,
  RotateCw,
  Copy,
  Trash2,
  Palette,
  Camera,
  Maximize,
  Info,
  FolderOpen,
  Group,
  Ungroup,
} from 'lucide-react'
// ViewerContextMenu removed - using default camera controls

import { generatePDF, generateHighResImage, exportSTL, downloadBlob } from '@/lib/exportUtils'
import { saveDesign, loadDesign, type PlacedModel as StoredPlacedModel } from '@/lib/designStorage'
import { SceneErrorBoundary } from '@/components/error-boundary'
import modelsSummary from '@/data/models-summary.json'
import productsMetadata from '@/data/products.json'

interface PlacedModel {
  id: string
  modelId: number
  rootNode: TransformNode
  meshes: AbstractMesh[]
  boundingBox: {
    min: Vector3
    max: Vector3
  }
  groupId?: string // ID of the group this model belongs to (if any)
  isAccessory?: boolean // Accessories can be placed on top of other models with free Y movement
}

interface ModelGroup {
  id: string
  modelIds: string[] // Array of PlacedModel IDs in this group
  createdAt: number
}

interface SurfaceHit {
  y: number
  root: TransformNode
  modelId?: number
}

// Store model templates
const modelTemplates: Map<
  number,
  { meshes: AbstractMesh[]; bounds: { min: Vector3; max: Vector3 }; sourcePath: string }
> = new Map()

// Preloaded textures cache
const preloadedTextures = new Set<string>()

// Preload texture function
const preloadTexture = (src: string) => {
  if (preloadedTextures.has(src)) return
  const img = new window.Image()
  img.src = src
  preloadedTextures.add(src)
}

// Toggle verbose console logging for debugging (off in production for performance)
const enableDebugLogging = false

const SINGLE_SELECTION_COLOR = new Color3(0, 0.6, 1)
const MULTI_SELECTION_COLOR = new Color3(0.95, 0.55, 0.1)
const DEFAULT_BBOX_COLOR = new Color3(0.2, 0.8, 0.3)
const SILHOUETTE_SNAP_MODEL_IDS = new Set([101]) // QUL CONSOLE 45DEG
// Reserved for true elbow/corner modules whose rotation should preserve an inner corner pivot.
const CORNER_PIVOT_MODEL_IDS = new Set<number>()
const SNAP_PROFILE_MATERIAL_EXCLUDES = new Map<number, string[]>([
  [101, ['OAK', '13 - DEFAULT']],
])
const SNAP_PROFILE_MESH_INCLUDES = new Map<number, string[]>([])
const SILHOUETTE_HEIGHT_FRACTION = 0.45

// ========================================================================
// ANCHOR-BASED DETERMINISTIC ASSEMBLY SYSTEM
// Models are constrained modular pieces, not generic objects.
// Each piece has typed anchors; transforms are forced from anchor frames.
// The corner piece (console) is the reference root — everything attaches
// relative to it, never incrementally, eliminating angular drift.
// ========================================================================

type AnchorRole = 'seat-side' | 'table-center'

// Runtime anchor stored in model-local space
type RuntimeAnchor = {
  id: string
  role: AnchorRole
  localPosition: Vector3 // model-local
  localDirection: Vector3 // outward normal, model-local
  surfaceInset?: number
}

// Connection graph edge
type AnchorConnection = {
  fromInstanceId: string
  fromAnchorId: string
  toInstanceId: string
  toAnchorId: string
}

// Per-instance anchor data stored alongside the placed model
type InstanceAnchorData = {
  instanceId: string
  modelId: number
  anchors: RuntimeAnchor[]
  isRoot: boolean // corner/console pieces are roots
}

// Per-model anchor extraction rules.
// meshNames: explicit connection-face mesh name(s) when the GLB still has them.
// strategy: procedural perimeter extraction for special corner modules whose
// compressed GLBs no longer expose clean helper meshes.
// role: what kind of connection this anchor provides.
type AnchorComputationStrategy = 'mesh-clusters' | 'corner-perimeter' | 'wedge-perimeter'

const ANCHOR_MESH_CONFIG = new Map<
  number,
  { role: AnchorRole; strategy?: AnchorComputationStrategy; meshNames?: string[] }
>([])

// Which roles can snap to which
const ANCHOR_ROLE_COMPAT: Record<AnchorRole, AnchorRole[]> = {
  'seat-side': ['seat-side'],
  'table-center': ['table-center'],
}

// Root model IDs — corner/console pieces that act as the reference frame.
// Chain recomputation always starts from a root.
const ANCHOR_ROOT_MODEL_IDS = new Set([101, 102, 103, 104, 108])
const TABLE_CENTER_PROVIDER_MODEL_IDS = new Set([108]) // QUL SEAT 90DEG
const TABLE_CENTER_ATTACH_MODEL_IDS = new Set([113, 114]) // QUL TABLE BOOTH / FOCUS
const QUILL_CORNER_MODEL_IDS = new Set([101, 108])
const QUILL_LINEAR_ANCHOR_SIDES = new Map<number, ('left' | 'right')[]>([
  [102, ['right']], // QUL CONSOLE LEFT
  [103, ['left', 'right']], // QUL CONSOLE MIDDLE
  [104, ['left']], // QUL CONSOLE RIGHT
  [109, ['left', 'right']], // QUL SEAT BOOTH
  [110, ['right']], // QUL SEAT END LEFT
  [111, ['left']], // QUL SEAT END RIGHT
  [112, ['left', 'right']], // QUL SEAT MIDDLE
])
const QUILL_SEAM_ANCHOR_OFFSETS = new Map<number, Partial<Record<string, number>>>([
  [101, { left: 0, right: 0 }],
  [102, { right: 0 }],
  [103, { left: 0, right: 0 }],
  [104, { left: 0 }],
  [108, { left: 0, right: 0 }],
  [109, { left: 0, right: 0 }],
  [110, { right: 0 }],
  [111, { left: 0 }],
  [112, { left: 0, right: 0 }],
])
const QUILL_PAIR_SNAP_OFFSETS = new Map<string, number>([
  ['101:108', 0],
  ['108:101', 0],
])
const QUILL_DYNAMIC_CLEARANCE_MODEL_IDS = new Set<number>()

const getProductNameLower = (modelId?: number | null) =>
  typeof modelId === 'number' ? productsMetadataRecord[String(modelId)]?.name?.toLowerCase() || '' : ''

const isModularModel = (modelId?: number | null) =>
  typeof modelId === 'number'

const isReferenceRootModel = (modelId?: number | null) => {
  if (!isModularModel(modelId)) return false
  if (typeof modelId !== 'number') return false
  if (ANCHOR_ROOT_MODEL_IDS.has(modelId)) return true

  const name = getProductNameLower(modelId)
  return (
    name.includes('console') ||
    name.includes('90deg') ||
    name.includes('full left') ||
    name.includes('full right')
  )
}

// Rotate a Vector3 around Y axis by angle (Babylon left-handed convention)
const rotateAroundY = (v: Vector3, angle: number): Vector3 => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return new Vector3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c)
}

type ProductMetadataEntry = {
  name?: string
  dimensions?: string
  line?: 'product1' | 'product2'
  file?: string
  code?: string
  accessory?: boolean
  stackable?: boolean
  freeRotation?: boolean
}

const productsMetadataRecord = productsMetadata as Record<string, ProductMetadataEntry>

const toBase64Url = (value: string): string => {
  return window.btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

const fromBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padding = '='.repeat((4 - (normalized.length % 4 || 4)) % 4)
  const base64 = normalized + padding
  return window.atob(base64)
}

// Lazy Material Card with skeleton loading
const LazyMaterialCard = memo(function LazyMaterialCard({
  texture,
  onClick,
}: {
  texture: string
  onClick: () => void
}) {
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(false)
  const imgSrc = `/textures/${texture}`

  useEffect(() => {
    // Check if already preloaded
    if (preloadedTextures.has(imgSrc)) {
      setLoaded(true)
    }
  }, [imgSrc])

  return (
    <Box
      onClick={onClick}
      style={{
        cursor: 'pointer',
        border: '2px solid var(--gray-6)',
        borderRadius: '8px',
        overflow: 'hidden',
        transition: 'all 0.2s',
        display: 'flex',
        flexDirection: 'column',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = '#4c8bf5'
        e.currentTarget.style.transform = 'scale(1.05)'
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = 'var(--gray-6)'
        e.currentTarget.style.transform = 'scale(1)'
      }}
    >
      <Box style={{ aspectRatio: '1', overflow: 'hidden', position: 'relative' }}>
        {!loaded && !error && (
          <SkeletonLoader
            width="100%"
            height="100%"
            borderRadius="0"
            style={{ position: 'absolute', top: 0, left: 0 }}
          />
        )}
        <img
          src={imgSrc}
          alt={texture}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setError(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: loaded ? 1 : 0,
            transition: 'opacity 0.2s ease',
          }}
        />
      </Box>
      <Text
        size="1"
        align="center"
        style={{
          padding: '4px',
          background: 'var(--gray-2)',
          fontSize: '10px',
        }}
      >
        {texture.replace('_TILE.jpg', '')}
      </Text>
    </Box>
  )
})

export default function Page() {
  const pathname = usePathname()
  const router = useRouter()

  const getProductLineFromPath = (path: string): 'product1' | 'product2' => {
    const normalizedPath = path.toLowerCase()
    return normalizedPath.startsWith('/product2') ||
      normalizedPath.startsWith('/quill') ||
      normalizedPath.startsWith('/debug')
      ? 'product2'
      : 'product1'
  }

  // Drag physics state for mobile panel
  const panelRef = useRef<HTMLDivElement>(null)
  const dragStartY = useRef(0)
  const dragStartPanelY = useRef(0)
  const isPanelDragging = useRef(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const appContainerRef = useRef<HTMLDivElement>(null)
  const viewerContainerRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<Scene | null>(null)
  const engineRef = useRef<Engine | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const sharedDesignLoadedRef = useRef<boolean>(false)
  const textureAnisotropyRef = useRef(8)
  const fabricTextureCacheRef = useRef<Map<string, any>>(new Map())
  const fabricTextureLoadingRef = useRef<Map<string, Promise<any>>>(new Map())
  const fabricMaterialCacheRef = useRef<Map<string, any>>(new Map())

  // Helper to get current transform Y value
  const getPanelTransformY = () => {
    if (!panelRef.current) return 0
    const style = window.getComputedStyle(panelRef.current)
    const matrix = new DOMMatrix(style.transform)
    return matrix.m42
  }

  // Mobile panel drag handlers
  const handlePanelTouchStart = (e: React.TouchEvent) => {
    if (!panelRef.current) return
    isPanelDragging.current = true
    dragStartY.current = e.touches[0].clientY
    dragStartPanelY.current = getPanelTransformY()

    // Disable transition for direct 1:1 movement
    panelRef.current.style.transition = 'none'
  }

  const handlePanelTouchMove = (e: React.TouchEvent) => {
    if (!isPanelDragging.current || !panelRef.current) return

    const currentY = e.touches[0].clientY
    const deltaY = currentY - dragStartY.current

    // Calculate new position (negative because up is negative Y in transform usually,
    // but here we are using translateY from bottom.
    // Actually typically translateY moves element down.
    // Let's look at the CSS: transform: translateY(calc(100% - 90px)) for collapsed.
    // 100% is down. So positive Y moves down.

    const newY = dragStartPanelY.current + deltaY

    // Constrain:
    // Min: 0 (Authorized expanded state)
    // Max: window.innerHeight * 0.7 (Approx collapsed height offset)
    // Actually let's just add resistance if going up past 0

    if (newY < 0) {
      // Resistance when pulling up past expanded
      const resistance = 0.2
      panelRef.current.style.transform = `translateY(${newY * resistance}px)`
    } else {
      panelRef.current.style.transform = `translateY(${newY}px)`
    }
  }

  const handlePanelTouchEnd = (e: React.TouchEvent) => {
    if (!isPanelDragging.current || !panelRef.current) return
    isPanelDragging.current = false

    // Re-enable transition (match CSS)
    panelRef.current.style.transition =
      'transform 0.5s cubic-bezier(0.32, 0.72, 0, 1), box-shadow 0.5s ease'
    panelRef.current.style.transform = '' // Clear inline style to let class take over

    const currentY = e.changedTouches[0].clientY
    const deltaY = currentY - dragStartY.current

    // Determine snap
    if (Math.abs(deltaY) > 50) {
      if (deltaY > 0) {
        // Dragged down -> Collapse
        setPanelExpanded(false)
      } else {
        // Dragged up -> Expand
        setPanelExpanded(true)
      }
    } else {
      // Revert to current state if drag was small
      // No state change needed, just clearing the inline style does it
    }
  }

  const placedModelsRef = useRef<PlacedModel[]>([])
  // Anchor-based connection graph for deterministic modular assembly
  const anchorDataRef = useRef<Map<string, InstanceAnchorData>>(new Map())
  const anchorConnectionsRef = useRef<AnchorConnection[]>([])
  const draggingRef = useRef<{
    root: TransformNode
    offset: Vector3
    planeY: number
    startPosition: Vector3
    originalColor: Map<AbstractMesh, any>
    isAccessory?: boolean // Accessories can move freely in Y
    modelId?: number
    lastSurfaceY?: number
    lastSurfaceModelId?: number
    groupedModels?: {
      // Track positions of other models in the group relative to the dragged model
      instanceId: string
      root: TransformNode
      relativePosition: Vector3
    }[]
  } | null>(null)
  const rotateDragRef = useRef<{
    root: TransformNode
    instanceId: string
    startX: number
    startRotationDeg: number
    allowFreeRotation: boolean
  } | null>(null)
  const snapGuidesRef = useRef<AbstractMesh[]>([])
  const dragTargetRef = useRef<Vector3 | null>(null)
  const isDraggingRef = useRef(false)
  const shadowGeneratorRef = useRef<any>(null)
  const directionalLightRef = useRef<DirectionalLight | null>(null)
  const measurementRef = useRef<{
    root: TransformNode | null
    labels: Record<string, { plane: Mesh; texture: any; lastText?: string }>
  }>({ root: null, labels: {} })
  const measurementRafRef = useRef<number | null>(null)
  const measurementDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const disposeMeasurementHelpers = () => {
    const measurement = measurementRef.current
    if (measurement.root) {
      measurement.root.getChildMeshes().forEach(m => m.dispose())
      measurement.root.dispose()
    }
    measurementRef.current = { root: null, labels: {} }
  }

  const requestMeasurementUpdate = () => {
    if (measurementRafRef.current !== null) return
    measurementRafRef.current = window.requestAnimationFrame(() => {
      measurementRafRef.current = null
      updateTotalDimensions()
    })
  }

  const applyTextureQuality = (texture: any, scene?: Scene | null) => {
    if (!texture) return
    const targetScene = scene || sceneRef.current || texture.getScene?.()
    if (!targetScene) return
    const caps = targetScene.getEngine().getCaps()
    const maxAnisotropy = caps.maxAnisotropy || 1
    texture.anisotropicFilteringLevel = Math.max(
      1,
      Math.min(textureAnisotropyRef.current, maxAnisotropy)
    )
  }

  type ProjectionBounds = {
    minX: number
    maxX: number
    minY: number
    maxY: number
    minZ: number
    maxZ: number
    width: number
    height: number
    depth: number
  }

  const isPlasticMaterialName = (matName: string) =>
    (matName.includes('plastic') && matName.includes('black')) || matName === 'black'

  const isFabricMaterialName = (matName: string) =>
    (matName.includes('kvadrat') && matName.includes('moss')) || matName === 'fabric'

  const isWoodMaterialName = (matName: string) =>
    matName.includes('oak') ||
    matName.includes('p4-') ||
    matName.includes('p4 ') ||
    matName === '13 - default'

  const hasUsableUVs = (mesh: AbstractMesh) => {
    if (!mesh.geometry || !mesh.isVerticesDataPresent?.('uv')) return false
    const uvs = mesh.getVerticesData?.('uv')
    if (!uvs || uvs.length < 4) return false

    let minU = Infinity
    let maxU = -Infinity
    let minV = Infinity
    let maxV = -Infinity

    for (let i = 0; i < uvs.length; i += 2) {
      const u = uvs[i]
      const v = uvs[i + 1]
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue
      if (u < minU) minU = u
      if (u > maxU) maxU = u
      if (v < minV) minV = v
      if (v > maxV) maxV = v
    }

    if (!Number.isFinite(minU) || !Number.isFinite(minV)) return false
    return maxU - minU > 1e-4 && maxV - minV > 1e-4
  }

  const computeProjectionBounds = (meshes: AbstractMesh[]): ProjectionBounds | null => {
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity

    meshes.forEach(mesh => {
      if (!mesh.geometry) return
      mesh.computeWorldMatrix(true)
      const boundingBox = mesh.getBoundingInfo().boundingBox
      minX = Math.min(minX, boundingBox.minimumWorld.x)
      maxX = Math.max(maxX, boundingBox.maximumWorld.x)
      minY = Math.min(minY, boundingBox.minimumWorld.y)
      maxY = Math.max(maxY, boundingBox.maximumWorld.y)
      minZ = Math.min(minZ, boundingBox.minimumWorld.z)
      maxZ = Math.max(maxZ, boundingBox.maximumWorld.z)
    })

    if (!Number.isFinite(minX) || !Number.isFinite(maxX)) return null

    return {
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      width: Math.max(maxX - minX, 1e-5),
      height: Math.max(maxY - minY, 1e-5),
      depth: Math.max(maxZ - minZ, 1e-5),
    }
  }

  const calculateTextureScaleFromBounds = (bounds: ProjectionBounds | null) => {
    if (!bounds) return 2.0

    const maxDim = Math.max(bounds.width, bounds.height, bounds.depth)
    let scale = 2.0

    if (maxDim > 4) {
      scale = maxDim / 500
    } else {
      scale = maxDim / 0.5
    }

    return Math.max(scale, 2.0)
  }

  const ensureWorldBoxProjectedUVs = (
    mesh: AbstractMesh,
    bounds: ProjectionBounds,
    options?: { force?: boolean; projection?: 'auto' | 'xz' | 'xy' | 'zy' }
  ) => {
    if (!mesh.geometry) return false
    if (!options?.force && hasUsableUVs(mesh)) return false

    try {
      const positions = mesh.getVerticesData('position')
      if (!positions || positions.length === 0) return false

      const normals = mesh.getVerticesData('normal')
      mesh.computeWorldMatrix(true)
      const worldMatrix = mesh.getWorldMatrix()
      const uvs: number[] = []

      for (let i = 0; i < positions.length; i += 3) {
        const worldPos = Vector3.TransformCoordinates(
          new Vector3(positions[i], positions[i + 1], positions[i + 2]),
          worldMatrix
        )

        let u = (worldPos.x - bounds.minX) / bounds.width
        let v = (worldPos.z - bounds.minZ) / bounds.depth

        const projectionMode = options?.projection || 'auto'

        if (projectionMode === 'xz') {
          u = (worldPos.x - bounds.minX) / bounds.width
          v = (worldPos.z - bounds.minZ) / bounds.depth
        } else if (projectionMode === 'xy') {
          u = (worldPos.x - bounds.minX) / bounds.width
          v = (worldPos.y - bounds.minY) / bounds.height
        } else if (projectionMode === 'zy') {
          u = (worldPos.z - bounds.minZ) / bounds.depth
          v = (worldPos.y - bounds.minY) / bounds.height
        } else if (normals) {
          const worldNormal = Vector3.TransformNormal(
            new Vector3(normals[i], normals[i + 1], normals[i + 2]),
            worldMatrix
          ).normalize()

          const nx = Math.abs(worldNormal.x)
          const ny = Math.abs(worldNormal.y)
          const nz = Math.abs(worldNormal.z)

          if (ny >= nx && ny >= nz) {
            // Horizontal faces (table tops / seats): project XZ.
            u = (worldPos.x - bounds.minX) / bounds.width
            v = (worldPos.z - bounds.minZ) / bounds.depth
          } else if (nx >= ny && nx >= nz) {
            // Side faces oriented along X: project ZY.
            u = (worldPos.z - bounds.minZ) / bounds.depth
            v = (worldPos.y - bounds.minY) / bounds.height
          } else {
            // Side faces oriented along Z: project XY.
            u = (worldPos.x - bounds.minX) / bounds.width
            v = (worldPos.y - bounds.minY) / bounds.height
          }
        }

        uvs.push(u, v)
      }

      mesh.setVerticesData('uv', uvs, true)
      return true
    } catch {
      return false
    }
  }

  const getOrCreateFabricTexture = async (texturePath: string, scene: Scene, TextureCtor: any) => {
    const cached = fabricTextureCacheRef.current.get(texturePath)
    if (cached && !cached.isDisposed?.()) return cached

    const pending = fabricTextureLoadingRef.current.get(texturePath)
    if (pending) return pending

    const loadPromise = new Promise<any>(resolve => {
      let settled = false
      const finish = (texture: any) => {
        if (settled) return
        settled = true
        fabricTextureCacheRef.current.set(texturePath, texture)
        fabricTextureLoadingRef.current.delete(texturePath)
        resolve(texture)
      }

      const fail = (texture: any) => {
        if (settled) return
        settled = true
        fabricTextureLoadingRef.current.delete(texturePath)
        resolve(texture)
      }

      const texture = new TextureCtor(
        `/textures/${texturePath}`,
        scene,
        false,
        true,
        TextureCtor.TRILINEAR_SAMPLINGMODE,
        () => finish(texture),
        () => fail(texture)
      )
      applyTextureQuality(texture, scene)

      if (texture.isReady()) {
        finish(texture)
      } else {
        texture.onLoadObservable?.addOnce?.(() => finish(texture))
        texture.onErrorObservable?.addOnce?.(() => fail(texture))
      }
    })

    fabricTextureLoadingRef.current.set(texturePath, loadPromise)
    return loadPromise
  }

  const prewarmFabricTexture = (texturePath: string) => {
    const scene = sceneRef.current
    if (!scene) return
    void (async () => {
      try {
        const { Texture } = await import('@babylonjs/core')
        await getOrCreateFabricTexture(texturePath, scene, Texture)
      } catch {
        // Ignore background warmup errors
      }
    })()
  }

  const [activeTab, setActiveTab] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [selectedModelId, setSelectedModelId] = useState<number | null>(null)
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null)
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<string[]>([]) // Multi-selection for grouping
  const selectedInstanceIdRef = useRef<string | null>(null)
  const selectedInstanceIdsRef = useRef<string[]>([])
  const [modelGroups, setModelGroups] = useState<ModelGroup[]>([]) // Track model groups
  const modelGroupsRef = useRef<ModelGroup[]>([]) // Ref for accessing in event handlers
  const [placedCounts, setPlacedCounts] = useState<Record<number, number>>({})
  const [placementMode] = useState<'right' | 'left' | 'alternate'>('right')
  const [showMaterialPicker, setShowMaterialPicker] = useState(false)
  const [modelMaterials, setModelMaterials] = useState<Record<string, string>>({})
  const lastSelectedFabricRef = useRef<string | null>(null) // Remember last chosen fabric for new modules
  const [showDocs, setShowDocs] = useState(false)

  // Keep modelGroupsRef in sync with modelGroups state
  useEffect(() => {
    modelGroupsRef.current = modelGroups
  }, [modelGroups])

  const getGroupModelIds = (groupId: string): string[] => {
    const placedModelIds = new Set(placedModelsRef.current.map(model => model.id))
    const trackedGroup = modelGroupsRef.current.find(group => group.id === groupId)

    if (trackedGroup) {
      const trackedIds = Array.from(new Set(trackedGroup.modelIds)).filter(id =>
        placedModelIds.has(id)
      )
      if (trackedIds.length > 1) return trackedIds
    }

    return placedModelsRef.current.filter(model => model.groupId === groupId).map(model => model.id)
  }

  // Keep model.groupId and modelGroups aligned so grouping actions stay stable.
  const normalizeModelGroups = (groups: ModelGroup[]): ModelGroup[] => {
    const placedModelsById = new Map(placedModelsRef.current.map(model => [model.id, model]))
    const normalizedGroups: ModelGroup[] = []
    const validGroupIds = new Set<string>()
    const assignedModelIds = new Set<string>()

    groups.forEach(group => {
      if (validGroupIds.has(group.id)) return
      const uniqueIds = Array.from(new Set(group.modelIds)).filter(
        id => placedModelsById.has(id) && !assignedModelIds.has(id)
      )

      if (uniqueIds.length > 1) {
        normalizedGroups.push({ ...group, modelIds: uniqueIds })
        validGroupIds.add(group.id)
        uniqueIds.forEach(id => assignedModelIds.add(id))
      }
    })

    const fallbackGroupMap = new Map<string, string[]>()
    placedModelsRef.current.forEach(model => {
      if (!model.groupId || assignedModelIds.has(model.id)) return
      const groupMemberIds = fallbackGroupMap.get(model.groupId) ?? []
      groupMemberIds.push(model.id)
      fallbackGroupMap.set(model.groupId, groupMemberIds)
    })

    fallbackGroupMap.forEach((modelIds, groupId) => {
      const uniqueIds = Array.from(new Set(modelIds)).filter(
        id => placedModelsById.has(id) && !assignedModelIds.has(id)
      )
      if (uniqueIds.length > 1 && !validGroupIds.has(groupId)) {
        normalizedGroups.push({
          id: groupId,
          modelIds: uniqueIds,
          createdAt: Date.now(),
        })
        validGroupIds.add(groupId)
        uniqueIds.forEach(id => assignedModelIds.add(id))
      }
    })

    placedModelsRef.current.forEach(model => {
      if (assignedModelIds.has(model.id)) {
        const ownerGroup = normalizedGroups.find(group => group.modelIds.includes(model.id))
        model.groupId = ownerGroup?.id
      } else if (model.groupId && !validGroupIds.has(model.groupId)) {
        model.groupId = undefined
      }
    })

    return normalizedGroups
  }

  const getGroupedModels = (groupId: string): PlacedModel[] => {
    const groupedIds = getGroupModelIds(groupId)
    return groupedIds
      .map(id => placedModelsRef.current.find(model => model.id === id))
      .filter((model): model is PlacedModel => !!model)
  }
  const [panelExpanded, setPanelExpanded] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [showCameraMenu, setShowCameraMenu] = useState(false)
  const [showControls, setShowControls] = useState(false)
  const [freeRotateMode, setFreeRotateMode] = useState(false)
  const freeRotateModeRef = useRef(false)
  // const [showControls, setShowControls] = useState(false) // Removed controls modal state

  // Undo history stack
  interface UndoAction {
    type: 'add' | 'rotate'
    instanceId: string
    modelId: number
    // For rotate undo:
    previousRotationY?: number
    previousPositionX?: number
    previousPositionZ?: number
  }
  const undoStackRef = useRef<UndoAction[]>([])
  const [undoStackLength, setUndoStackLength] = useState(0) // State to trigger re-renders when undo stack changes
  // Helper to push to undo stack and update state
  const pushUndo = (action: UndoAction) => {
    undoStackRef.current.push(action)
    setUndoStackLength(undoStackRef.current.length)
  }
  // Helper to pop from undo stack and update state
  const popUndo = (): UndoAction | undefined => {
    const action = undoStackRef.current.pop()
    setUndoStackLength(undoStackRef.current.length)
    return action
  }
  // Unique ID counter ref to prevent duplicate instance IDs when adding models in quick succession
  const instanceIdCounterRef = useRef(0)
  // Mutex to prevent race conditions when adding models in quick succession
  const addModelMutexRef = useRef<Promise<void>>(Promise.resolve())

  const [toast, setToast] = useState<{
    open: boolean
    title: string
    description?: string
    type?: 'success' | 'error' | 'info'
  }>({
    open: false,
    title: '',
  })

  const defaultModelMaterialRef = useRef<any>(null)

  // Catalog state
  interface Product {
    id: number
    name: string
    dimensions: string
    file: string
    code?: string
    thumbnail?: string
    line: 'product1' | 'product2'
    accessory?: boolean // Accessories can be freely placed on top of other models
    stackable?: boolean // Can be stacked on other models
    freeRotation?: boolean // Can rotate to arbitrary angles instead of 45-degree increments
  }

  const getThumbnailPath = (file: string): string | undefined => {
    if (!file) return undefined
    const parts = file.split('/')
    if (parts.length < 2) return undefined
    const folder = parts[parts.length - 2]
    const filename = parts[parts.length - 1]
    const stem = filename
      .replace(/\.glb$/i, '')
      .replace(/-/g, '_')
      .toUpperCase()
    return `/thumbnails/${folder}/${stem}.png`
  }

  // Some models have locally updated GLBs whose baked PNG thumbnails are stale.
  // For these, prefer live generated thumbnails so the catalog always shows the
  // full current mesh set instead of an old render.
  const LIVE_MODEL_THUMBNAIL_IDS = new Set([101, 108]) // QUL CONSOLE 45DEG / QUL SEAT 90DEG

  // Hard-coded accessory IDs (matching products.json)
  const ACCESSORY_IDS = new Set([106]) // QUL POWER

  const buildProductsFromSummary = (): Product[] => {
    const entries = Array.isArray(modelsSummary) ? modelsSummary : []
    const p4Files = entries
      .map(entry => (entry as any).output || (entry as any).model)
      .filter((value: string) => value && value.startsWith('P4/') && value.endsWith('.glb'))
      .sort((a: string, b: string) => a.localeCompare(b))

    const p3Files = entries
      .map(entry => (entry as any).output || (entry as any).model)
      .filter((value: string) => value && value.startsWith('P3/') && value.endsWith('.glb'))
      .sort((a: string, b: string) => a.localeCompare(b))

    const product1Files: Product[] = p4Files.map((file: string, index: number) => {
      const id = index + 1
      const filename = file.replace('P4/', '')
      const productMeta = productsMetadataRecord[String(id)]
      const resolvedFile = productMeta?.file || `models-compressed/${file}`
      return {
        id,
        name: productMeta?.name || filename.replace('.glb', '').replace(/-/g, ' '),
        dimensions: productMeta?.dimensions || '',
        code: productMeta?.code,
        line: 'product1' as const,
        file: resolvedFile,
        thumbnail: LIVE_MODEL_THUMBNAIL_IDS.has(id)
          ? undefined
          : getThumbnailPath(resolvedFile),
        accessory: productMeta?.accessory ?? ACCESSORY_IDS.has(id),
        stackable: productMeta?.stackable ?? false,
        freeRotation: productMeta?.freeRotation ?? false,
      }
    })

    const product2Files: Product[] = p3Files.map((file: string, index: number) => {
      const id = 101 + index
      const filename = file.replace('P3/', '')
      const productMeta = productsMetadataRecord[String(id)]
      const resolvedFile = productMeta?.file || `models-compressed/${file}`
      return {
        id,
        name: productMeta?.name || filename.replace('.glb', '').replace(/-/g, ' '),
        dimensions: productMeta?.dimensions || '',
        code: productMeta?.code,
        line: 'product2' as const,
        file: resolvedFile,
        thumbnail: LIVE_MODEL_THUMBNAIL_IDS.has(id)
          ? undefined
          : getThumbnailPath(resolvedFile),
        accessory: productMeta?.accessory ?? ACCESSORY_IDS.has(id),
        stackable: productMeta?.stackable ?? false,
        freeRotation: productMeta?.freeRotation ?? false,
      }
    })

    return [...product1Files, ...product2Files]
  }
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([])
  const catalogProductsRef = useRef<Product[]>([])
  const allProductsRef = useRef<Product[]>([]) // All products from both lines for shared design loading
  const SEAT_CUSHION_HEIGHT = 0.45 // 45cm from ground for accessory placement (seat cushion height)
  // Keep this very small (or 0) so accessories don't visibly "float" above upholstery.
  const ACCESSORY_SURFACE_OFFSET = 0
  // Require a fairly horizontal surface to avoid snapping to sloped backrests.
  const ACCESSORY_UP_NORMAL_THRESHOLD = 0.75

  const getProductById = (id: number) =>
    catalogProductsRef.current.find(p => p.id === id) ||
    allProductsRef.current.find(p => p.id === id)

  const modelSupportsFreeRotation = (modelId?: number | null) => {
    if (modelId == null) return false
    return getProductById(modelId)?.freeRotation ?? false
  }

  const getSeatSurfaceHeight = (modelId: number, minY: number, maxY: number) => {
    const product = getProductById(modelId)
    const name = product?.name?.toUpperCase() ?? ''
    const isSeat = name.includes('SEAT')
    if (!isSeat) return maxY
    const cushionY = minY + SEAT_CUSHION_HEIGHT
    if (cushionY > maxY) {
      return (minY + maxY) / 2
    }
    return cushionY
  }

  const getPlacedRootForMesh = (mesh: AbstractMesh, excludeRoot?: TransformNode) => {
    let node: any = mesh
    while (node) {
      if (excludeRoot && node === excludeRoot) return null
      if (node.metadata?.isPlacedRoot) {
        return node as TransformNode
      }
      node = node.parent
    }
    return null
  }

  const isMeshUnderRoot = (mesh: AbstractMesh, root: TransformNode) => {
    let node: any = mesh
    while (node) {
      if (node === root) return true
      if (node.metadata?.isPlacedRoot) return false
      node = node.parent
    }
    return false
  }

  // Casts a vertical ray down through a specific X/Z and returns the first upward-facing surface Y.
  // This is more reliable than using the initial pick point (which may hit sloped backs/edges).
  const findTopUpFacingSurfaceYAtXZ = (
    scene: Scene,
    placedRoot: TransformNode,
    x: number,
    z: number
  ): number | null => {
    const bounds = placedRoot.getHierarchyBoundingVectors()
    const rayOrigin = new Vector3(x, bounds.max.y + 0.5, z)
    const ray = new Ray(rayOrigin, new Vector3(0, -1, 0))

    const verticalPicks = scene.multiPickWithRay(ray, mesh => {
      if (!mesh.isVisible || mesh.name?.includes('_bbox') || mesh.name === 'ground') return false
      return isMeshUnderRoot(mesh, placedRoot)
    })

    if (!verticalPicks || verticalPicks.length === 0) return null

    for (const vPick of verticalPicks) {
      if (!vPick?.hit || !vPick.pickedPoint) continue
      const vNormal = vPick.getNormal(true)
      if (!vNormal) continue
      const upDot = Vector3.Dot(vNormal.normalize(), Vector3.Up())
      if (upDot >= ACCESSORY_UP_NORMAL_THRESHOLD) {
        return vPick.pickedPoint.y + ACCESSORY_SURFACE_OFFSET
      }
    }

    return null
  }

  const getAccessoryBottomData = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0) {
      return { bottomY: root.position.y, bottomOffset: 0 }
    }

    // Ensure root's world matrix is up-to-date first
    root.computeWorldMatrix(true)

    // Then update all mesh world matrices and refresh their bounding info
    meshes.forEach(m => {
      m.computeWorldMatrix(true)
      // Refresh bounding info to ensure minimumWorld/maximumWorld are accurate
      if ('refreshBoundingInfo' in m) {
        ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
      }
    })

    // Get the actual minimum Y from mesh bounding boxes
    let bottomY = Infinity
    meshes.forEach(m => {
      const bb = m.getBoundingInfo().boundingBox
      const minY = bb.minimumWorld.y
      if (minY < bottomY) {
        bottomY = minY
      }
    })

    if (bottomY === Infinity) {
      return { bottomY: root.position.y, bottomOffset: 0 }
    }

    // bottomOffset is how far below the root's Y position the mesh bottom is
    // If bottomOffset is negative, the mesh bottom is ABOVE the root position
    // If bottomOffset is positive, the mesh bottom is BELOW the root position
    const bottomOffset = bottomY - root.position.y

    if (enableDebugLogging) {
      console.log(
        `getAccessoryBottomData: rootY=${root.position.y.toFixed(3)}, bottomY=${bottomY.toFixed(3)}, bottomOffset=${bottomOffset.toFixed(3)}`
      )
    }

    return { bottomY, bottomOffset }
  }
  const [catalogLoading, setCatalogLoading] = useState(true)
  // Remove product line selection - now handled by URL routing
  const [productLine, setProductLine] = useState<'product1' | 'product2'>(
    getProductLineFromPath(pathname)
  )

  const resetForProductLine = (line: 'product1' | 'product2') => {
    setProductLine(line)
    // Clear placed models and anchor graph when switching product lines
    placedModelsRef.current = []
    anchorDataRef.current.clear()
    anchorConnectionsRef.current = []
    setPlacedCounts({})
    setSelectedModelId(null)
    setSelectedInstanceId(null)
    setSelectedInstanceIds([]) // Clear multi-selection
    setModelGroups([]) // Clear all groups

    // Clear scene
    const scene = sceneRef.current
    if (scene) {
      scene.meshes.forEach(mesh => {
        if ((mesh as any).metadata?.isPlaced) {
          mesh.dispose()
        }
      })
      // Clear dimension displays
      const existingTotal = scene.getTransformNodeByName('__totalDimensions')
      if (existingTotal) {
        existingTotal.getChildMeshes().forEach(m => m.dispose())
        existingTotal.dispose()
      }
    }
  }

  useEffect(() => {
    if (pathname === '/') {
      // Preserve query parameters when redirecting
      const queryString = window.location.search
      router.replace(`/quiver${queryString}`)
      return
    }

    // Don't reset if loading a shared design - let the loadSharedDesign handle it
    const params = new URLSearchParams(window.location.search)
    const designParam = params.get('design')
    if (designParam && !sharedDesignLoadedRef.current) {
      // Just set the product line without clearing, the design loader will handle it
      setProductLine(getProductLineFromPath(pathname))
      return
    }

    resetForProductLine(getProductLineFromPath(pathname))
  }, [pathname, router])

  // Fetch products and calculate dimensions
  useEffect(() => {
    if (!productLine) return

    const fetchAndEnrichProducts = async () => {
      try {
        setCatalogLoading(true)

        // Fetch Settings first
        const settingsRes = await fetch('/api/settings')
        if (settingsRes.ok) {
          const { settings } = await settingsRes.json()
          setSettings(prev => ({
            ...prev,
            showMeasurements: settings.showMeasurements ?? prev.showMeasurements,
            showShadows: settings.showShadows ?? prev.showShadows,
            environmentIntensity: settings.environmentIntensity ?? prev.environmentIntensity,
            snapTolerance: settings.snapTolerance ?? prev.snapTolerance,
            gridSize: settings.gridSize ?? prev.gridSize,
          }))
        }

        let allProducts: Product[] = []
        try {
          const response = await fetch('/api/models')
          if (!response.ok) throw new Error('Failed to fetch models')
          allProducts = await response.json()
        } catch (apiError) {
          console.warn('Falling back to bundled models summary:', apiError)
          allProducts = buildProductsFromSummary()
        }

        // Filter by product line
        let products = allProducts.filter(p => p.line === productLine)

        // If API returns empty, fallback to bundled summary
        if (products.length === 0) {
          const fallback = buildProductsFromSummary()
          products = fallback.filter(p => p.line === productLine)
        }

        if (pathname.includes('/debug')) {
          products = products.filter(p => p.id === 101 || p.id === 108)
        }

        // Store all products for shared design loading (before filtering)
        if (allProductsRef.current.length === 0) {
          allProductsRef.current = allProducts.length > 0 ? allProducts : buildProductsFromSummary()
        }

        setCatalogProducts(products)
        catalogProductsRef.current = products
        setCatalogLoading(false)
      } catch (error) {
        console.error('Error in catalog init:', error)
      } finally {
        setCatalogLoading(false)
      }
    }

    if (sceneRef.current) {
      fetchAndEnrichProducts()
    } else {
      const interval = setInterval(() => {
        if (sceneRef.current) {
          clearInterval(interval)
          fetchAndEnrichProducts()
        }
      }, 500)
      return () => clearInterval(interval)
    }
  }, [productLine])

  // Available fabric textures
  const fabricTextures = [
    'IF000_TILE.jpg',
    'IF011_TILE.jpg',
    'IF019_TILE.jpg',
    'IF020_TILE.jpg',
    'IF027_TILE.jpg',
    'IF033_TILE.jpg',
    'IF058_TILE.jpg',
    'IF059_TILE.jpg',
    'IF084_TILE.jpg',
    'IF101_TILE.jpg',
    'IF111_TILE.jpg',
    'IF112_TILE.jpg',
    'IF116_TILE.jpg',
    'IF141_TILE.jpg',
    'IF142_TILE.jpg',
    'IF147_TILE.jpg',
    'IF149_TILE.jpg',
    'IF231_TILE.jpg',
    'IF241_TILE.jpg',
    'IF250_TILE.jpg',
    'IF252_TILE.jpg',
    'IF272_TILE.jpg',
    'IF276_TILE.jpg',
  ]

  // Settings state
  const [settings, setSettings] = useState({
    snapItems: true,
    cameraAutoFraming: true,
    showMeasurements: true,
    showGrid: true,
    useImperialUnits: false,
    lockForEdit: false,
    showShadows: true,
    shadowIntensity: 0.6,
    dimEnvironment: false,
    environmentIntensity: 0.8,
    snapTolerance: 20.0, // Large tolerance for easier snapping (in cm)
    gridSize: 1.0, // meters
  })

  // Keep settingsRef in sync with settings state
  const settingsRef = useRef(settings)
  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  // Keep freeRotateModeRef in sync with freeRotateMode state
  useEffect(() => {
    freeRotateModeRef.current = freeRotateMode
  }, [freeRotateMode])

  useEffect(() => {
    const selectedModel = selectedInstanceId
      ? placedModelsRef.current.find(model => model.id === selectedInstanceId)
      : null
    const canKeepFreeRotate =
      !!selectedModel &&
      selectedInstanceIds.length <= 1 &&
      modelSupportsFreeRotation(selectedModel.modelId)

    if (!canKeepFreeRotate && freeRotateModeRef.current) {
      setFreeRotateMode(false)
      freeRotateModeRef.current = false
    }
  }, [selectedInstanceId, selectedInstanceIds])

  useEffect(() => {
    selectedInstanceIdRef.current = selectedInstanceId
  }, [selectedInstanceId])

  useEffect(() => {
    selectedInstanceIdsRef.current = selectedInstanceIds
  }, [selectedInstanceIds])

  // ============================================================
  // MOBILE HAPTIC FEEDBACK AND TOUCH UTILITIES
  // ============================================================

  // Haptic feedback utility for mobile devices
  const triggerHapticFeedback = (
    type: 'light' | 'medium' | 'heavy' | 'collision' | 'snap' | 'select'
  ) => {
    // Check if vibration API is supported
    if (!navigator.vibrate) return

    switch (type) {
      case 'light':
        navigator.vibrate(10)
        break
      case 'medium':
        navigator.vibrate(25)
        break
      case 'heavy':
        navigator.vibrate(50)
        break
      case 'collision':
        // Double pulse for collision warning
        navigator.vibrate([30, 50, 30])
        break
      case 'snap':
        // Quick snap feedback
        navigator.vibrate(15)
        break
      case 'select':
        // Selection confirmation
        navigator.vibrate([20, 30, 20])
        break
    }
  }

  // Keep window._selectedInstanceId in sync for Babylon observer
  // And toggle camera zoom behavior
  useEffect(() => {
    ;(window as any)._selectedInstanceId = selectedInstanceId

    // Toggle camera zoom
    const camera = cameraRef.current
    if (camera) {
      if (selectedInstanceId) {
        // Disable wheel zoom by setting precision extremely high
        camera.wheelPrecision = 1000000
      } else {
        camera.wheelPrecision = 300 // Increased for smoother zoom
      }
    }
  }, [selectedInstanceId])

  // Initialize Babylon scene
  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      doNotHandleContextLost: false, // Enable context loss recovery to prevent white screen
    })
    engineRef.current = engine

    // Performance optimizations
    engine.enableOfflineSupport = false

    const getRenderingQualityProfile = () => {
      const coarsePointer = window.matchMedia('(pointer: coarse)').matches
      const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
      const isMobileDevice = coarsePointer || mobileUa
      const deviceMemory = Number((navigator as any).deviceMemory || 4)
      const isLowEndMobile = isMobileDevice && deviceMemory <= 3
      const devicePixelRatio = Math.max(1, window.devicePixelRatio || 1)
      const maxDpr = isMobileDevice ? (isLowEndMobile ? 1.5 : 2.0) : 1.0

      return {
        isMobileDevice,
        shadowMapSize: isMobileDevice && !isLowEndMobile ? 4096 : 2048,
        anisotropy: isMobileDevice ? (isLowEndMobile ? 4 : 8) : 4,
        hardwareScalingLevel: 1 / Math.min(devicePixelRatio, maxDpr),
      }
    }

    const applyRenderingQualityProfile = () => {
      const profile = getRenderingQualityProfile()
      textureAnisotropyRef.current = profile.anisotropy
      engine.setHardwareScalingLevel(profile.hardwareScalingLevel)
      return profile
    }

    const initialQualityProfile = applyRenderingQualityProfile()

    // Handle WebGL context loss & restore to prevent white screen
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl')
    if (gl) {
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault()
        console.warn('WebGL context lost - will attempt recovery')
      })
      canvas.addEventListener('webglcontextrestored', () => {
        console.log('WebGL context restored - resuming render')
        // Babylon handles the restore internally when doNotHandleContextLost is false
      })
    }

    const scene = new Scene(engine)
    sceneRef.current = scene

    // High Performance Settings
    scene.blockMaterialDirtyMechanism = true
    scene.autoClear = true
    scene.autoClearDepthAndStencil = true
    scene.skipPointerMovePicking = true // Only pick on click, not move
    scene.constantlyUpdateMeshUnderPointer = false
    scene.postProcessesEnabled = true // Enable only if using post-effects
    scene.texturesEnabled = true
    scene.particlesEnabled = false // No particles needed for configurator
    scene.spritesEnabled = false
    scene.lensFlaresEnabled = false
    scene.skeletonsEnabled = false
    scene.collisionsEnabled = false // Using manual OBB collisions
    scene.audioEnabled = false

    // Clean light-grey background matching the ground for a seamless studio look
    scene.clearColor = new Color4(0.92, 0.92, 0.93, 1)

    // Scene optimizations for faster loading
    scene.skipPointerMovePicking = true
    scene.autoClear = true // Must be true to properly clear every frame
    scene.autoClearDepthAndStencil = true
    scene.blockMaterialDirtyMechanism = true

    // Subtle linear fog to softly blend the ground edges into the background
    scene.fogMode = Scene.FOGMODE_LINEAR
    scene.fogColor = new Color3(0.92, 0.92, 0.93)
    scene.fogStart = 30 // Fog begins 30 units from camera
    scene.fogEnd = 80 // Fully fogged at 80 units

    // Camera
    const camera = new ArcRotateCamera(
      'camera',
      Math.PI / 4,
      Math.PI / 3,
      25,
      Vector3.Zero(),
      scene
    )
    // RESTORED: Enhanced camera controls with middle mouse button support
    // Using false (or no arg) for noPreventDefault allows Babylon to capture events (preventing browser scroll)
    camera.attachControl(canvas, false)

    // Enable all standard inputs including middle mouse panning
    if (!camera.inputs.attached.mousewheel) {
      camera.inputs.addMouseWheel()
    }

    // Middle mouse button panning is already included in default inputs
    // The camera now supports:
    // - Left click + drag: Rotate
    // - Middle click + drag: Pan
    // - Right click + drag: Zoom (alternative to wheel)
    // - Scroll wheel: Zoom

    camera.wheelPrecision = 300 // More zoom steps for finer control
    camera.wheelDeltaPercentage = 0.01

    // Debug logging removed

    camera.lowerBetaLimit = 0.1
    camera.upperBetaLimit = Math.PI / 2 - 0.1
    camera.lowerRadiusLimit = 3
    camera.upperRadiusLimit = 28
    camera.checkCollisions = true
    camera.collisionRadius = new Vector3(0.1, 0.1, 0.1)
    cameraRef.current = camera

    // Lights - tuned for visible ground shadows
    const hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), scene)
    hemiLight.intensity = 0.8
    hemiLight.groundColor = new Color3(0.6, 0.6, 0.6)

    // DirectionalLight for shadows - from high above for short downward shadows
    const dirLight = new DirectionalLight('dirLight', new Vector3(0, -1, 0.05).normalize(), scene)
    dirLight.position = new Vector3(0, 50, -2)
    dirLight.intensity = 0.5
    dirLight.shadowEnabled = true
    directionalLightRef.current = dirLight

    // Shadow generator - soft blurred shadow like reference
    const shadowGenerator = new ShadowGenerator(initialQualityProfile.shadowMapSize, dirLight)
    shadowGenerator.useBlurExponentialShadowMap = true
    shadowGenerator.useKernelBlur = true
    shadowGenerator.blurKernel = 32
    shadowGenerator.blurScale = 2
    shadowGenerator.setDarkness(0)
    shadowGenerator.autoUpdateExtends = false // Performance: Light is fixed
    shadowGeneratorRef.current = shadowGenerator

    // Visible ground plane that receives shadows - grey like reference
    const ground = MeshBuilder.CreateGround('ground', { width: 100, height: 100 }, scene)
    ground.position.y = 0
    ground.isVisible = true
    ground.isPickable = true
    ground.receiveShadows = true

    // Grey ground material matching background
    const { StandardMaterial } = require('@babylonjs/core')
    const groundMat = new StandardMaterial('groundMat', scene)
    groundMat.diffuseColor = new Color3(0.92, 0.92, 0.93)
    groundMat.specularColor = new Color3(0, 0, 0)
    groundMat.emissiveColor = new Color3(0.08, 0.08, 0.08) // Slight self-illumination so ground never goes pitch dark
    groundMat.backFaceCulling = false
    ground.material = groundMat

    // Pointer events
    scene.onPointerObservable.add(pointerInfo => {
      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERDOWN:
          handlePointerDown(pointerInfo, scene, camera, canvas)
          break
        case PointerEventTypes.POINTERMOVE:
          handlePointerMove(scene, camera, pointerInfo.event)
          break
        case PointerEventTypes.POINTERUP:
          handlePointerUp(scene, camera, canvas)
          break
      }
    })

    engine.runRenderLoop(() => scene.render())

    // Unblock material dirty mechanism after scene is ready
    scene.blockMaterialDirtyMechanism = false
    setSceneReady(true)

    const handleResize = () => {
      applyRenderingQualityProfile()
      engine.resize()
    }
    window.addEventListener('resize', handleResize)

    // Mobile touch rotation support
    let initialTouchAngle: number | null = null
    let initialModelRotation: number | null = null

    const getTouchAngle = (touches: TouchList): number => {
      if (touches.length < 2) return 0
      const dx = touches[1].clientX - touches[0].clientX
      const dy = touches[1].clientY - touches[0].clientY
      return Math.atan2(dy, dx) * (180 / Math.PI)
    }

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const selectedId = (window as any)._selectedInstanceId
        if (selectedId) {
          initialTouchAngle = getTouchAngle(e.touches)
          const model = placedModelsRef.current.find(m => m.id === selectedId)
          if (model) {
            initialModelRotation = model.rootNode.rotation.y * (180 / Math.PI)
          }
        }
      }
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && initialTouchAngle !== null && initialModelRotation !== null) {
        const selectedId = (window as any)._selectedInstanceId
        if (selectedId) {
          const currentAngle = getTouchAngle(e.touches)
          const angleDelta = currentAngle - initialTouchAngle
          rotateModel(selectedId, angleDelta * 0.5) // Sensitivity factor
          initialTouchAngle = currentAngle // Update for continuous rotation
          e.preventDefault() // Prevent default pinch-zoom
        }
      }
    }

    const handleTouchEnd = () => {
      const selectedId = (window as any)._selectedInstanceId
      if (selectedId) {
        const model = placedModelsRef.current.find(m => m.id === selectedId)
        if (model) {
          const currentDeg = (model.rootNode.rotation.y * 180) / Math.PI
          const snapped = snapRotationDegrees(currentDeg, 90)
          const delta = snapped - currentDeg
          if (Math.abs(delta) > 0.01) {
            rotateModel(selectedId, delta)
          }
          const scene = sceneRef.current
          if (scene) {
            applyFinalSnap(model.rootNode, scene)
          }
        }
      }

      initialTouchAngle = null
      initialModelRotation = null
    }

    canvas.addEventListener('touchstart', handleTouchStart, { passive: false })
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false })
    canvas.addEventListener('touchend', handleTouchEnd)

    return () => {
      window.removeEventListener('resize', handleResize)
      canvas.removeEventListener('touchstart', handleTouchStart)
      canvas.removeEventListener('touchmove', handleTouchMove)
      canvas.removeEventListener('touchend', handleTouchEnd)
      fabricMaterialCacheRef.current.forEach(material => material?.dispose?.())
      fabricMaterialCacheRef.current.clear()
      fabricTextureCacheRef.current.forEach(texture => texture?.dispose?.())
      fabricTextureCacheRef.current.clear()
      fabricTextureLoadingRef.current.clear()
      engine.dispose()
      scene.dispose()
      modelTemplates.clear()
    }
  }, [])

  // Keyboard shortcuts for settings
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      const key = e.key.toLowerCase()

      switch (key) {
        case 's':
          setSettings(prev => ({ ...prev, snapItems: !prev.snapItems }))
          break
        case 'c':
          setSettings(prev => ({ ...prev, cameraAutoFraming: !prev.cameraAutoFraming }))
          break
        case 'm':
          setSettings(prev => ({ ...prev, showMeasurements: !prev.showMeasurements }))
          break
        case 'g':
          setSettings(prev => ({ ...prev, showGrid: !prev.showGrid }))
          break
        case 'u':
          setSettings(prev => ({ ...prev, useImperialUnits: !prev.useImperialUnits }))
          break
        case 'x':
          setSettings(prev => ({ ...prev, lockForEdit: !prev.lockForEdit }))
          break
        case 'r':
          // Toggle free rotate mode when a model is selected
          if (
            selectedInstanceId &&
            selectedInstanceIds.length <= 1 &&
            modelSupportsFreeRotation(
              placedModelsRef.current.find(model => model.id === selectedInstanceId)?.modelId
            )
          ) {
            const newMode = !freeRotateModeRef.current
            setFreeRotateMode(newMode)
            freeRotateModeRef.current = newMode
          }
          break
        case 'escape':
          // Exit free rotate mode
          setFreeRotateMode(false)
          freeRotateModeRef.current = false
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [selectedInstanceId])

  // Handle pointer down - allow dragging even when snap is ON
  const handlePointerDown = (
    pointerInfo: any,
    scene: Scene,
    camera: ArcRotateCamera,
    canvas: HTMLCanvasElement
  ) => {
    // Prevent editing if lock for edit is enabled
    if (settingsRef.current.lockForEdit) return

    const pointerEvent = pointerInfo.event as PointerEvent | undefined
    const isShiftHeld = pointerEvent?.shiftKey ?? false

    const pick = scene.pick(scene.pointerX, scene.pointerY)
    if (!pick?.pickedMesh) {
      // Clicking on empty space clears all selections
      setSelectedInstanceId(null)
      setSelectedInstanceIds([])
      selectedInstanceIdRef.current = null
      selectedInstanceIdsRef.current = []
      updateBoundingBoxColors(scene, null, [])
      camera.attachControl(canvas, true)
      canvas.style.cursor = 'default'
      return
    }

    // Find parent root node
    let node: any = pick.pickedMesh
    let foundRoot: TransformNode | null = null
    while (node) {
      // Check for metadata flag instead of string matching to avoid picking child meshes
      if (node.metadata?.isPlacedRoot) {
        foundRoot = node
        break
      }
      node = node.parent
    }

    if (!foundRoot) {
      setSelectedInstanceId(null)
      setSelectedInstanceIds([])
      selectedInstanceIdRef.current = null
      selectedInstanceIdsRef.current = []
      updateBoundingBoxColors(scene, null, [])
      camera.attachControl(canvas, true)
      canvas.style.cursor = 'default'
      return
    }

    const clickedInstanceId = foundRoot.name
    const clickedModel = placedModelsRef.current.find(m => m.id === clickedInstanceId)

    // Performance: Unfreeze matrices for interaction
    if (clickedModel) {
      clickedModel.meshes.forEach(m => m.unfreezeWorldMatrix())
    }

    // Handle multi-selection with Shift key
    if (isShiftHeld) {
      const prev = selectedInstanceIdsRef.current
      let newSelection: string[]

      if (prev.includes(clickedInstanceId)) {
        // Remove from selection
        newSelection = prev.filter(id => id !== clickedInstanceId)
        updateBoundingBoxColors(
          scene,
          newSelection.length === 1 ? newSelection[0] : null,
          newSelection
        )
      } else {
        // Add to selection
        newSelection = [...prev, clickedInstanceId]
        // If current selectedInstanceId is not in the list, add it too
        const currentPrimary = selectedInstanceIdRef.current
        if (currentPrimary && !newSelection.includes(currentPrimary)) {
          newSelection.unshift(currentPrimary)
        }
        updateBoundingBoxColors(scene, null, newSelection)
      }

      selectedInstanceIdsRef.current = newSelection
      setSelectedInstanceIds(newSelection)
      // Don't start dragging when shift-clicking to select
      return
    }

    // Preserve existing ad-hoc multi-selection when dragging a selected item.
    // If not dragging from an active multi-selection, fall back to group-aware selection.
    const currentSelection = new Set(selectedInstanceIdsRef.current)
    if (selectedInstanceIdRef.current) currentSelection.add(selectedInstanceIdRef.current)

    let modelsToSelect: string[] = [clickedInstanceId]
    if (currentSelection.size > 1 && currentSelection.has(clickedInstanceId)) {
      modelsToSelect = [
        clickedInstanceId,
        ...Array.from(currentSelection).filter(id => id !== clickedInstanceId),
      ]
    } else if (clickedModel?.groupId) {
      const groupedIds = getGroupModelIds(clickedModel.groupId)
      if (groupedIds.length > 1) modelsToSelect = groupedIds
    }

    const planeY = foundRoot.position.y
    const ray = pick.ray
    if (!ray) return

    const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
    const distance = ray.intersectsPlane(plane)
    if (!distance) return

    const pickPoint = ray.origin.add(ray.direction.scale(distance))

    // Store original colors (no longer adding highlight effect)
    const originalColors = new Map<AbstractMesh, any>()
    const meshes = scene.meshes.filter(
      m => (m.parent === foundRoot || m.parent?.parent === foundRoot) && m.isVisible
    )
    meshes.forEach(mesh => {
      if (mesh.material) {
        originalColors.set(mesh, (mesh.material as any).emissiveColor?.clone())
      }
    })

    // Set selection - if grouped, show all in selection
    setSelectedInstanceId(foundRoot.name)
    selectedInstanceIdRef.current = foundRoot.name
    if (modelsToSelect.length > 1) {
      setSelectedInstanceIds(modelsToSelect)
      selectedInstanceIdsRef.current = modelsToSelect
      updateBoundingBoxColors(scene, foundRoot.name, modelsToSelect)
    } else {
      setSelectedInstanceIds([])
      selectedInstanceIdsRef.current = []
      updateBoundingBoxColors(scene, foundRoot.name, [])
    }

    // Trigger haptic feedback for selection
    triggerHapticFeedback('select')

    if (!clickedModel?.isAccessory) {
      detachAnchorConnectionsForInstances(modelsToSelect)
    }

    if (freeRotateModeRef.current && modelSupportsFreeRotation(clickedModel?.modelId)) {
      rotateDragRef.current = {
        root: foundRoot,
        instanceId: foundRoot.name,
        startX: pointerEvent?.clientX ?? scene.pointerX,
        startRotationDeg: (foundRoot.rotation.y * 180) / Math.PI,
        allowFreeRotation: modelSupportsFreeRotation(clickedModel?.modelId),
      }
      canvas.style.cursor = 'ew-resize'
      camera.detachControl()
      return
    }

    // Collect grouped models for simultaneous dragging
    const groupedModels: { instanceId: string; root: TransformNode; relativePosition: Vector3 }[] =
      []
    if (modelsToSelect.length > 1) {
      modelsToSelect.forEach(id => {
        if (id !== foundRoot.name) {
          const groupedModel = placedModelsRef.current.find(m => m.id === id)
          if (groupedModel) {
            groupedModels.push({
              instanceId: id,
              root: groupedModel.rootNode,
              relativePosition: groupedModel.rootNode.position.subtract(foundRoot.position),
            })
          }
        }
      })
    }

    // Check if this is an accessory (can move freely in Y axis)
    const isAccessory = clickedModel?.isAccessory ?? false
    const modelId = clickedModel?.modelId

    let lastSurfaceY: number | undefined
    let lastSurfaceModelId: number | undefined
    if (isAccessory) {
      const { bottomY } = getAccessoryBottomData(foundRoot, scene)
      lastSurfaceY = bottomY
    }

    draggingRef.current = {
      root: foundRoot,
      offset: foundRoot.position.subtract(pickPoint),
      planeY,
      startPosition: foundRoot.position.clone(),
      originalColor: originalColors,
      isAccessory,
      modelId,
      lastSurfaceY,
      lastSurfaceModelId,
      groupedModels: groupedModels.length > 0 ? groupedModels : undefined,
    }
    dragTargetRef.current = foundRoot.position.clone()
    isDraggingRef.current = true
    canvas.style.cursor = 'grabbing'
    camera.detachControl()
  }

  // ============================================================
  // ADVANCED OBB COLLISION DETECTION SYSTEM
  // ============================================================

  // Collision result interface
  interface CollisionResult {
    hasCollision: boolean
    severity: 'none' | 'warning' | 'blocking' | 'stacking'
    overlapDepth: number
    pushOutVector: Vector3 | null
    canStack: boolean
    stackTargetY: number | null
    collidingModelId: string | null
  }

  // Get OBB (Oriented Bounding Box) data for a model
  const getOBBData = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0) return null

    // Force update matrices
    root.computeWorldMatrix(true)
    meshes.forEach(m => m.computeWorldMatrix(true))

    // Get rotation from root transform
    const rotationY = root.rotation.y
    const rootPos = root.position.clone()

    // Compute true root-local bounds by transforming each mesh's LOCAL bounding box corners
    // through its world matrix, then un-rotating back to root-local space.
    // This is correct for any rotation angle and does NOT modify scene state.
    // (Un-rotating the world AABB is wrong because the AABB inflates under rotation.)
    const cosR = Math.cos(-rotationY)
    const sinR = Math.sin(-rotationY)

    let localMin = new Vector3(Infinity, Infinity, Infinity)
    let localMax = new Vector3(-Infinity, -Infinity, -Infinity)

    for (const mesh of meshes) {
      const bb = mesh.getBoundingInfo().boundingBox
      const bMin = bb.minimum // mesh local-space min
      const bMax = bb.maximum // mesh local-space max
      const wm = mesh.getWorldMatrix()
      // m[col*4+row] layout: iterate all 8 corners of the local bounding box
      for (let ci = 0; ci < 8; ci++) {
        const lx = ci & 1 ? bMax.x : bMin.x
        const ly = ci & 2 ? bMax.y : bMin.y
        const lz = ci & 4 ? bMax.z : bMin.z
        // Transform local corner → world space
        const wx = wm.m[0] * lx + wm.m[4] * ly + wm.m[8] * lz + wm.m[12]
        const wy = wm.m[1] * lx + wm.m[5] * ly + wm.m[9] * lz + wm.m[13]
        const wz = wm.m[2] * lx + wm.m[6] * ly + wm.m[10] * lz + wm.m[14]
        // Un-rotate world corner back to root-local space (remove root translation + rotation)
        const rx = wx - rootPos.x
        const rz = wz - rootPos.z
        const loc = new Vector3(rx * cosR - rz * sinR, wy - rootPos.y, rx * sinR + rz * cosR)
        localMin = Vector3.Minimize(localMin, loc)
        localMax = Vector3.Maximize(localMax, loc)
      }
    }

    // Local half extents (the true size of the model without rotation)
    const localHalfExtents = localMax.subtract(localMin).scale(0.5)
    const localCenterOffset = Vector3.Center(localMin, localMax)

    // Calculate the 3 oriented axes (only Y rotation for furniture on floor)
    const cosRFwd = Math.cos(rotationY)
    const sinRFwd = Math.sin(rotationY)
    const axes = [
      new Vector3(cosRFwd, 0, sinRFwd), // Local X in world
      new Vector3(0, 1, 0), // Local Y (always up)
      new Vector3(-sinRFwd, 0, cosRFwd), // Local Z in world
    ]

    // Transform local center offset back to world space to get actual center
    const rotatedCenterX = localCenterOffset.x * cosRFwd - localCenterOffset.z * sinRFwd
    const rotatedCenterZ = localCenterOffset.x * sinRFwd + localCenterOffset.z * cosRFwd
    const actualWorldCenter = new Vector3(
      rootPos.x + rotatedCenterX,
      rootPos.y + localCenterOffset.y,
      rootPos.z + rotatedCenterZ
    )

    // Calculate 8 corners of OBB using LOCAL half extents and oriented axes
    const obbCorners: Vector3[] = []
    const signs = [
      [-1, -1, -1],
      [1, -1, -1],
      [1, -1, 1],
      [-1, -1, 1],
      [-1, 1, -1],
      [1, 1, -1],
      [1, 1, 1],
      [-1, 1, 1],
    ]
    for (const [sx, sy, sz] of signs) {
      const corner = actualWorldCenter
        .clone()
        .add(axes[0].scale(sx * localHalfExtents.x))
        .add(axes[1].scale(sy * localHalfExtents.y))
        .add(axes[2].scale(sz * localHalfExtents.z))
      obbCorners.push(corner)
    }

    // Also calculate world AABB for fallback/broad-phase checks
    let obbWorldMin = obbCorners[0].clone()
    let obbWorldMax = obbCorners[0].clone()
    for (const corner of obbCorners) {
      obbWorldMin = Vector3.Minimize(obbWorldMin, corner)
      obbWorldMax = Vector3.Maximize(obbWorldMax, corner)
    }

    return {
      center: actualWorldCenter,
      halfExtents: localHalfExtents,
      axes,
      corners: obbCorners,
      min: obbWorldMin,
      max: obbWorldMax,
      rotationY,
    }
  }

  // Advanced collision check - ALLOW STACKING / ALLOW TOUCHING (snapped edges)
  const checkAdvancedCollision = (
    draggedRoot: TransformNode,
    proposedPos: Vector3,
    scene: Scene
  ): CollisionResult => {
    const result: CollisionResult = {
      hasCollision: false,
      severity: 'none',
      overlapDepth: 0,
      pushOutVector: null,
      canStack: false,
      stackTargetY: null,
      collidingModelId: null,
    }

    // WHEN SNAP IS ENABLED: Skip collision detection entirely
    // Snap positioning is designed to place models correctly touching each other
    // Collision detection would incorrectly flag touching models as overlapping
    // especially for curved furniture where AABB bounds are larger than actual mesh
    if (settingsRef.current.snapItems) {
      return result
    }

    const draggedOBB = getOBBData(draggedRoot, scene)
    if (!draggedOBB) return result

    // Calculate delta to proposed position
    const delta = proposedPos.subtract(draggedRoot.position)

    // Virtual OBB at proposed position
    const virtualOBB = {
      ...draggedOBB,
      center: draggedOBB.center.add(delta),
      min: draggedOBB.min.add(delta),
      max: draggedOBB.max.add(delta),
      corners: draggedOBB.corners.map(c => c.add(delta)),
    }

    let highestStackY = 0
    let foundStack = false
    const pushOut = new Vector3(0, 0, 0)

    // SNAP TOLERANCE: Allow models to touch without triggering collision push-out
    // This prevents snapped models from being pushed apart
    const SNAP_TOUCH_TOLERANCE = 0.08 // 8cm tolerance for snapped edges
    const SIGNIFICANT_OVERLAP_THRESHOLD = 0.05 // Only push out if overlap > 5cm

    // Check against all other placed models
    for (const model of placedModelsRef.current) {
      if (model.rootNode === draggedRoot) continue

      const otherOBB = getOBBData(model.rootNode, scene)
      if (!otherOBB) continue

      // Check XZ intersection with tolerance (allow touching)
      const intersectX =
        virtualOBB.min.x < otherOBB.max.x - SNAP_TOUCH_TOLERANCE &&
        virtualOBB.max.x > otherOBB.min.x + SNAP_TOUCH_TOLERANCE
      const intersectZ =
        virtualOBB.min.z < otherOBB.max.z - SNAP_TOUCH_TOLERANCE &&
        virtualOBB.max.z > otherOBB.min.z + SNAP_TOUCH_TOLERANCE

      if (intersectX && intersectZ) {
        // Calculate actual overlap amounts
        const overlapX = Math.min(
          virtualOBB.max.x - otherOBB.min.x,
          otherOBB.max.x - virtualOBB.min.x
        )
        const overlapZ = Math.min(
          virtualOBB.max.z - otherOBB.min.z,
          otherOBB.max.z - virtualOBB.min.z
        )

        // Only consider it a real collision if overlap is significant
        // Small overlaps are likely just snapped edges touching
        if (overlapX < SIGNIFICANT_OVERLAP_THRESHOLD || overlapZ < SIGNIFICANT_OVERLAP_THRESHOLD) {
          // Models are just touching/snapped - not a collision
          continue
        }

        result.hasCollision = true
        result.collidingModelId = model.id

        const verticalOverlap =
          virtualOBB.min.y < otherOBB.max.y - 0.01 && virtualOBB.max.y > otherOBB.min.y + 0.01

        // Allow stacking when we're above or near the top of another model
        const draggedHeight = virtualOBB.max.y - virtualOBB.min.y
        const otherHeight = otherOBB.max.y - otherOBB.min.y
        const isSmallItem = draggedHeight < 0.3
        const isTargetStackable = otherHeight > 0.2

        const stackTolerance = isSmallItem ? 0.5 : 0.15
        const centerTolerance = isSmallItem ? 0.3 : 0.1

        const isStacking = virtualOBB.min.y >= otherOBB.max.y - stackTolerance
        const centerAboveTop = virtualOBB.center.y >= otherOBB.max.y - centerTolerance
        const smallItemCanStackOnTarget = isSmallItem && isTargetStackable

        if (isStacking || centerAboveTop || smallItemCanStackOnTarget) {
          const stackTargetY = getSeatSurfaceHeight(model.modelId, otherOBB.min.y, otherOBB.max.y)
          if (stackTargetY > highestStackY) {
            highestStackY = stackTargetY
            foundStack = true
          }
          continue
        }

        // Blocking overlap on the same plane - only if overlap is significant
        if (
          verticalOverlap &&
          overlapX > SIGNIFICANT_OVERLAP_THRESHOLD &&
          overlapZ > SIGNIFICANT_OVERLAP_THRESHOLD
        ) {
          // Calculate push-out amount (reduce by tolerance to allow touching)
          const pushAmountX = Math.max(0, overlapX - SNAP_TOUCH_TOLERANCE)
          const pushAmountZ = Math.max(0, overlapZ - SNAP_TOUCH_TOLERANCE)

          if (pushAmountX > 0 || pushAmountZ > 0) {
            if (pushAmountX < pushAmountZ && pushAmountX > 0) {
              const dir = virtualOBB.center.x < otherOBB.center.x ? -1 : 1
              pushOut.x += pushAmountX * dir
            } else if (pushAmountZ > 0) {
              const dir = virtualOBB.center.z < otherOBB.center.z ? -1 : 1
              pushOut.z += pushAmountZ * dir
            }

            result.overlapDepth = Math.max(result.overlapDepth, Math.min(pushAmountX, pushAmountZ))
            result.severity = 'blocking'
          }
        }
      }
    }

    if (foundStack) {
      result.canStack = true
      result.stackTargetY = highestStackY
    }

    if (pushOut.lengthSquared() > 0.001) {
      // Only set push vector if significant
      result.pushOutVector = pushOut
    }

    return result
  }

  // Legacy AABB check - Removed unused function

  // Apply push-out to resolve collision with optional animation
  const resolveCollisionWithPushOut = (
    root: TransformNode,
    pushOut: Vector3,
    animate: boolean = true
  ) => {
    if (animate) {
      // Smooth push-out animation
      const targetPos = root.position.add(pushOut)
      const startPos = root.position.clone()
      let t = 0
      const animationSpeed = 0.15

      const animatePushOut = () => {
        t += animationSpeed
        if (t >= 1) {
          root.position = targetPos
          return
        }
        // Ease-out cubic
        const eased = 1 - Math.pow(1 - t, 3)
        root.position = Vector3.Lerp(startPos, targetPos, eased)
        requestAnimationFrame(animatePushOut)
      }
      animatePushOut()
    } else {
      root.position.addInPlace(pushOut)
    }
  }

  // Get collision visual feedback color
  const getCollisionFeedbackColor = (severity: CollisionResult['severity']): Color3 => {
    switch (severity) {
      case 'blocking':
        return new Color3(0.8, 0, 0) // Red - blocked
      case 'warning':
        return new Color3(0.9, 0.6, 0) // Orange - warning
      case 'stacking':
        return new Color3(0, 0.6, 0.2) // Green - valid stack
      default:
        return new Color3(0, 0, 0) // No tint
    }
  }

  const getSnapToleranceMeters = () => {
    const snapCm = settingsRef.current.snapTolerance ?? settings.snapTolerance ?? 15 // Increased default
    return Math.max(5, snapCm) / 100 // Minimum 5cm snap tolerance
  }

  // Find the surface under the cursor for accessory placement
  // Returns detailed surface info if cursor is over a model, null otherwise
  const findSurfaceUnderCursor = (scene: Scene, excludeRoot: TransformNode): SurfaceHit | null => {
    const pointerX = scene.pointerX
    const pointerY = scene.pointerY
    const camera = cameraRef.current
    if (!camera) return null

    const picks = scene.multiPick(pointerX, pointerY, mesh => {
      if (!mesh.isVisible || mesh.name?.includes('_bbox') || mesh.name === 'ground') return false

      const placedRoot = getPlacedRootForMesh(mesh, excludeRoot)
      if (!placedRoot) return false

      const model = placedModelsRef.current.find(m => m.rootNode === placedRoot)
      if (model?.isAccessory) return false
      return true
    })

    if (!picks || picks.length === 0) return null

    type Candidate = {
      pick: any
      placedRoot: TransformNode
      model?: PlacedModel
      upDot: number | null
      distance: number
    }

    let best: Candidate | null = null
    let fallback: Candidate | null = null

    for (const pick of picks) {
      if (!pick?.hit || !pick.pickedPoint || !pick.pickedMesh) continue
      const placedRoot = getPlacedRootForMesh(pick.pickedMesh, excludeRoot)
      if (!placedRoot) continue

      const model = placedModelsRef.current.find(m => m.rootNode === placedRoot)
      if (model?.isAccessory) continue

      const distance =
        typeof pick.distance === 'number'
          ? pick.distance
          : Vector3.Distance(camera.position, pick.pickedPoint)

      const normal = pick.getNormal(true)
      const upDot = normal ? Vector3.Dot(normal.normalize(), Vector3.Up()) : null

      const candidate: Candidate = { pick, placedRoot, model, upDot, distance }

      // Closest valid pick as a general fallback.
      if (!fallback || candidate.distance < fallback.distance) {
        fallback = candidate
      }

      // Prefer the "flattest" (most upward-facing) surface along the ray, even if it's not the closest.
      if (candidate.upDot !== null) {
        if (!best) {
          best = candidate
          continue
        }
        const bestUpDot = best.upDot ?? -1
        if (
          candidate.upDot > bestUpDot + 0.01 ||
          (Math.abs(candidate.upDot - bestUpDot) <= 0.01 && candidate.distance < best.distance)
        ) {
          best = candidate
        }
      }
    }

    const chosen = best ?? fallback
    if (!chosen) return null

    const { pick, placedRoot, model: placedModel } = chosen
    if (!pick?.pickedPoint) return null

    // Refine with a vertical ray at the picked X/Z so we land on the true top surface.
    const refinedY = findTopUpFacingSurfaceYAtXZ(
      scene,
      placedRoot,
      pick.pickedPoint.x,
      pick.pickedPoint.z
    )
    if (refinedY !== null) {
      return { y: refinedY, root: placedRoot, modelId: placedModel?.modelId }
    }

    const bounds = placedRoot.getHierarchyBoundingVectors()
    const rayOrigin = new Vector3(pick.pickedPoint.x, bounds.max.y + 0.3, pick.pickedPoint.z)
    const ray = new Ray(rayOrigin, new Vector3(0, -1, 0))
    const verticalPicks = scene.multiPickWithRay(ray, mesh => {
      if (!mesh.isVisible || mesh.name?.includes('_bbox') || mesh.name === 'ground') return false
      return isMeshUnderRoot(mesh, placedRoot)
    })

    if (verticalPicks && verticalPicks.length > 0) {
      const bestVertical =
        verticalPicks.find(vPick => {
          const vNormal = vPick.getNormal(true)
          if (!vNormal) return false
          const upDot = Vector3.Dot(vNormal.normalize(), Vector3.Up())
          return upDot >= ACCESSORY_UP_NORMAL_THRESHOLD
        }) ?? verticalPicks[0]

      if (bestVertical?.pickedPoint) {
        return {
          y: bestVertical.pickedPoint.y + ACCESSORY_SURFACE_OFFSET,
          root: placedRoot,
          modelId: placedModel?.modelId,
        }
      }
    }

    const fallbackY = placedModel
      ? getSeatSurfaceHeight(placedModel.modelId, bounds.min.y, bounds.max.y)
      : bounds.max.y

    return {
      y: fallbackY + ACCESSORY_SURFACE_OFFSET,
      root: placedRoot,
      modelId: placedModel?.modelId,
    }
  }

  // Get the 4 floor-level edges of an OBB as line segments (rotation-aware)
  const getOBBFloorEdges = (
    obb: NonNullable<ReturnType<typeof getOBBData>>,
    offset: Vector3 = Vector3.Zero()
  ) => {
    // Floor corners are indices 0-3 (bottom corners)
    const floorCorners = obb.corners.slice(0, 4).map(c => c.add(offset))
    return [
      { start: floorCorners[0], end: floorCorners[1] },
      { start: floorCorners[1], end: floorCorners[2] },
      { start: floorCorners[2], end: floorCorners[3] },
      { start: floorCorners[3], end: floorCorners[0] },
    ]
  }

  // ============================================================
  // OBB + SAT SNAPPING SYSTEM
  // ============================================================

  /** 2D OBB projected onto XZ floor plane */
  type OBBFloor2D = {
    center: { x: number; z: number }
    axes: [{ x: number; z: number }, { x: number; z: number }]
    halfExtents: [number, number]
    corners: { x: number; z: number }[]
    rotationY: number
  }

  type SATAxisResult = {
    axis: { x: number; z: number }
    depth: number // positive = overlap, negative = gap
    perpOverlap: number // overlap on perpendicular axis (contact area)
    sourceOBB: 'A' | 'B'
  }

  type OBBSnapCandidate = {
    snapX: number
    snapZ: number
    rotationDelta: number
    score: number
    type: 'face' | 'edge' | 'corner'
  }

  /** Project a 3D OBB down to a 2D floor rectangle on XZ plane */
  const projectOBBToFloor2D = (
    obb: NonNullable<ReturnType<typeof getOBBData>>,
    offset: Vector3 = Vector3.Zero()
  ): OBBFloor2D => {
    const cx = obb.center.x + offset.x
    const cz = obb.center.z + offset.z
    // axes[0] = local X in world, axes[2] = local Z in world
    const ax0 = { x: obb.axes[0].x, z: obb.axes[0].z }
    const ax1 = { x: obb.axes[2].x, z: obb.axes[2].z }
    const he0 = obb.halfExtents.x
    const he1 = obb.halfExtents.z
    // Floor corners (indices 0-3 from getOBBData)
    const corners = obb.corners.slice(0, 4).map(c => ({
      x: c.x + offset.x,
      z: c.z + offset.z,
    }))
    return { center: { x: cx, z: cz }, axes: [ax0, ax1], halfExtents: [he0, he1], corners, rotationY: obb.rotationY }
  }

  /** Core 2D SAT test between two floor OBBs. Returns per-axis results. */
  const satTestOBB2D = (
    a: OBBFloor2D,
    b: OBBFloor2D,
    maxGap: number
  ): { separated: boolean; axisResults: SATAxisResult[] } => {
    const allAxes: { ax: { x: number; z: number }; src: 'A' | 'B' }[] = [
      { ax: a.axes[0], src: 'A' },
      { ax: a.axes[1], src: 'A' },
      { ax: b.axes[0], src: 'B' },
      { ax: b.axes[1], src: 'B' },
    ]
    const results: SATAxisResult[] = []

    for (const { ax, src } of allAxes) {
      // Project all corners of A and B onto this axis
      let minA = Infinity, maxA = -Infinity
      let minB = Infinity, maxB = -Infinity
      for (const c of a.corners) {
        const p = c.x * ax.x + c.z * ax.z
        if (p < minA) minA = p
        if (p > maxA) maxA = p
      }
      for (const c of b.corners) {
        const p = c.x * ax.x + c.z * ax.z
        if (p < minB) minB = p
        if (p > maxB) maxB = p
      }
      // depth > 0 → overlap, depth < 0 → gap
      const depth = Math.min(maxA, maxB) - Math.max(minA, minB)
      if (depth < -maxGap) return { separated: true, axisResults: results }

      // Perpendicular overlap (contact area along the perpendicular direction)
      const perp = { x: -ax.z, z: ax.x }
      let pMinA = Infinity, pMaxA = -Infinity
      let pMinB = Infinity, pMaxB = -Infinity
      for (const c of a.corners) {
        const p = c.x * perp.x + c.z * perp.z
        if (p < pMinA) pMinA = p
        if (p > pMaxA) pMaxA = p
      }
      for (const c of b.corners) {
        const p = c.x * perp.x + c.z * perp.z
        if (p < pMinB) pMinB = p
        if (p > pMaxB) pMaxB = p
      }
      const perpOverlap = Math.min(pMaxA, pMaxB) - Math.max(pMinA, pMinB)

      results.push({ axis: ax, depth, perpOverlap, sourceOBB: src })
    }
    return { separated: false, axisResults: results }
  }

  /** Find snap candidates between two 2D floor OBBs using SAT results */
  const findOBBSnapCandidates = (
    draggedOBB: OBBFloor2D,
    targetOBB: OBBFloor2D,
    maxDist: number
  ): OBBSnapCandidate[] => {
    const sat = satTestOBB2D(draggedOBB, targetOBB, maxDist)
    if (sat.separated) return []

    const candidates: OBBSnapCandidate[] = []
    const results = sat.axisResults

    // Classify axes: gaps (small negative depth) vs overlaps (positive depth)
    const gaps = results.filter(r => r.depth < 0 && r.depth >= -maxDist)
    const overlaps = results.filter(r => r.depth >= 0)

    // === FACE-TO-FACE SNAP (1 gap axis, all others overlap) ===
    if (gaps.length === 1 && overlaps.length >= 2) {
      const gap = gaps[0]
      if (gap.perpOverlap > 0.02) {
        // Determine snap direction: move dragged toward target along gap axis
        const projCenterA = draggedOBB.center.x * gap.axis.x + draggedOBB.center.z * gap.axis.z
        const projCenterB = targetOBB.center.x * gap.axis.x + targetOBB.center.z * gap.axis.z
        const sign = projCenterA < projCenterB ? 1 : -1
        const gapMag = Math.abs(gap.depth) // depth is negative for gap

        const snapX = gap.axis.x * gapMag * sign
        const snapZ = gap.axis.z * gapMag * sign

        // Score: contact area ratio + proximity
        const minEdgeLen = Math.min(
          draggedOBB.halfExtents[0] * 2,
          draggedOBB.halfExtents[1] * 2,
          targetOBB.halfExtents[0] * 2,
          targetOBB.halfExtents[1] * 2
        )
        const contactRatio = Math.min(gap.perpOverlap / Math.max(minEdgeLen, 0.01), 1)
        const proximityScore = 1 - gapMag / Math.max(maxDist, 0.001)
        const score = 15 + contactRatio * 5 + proximityScore * 3

        candidates.push({ snapX, snapZ, rotationDelta: 0, score, type: 'face' })
      }
    }

    // === EDGE-TO-EDGE SNAP (2 gap axes, 2 overlaps) ===
    if (gaps.length === 2 && overlaps.length >= 1) {
      // Snap along the axis with the smallest gap
      const sorted = [...gaps].sort((a, b) => Math.abs(a.depth) - Math.abs(b.depth))
      const primaryGap = sorted[0]

      const projCenterA = draggedOBB.center.x * primaryGap.axis.x + draggedOBB.center.z * primaryGap.axis.z
      const projCenterB = targetOBB.center.x * primaryGap.axis.x + targetOBB.center.z * primaryGap.axis.z
      const sign = projCenterA < projCenterB ? 1 : -1
      const gapMag = Math.abs(primaryGap.depth)

      const snapX = primaryGap.axis.x * gapMag * sign
      const snapZ = primaryGap.axis.z * gapMag * sign

      const proximityScore = 1 - gapMag / Math.max(maxDist, 0.001)
      const score = 8 + proximityScore * 3

      candidates.push({ snapX, snapZ, rotationDelta: 0, score, type: 'edge' })
    }

    // === CORNER-TO-CORNER SNAP (closest floor corners) ===
    for (const cA of draggedOBB.corners) {
      for (const cB of targetOBB.corners) {
        const dx = cB.x - cA.x
        const dz = cB.z - cA.z
        const dist = Math.hypot(dx, dz)
        if (dist < maxDist && dist > 0.001) {
          const score = 3 + (1 - dist / maxDist) * 2
          candidates.push({ snapX: dx, snapZ: dz, rotationDelta: 0, score, type: 'corner' })
        }
      }
    }

    return candidates.sort((a, b) => b.score - a.score)
  }

  /** Compute auto-rotation to align OBB axes between dragged and target model */
  const computeOBBAutoRotation = (
    draggedOBB: NonNullable<ReturnType<typeof getOBBData>>,
    targetOBB: NonNullable<ReturnType<typeof getOBBData>>,
    maxRotationRad: number
  ): { rotationDelta: number; score: number } | null => {
    // Compare 2 horizontal axes of each OBB (4 pairings)
    const dAxes = [
      new Vector3(draggedOBB.axes[0].x, 0, draggedOBB.axes[0].z),
      new Vector3(draggedOBB.axes[2].x, 0, draggedOBB.axes[2].z),
    ]
    const tAxes = [
      new Vector3(targetOBB.axes[0].x, 0, targetOBB.axes[0].z),
      new Vector3(targetOBB.axes[2].x, 0, targetOBB.axes[2].z),
    ]

    let best: { rotationDelta: number; score: number } | null = null

    for (const dAx of dAxes) {
      for (const tAx of tAxes) {
        // Try parallel alignment
        const angleParallel = normalizeAngleRad(signedAngleXZ(dAx, tAx))
        // Try anti-parallel alignment (face-to-face)
        const angleAnti = normalizeAngleRad(signedAngleXZ(dAx, tAx.scale(-1)))

        for (const angle of [angleParallel, angleAnti]) {
          if (Math.abs(angle) <= maxRotationRad && Math.abs(angle) > 0.001) {
            // Prefer smaller rotations; boost score for anti-parallel (face-to-face)
            const isAnti = Math.abs(angle - angleAnti) < 0.001
            const score = (1 - Math.abs(angle) / maxRotationRad) * 5 + (isAnti ? 3 : 0)
            if (!best || score > best.score) {
              best = { rotationDelta: angle, score }
            }
          }
        }
      }
    }
    return best
  }

  /** Apply a virtual rotation and offset to an OBBFloor2D for simulation */
  const virtualRotateOBB2D = (
    obb: OBBFloor2D,
    rotationDelta: number,
    pivotX: number,
    pivotZ: number
  ): OBBFloor2D => {
    const cos = Math.cos(rotationDelta)
    const sin = Math.sin(rotationDelta)

    const rotXZ = (x: number, z: number) => ({
      x: pivotX + (x - pivotX) * cos - (z - pivotZ) * sin,
      z: pivotZ + (x - pivotX) * sin + (z - pivotZ) * cos,
    })

    const newCenter = rotXZ(obb.center.x, obb.center.z)
    const newCorners = obb.corners.map(c => rotXZ(c.x, c.z))

    // Rotate axes
    const rotAxis = (ax: { x: number; z: number }) => ({
      x: ax.x * cos - ax.z * sin,
      z: ax.x * sin + ax.z * cos,
    })
    const newAxes: [{ x: number; z: number }, { x: number; z: number }] = [
      rotAxis(obb.axes[0]),
      rotAxis(obb.axes[1]),
    ]

    return {
      center: newCenter,
      axes: newAxes,
      halfExtents: obb.halfExtents,
      corners: newCorners,
      rotationY: obb.rotationY + rotationDelta,
    }
  }

  /** Main OBB snap vector computation — replaces getSnapVector */
  const getOBBSnapVector = (
    root: TransformNode,
    proposedPos: Vector3,
    scene: Scene,
    maxDist: number
  ): Vector3 | null => {
    const draggedOBB = getOBBData(root, scene)
    if (!draggedOBB) return null

    const delta = proposedPos.subtract(root.position)
    const draggedFloor = projectOBBToFloor2D(draggedOBB, delta)

    let bestVec: Vector3 | null = null
    let bestScore = -1

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const targetOBB = getOBBData(model.rootNode, scene)
      if (!targetOBB) continue

      // Broad-phase: skip distant models
      const dx = draggedFloor.center.x - targetOBB.center.x
      const dz = draggedFloor.center.z - targetOBB.center.z
      const centerDist = Math.hypot(dx, dz)
      const maxReach = draggedOBB.halfExtents.length() + targetOBB.halfExtents.length() + maxDist * 2
      if (centerDist > maxReach) continue

      const targetFloor = projectOBBToFloor2D(targetOBB)
      const candidates = findOBBSnapCandidates(draggedFloor, targetFloor, maxDist)

      if (candidates.length > 0 && candidates[0].score > bestScore) {
        bestScore = candidates[0].score
        bestVec = new Vector3(candidates[0].snapX, 0, candidates[0].snapZ)
      }
    }

    return bestVec
  }

  /** OBB snap with rotation — replaces tryMeshEdgeSnap */
  const tryOBBSnap = (
    root: TransformNode,
    proposedPos: Vector3,
    scene: Scene,
    maxDist: number,
    allowRotationAdjust: boolean,
    maxRotationRad: number = Math.PI / 12
  ): { offset: Vector3; rotationDelta: number; score: number } | null => {
    const draggedOBB = getOBBData(root, scene)
    if (!draggedOBB) return null

    const delta = proposedPos.subtract(root.position)
    const draggedFloor = projectOBBToFloor2D(draggedOBB, delta)

    let best: { offset: Vector3; rotationDelta: number; score: number } | null = null

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const targetOBB = getOBBData(model.rootNode, scene)
      if (!targetOBB) continue

      // Broad-phase
      const dx = draggedFloor.center.x - targetOBB.center.x
      const dz = draggedFloor.center.z - targetOBB.center.z
      const centerDist = Math.hypot(dx, dz)
      const maxReach = draggedOBB.halfExtents.length() + targetOBB.halfExtents.length() + maxDist * 3
      if (centerDist > maxReach) continue

      const targetFloor = projectOBBToFloor2D(targetOBB)

      // Try without rotation first
      const directCandidates = findOBBSnapCandidates(draggedFloor, targetFloor, maxDist)
      if (directCandidates.length > 0) {
        const c = directCandidates[0]
        if (!best || c.score > best.score) {
          best = { offset: new Vector3(c.snapX, 0, c.snapZ), rotationDelta: 0, score: c.score }
        }
      }

      // Try with rotation if allowed
      if (allowRotationAdjust) {
        const rotResult = computeOBBAutoRotation(draggedOBB, targetOBB, maxRotationRad)
        if (rotResult) {
          // Simulate rotated OBB
          const rotatedFloor = virtualRotateOBB2D(
            draggedFloor,
            rotResult.rotationDelta,
            draggedFloor.center.x,
            draggedFloor.center.z
          )
          const rotCandidates = findOBBSnapCandidates(rotatedFloor, targetFloor, maxDist)
          if (rotCandidates.length > 0) {
            const c = rotCandidates[0]
            // Penalize rotation in score
            const rotPenalty = Math.abs(rotResult.rotationDelta) * 3
            const adjustedScore = c.score + rotResult.score - rotPenalty
            if (!best || adjustedScore > best.score) {
              best = {
                offset: new Vector3(c.snapX, 0, c.snapZ),
                rotationDelta: rotResult.rotationDelta,
                score: adjustedScore,
              }
            }
          }
        }
      }
    }

    return best
  }

  // ============================================================
  // END OBB + SAT SNAPPING SYSTEM
  // ============================================================

  const getVisibleModelMeshes = (root: TransformNode, scene: Scene) =>
    scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )

  const getSnapProfileMeshes = (root: TransformNode, scene: Scene) => {
    const visibleMeshes = getVisibleModelMeshes(root, scene).filter(
      m => m instanceof Mesh
    ) as Mesh[]
    if (visibleMeshes.length === 0) return visibleMeshes

    const modelId = (root as any).metadata?.modelId as number | undefined

    // If explicit connection-face mesh names are defined, use only those meshes.
    const includedMeshNames = modelId ? SNAP_PROFILE_MESH_INCLUDES.get(modelId) : undefined
    if (includedMeshNames && includedMeshNames.length > 0) {
      const included = visibleMeshes.filter(mesh =>
        includedMeshNames.some(name => mesh.name === name)
      )
      if (included.length > 0) return included
    }

    // Otherwise fall back to material-based exclusion.
    const excludedMaterialTokens = modelId ? SNAP_PROFILE_MATERIAL_EXCLUDES.get(modelId) : undefined
    if (!excludedMaterialTokens || excludedMaterialTokens.length === 0) {
      return visibleMeshes
    }

    const filteredMeshes = visibleMeshes.filter(mesh => {
      const materialName = mesh.material?.name?.toUpperCase() || ''
      return !excludedMaterialTokens.some(token => materialName.includes(token))
    })

    return filteredMeshes.length > 0 ? filteredMeshes : visibleMeshes
  }

  const getWorldBoundsFromMeshes = (meshes: AbstractMesh[]) => {
    const boundedMeshes = meshes.filter(mesh => !!mesh?.getBoundingInfo())
    if (boundedMeshes.length === 0) return null

    let min = boundedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = boundedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

    for (let i = 1; i < boundedMeshes.length; i++) {
      const bb = boundedMeshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    return { min, max }
  }

  const usesCornerPivotRotation = (modelId: number) => {
    return CORNER_PIVOT_MODEL_IDS.has(modelId)
  }

  // ============================================================
  // CONVEX HULL - 2D on XZ plane using Andrew's Monotone Chain.
  // Returns vertices in counter-clockwise order.  O(n log n).
  // ============================================================
  const convexHullXZ = (points: Vector3[]): Vector3[] => {
    if (points.length <= 2) return [...points]

    const sorted = [...points].sort((a, b) =>
      Math.abs(a.x - b.x) > 1e-6 ? a.x - b.x : a.z - b.z
    )

    // Remove near-duplicates (within 5 mm)
    const unique: Vector3[] = [sorted[0]]
    for (let i = 1; i < sorted.length; i++) {
      const prev = unique[unique.length - 1]
      if (Math.abs(sorted[i].x - prev.x) > 0.005 || Math.abs(sorted[i].z - prev.z) > 0.005) {
        unique.push(sorted[i])
      }
    }
    if (unique.length <= 2) return unique

    const cross = (o: Vector3, a: Vector3, b: Vector3) =>
      (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x)

    // Lower hull
    const lower: Vector3[] = []
    for (const p of unique) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
        lower.pop()
      }
      lower.push(p)
    }
    // Upper hull
    const upper: Vector3[] = []
    for (let i = unique.length - 1; i >= 0; i--) {
      while (
        upper.length >= 2 &&
        cross(upper[upper.length - 2], upper[upper.length - 1], unique[i]) <= 0
      ) {
        upper.pop()
      }
      upper.push(unique[i])
    }

    // Remove last point of each half (duplicated at junction)
    lower.pop()
    upper.pop()
    return [...lower, ...upper]
  }

  const getLocalMeshPerimeterPoints = (
    root: TransformNode,
    scene: Scene,
    numSamples: number = 24
  ): Vector3[] => {
    const meshes = getSnapProfileMeshes(root, scene)
    if (meshes.length === 0) return []

    root.computeWorldMatrix(true)
    const inverseRootMatrix = root.getWorldMatrix().clone().invert()

    const localPoints: Vector3[] = []
    let localFloorY = Infinity

    meshes.forEach(mesh => {
      mesh.computeWorldMatrix(true)
      const positions = mesh.getVerticesData('position')
      if (!positions) return

      const worldMatrix = mesh.getWorldMatrix()
      for (let i = 0; i < positions.length; i += 3) {
        const localVertex = new Vector3(positions[i], positions[i + 1], positions[i + 2])
        const worldPos = Vector3.TransformCoordinates(localVertex, worldMatrix)
        const rootLocalPos = Vector3.TransformCoordinates(worldPos, inverseRootMatrix)
        localPoints.push(rootLocalPos)
        localFloorY = Math.min(localFloorY, rootLocalPos.y)
      }
    })

    if (localPoints.length === 0 || !Number.isFinite(localFloorY)) return []

    const tolerance = 0.15
    const modelId = (root as any).metadata?.modelId as number | undefined
    const useSilhouetteSampling = modelId !== undefined && SILHOUETTE_SNAP_MODEL_IDS.has(modelId)

    // Compute height-limited silhouette cutoff in local space
    let localSilhouetteMaxY = Infinity
    if (useSilhouetteSampling) {
      let localMaxY = -Infinity
      for (const p of localPoints) {
        if (p.y > localMaxY) localMaxY = p.y
      }
      if (Number.isFinite(localMaxY)) {
        localSilhouetteMaxY = localFloorY + (localMaxY - localFloorY) * SILHOUETTE_HEIGHT_FRACTION
      }
    }

    const floorPoints = localPoints.flatMap(point => {
      if (useSilhouetteSampling) {
        // Height-limited silhouette: only include vertices in the lower portion
        if (point.y <= localSilhouetteMaxY) {
          return [new Vector3(point.x, localFloorY, point.z)]
        }
        return []
      }
      return Math.abs(point.y - localFloorY) < tolerance ? [point] : []
    })

    if (floorPoints.length === 0) return []

    // Use convex hull for a proper ordered polygon instead of angular sampling
    return convexHullXZ(floorPoints.map(p => new Vector3(p.x, localFloorY, p.z)))
  }

  /**
   * Find the inner concave corner of a corner-pivot model (e.g. 90DEG seat).
   * This is the perimeter point where surrounding edges form the sharpest
   * inward (concave) angle — i.e. the "elbow" of an L-shaped module.
   */
  const findConcaveCornerLocal = (localPerimeterPoints: Vector3[]): Vector3 | null => {
    if (localPerimeterPoints.length < 3) return null

    // Sort perimeter points by angle around centroid so we get a proper polygon
    const cx = localPerimeterPoints.reduce((s, p) => s + p.x, 0) / localPerimeterPoints.length
    const cz = localPerimeterPoints.reduce((s, p) => s + p.z, 0) / localPerimeterPoints.length
    const sorted = [...localPerimeterPoints].sort(
      (a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx)
    )

    let bestPoint: Vector3 | null = null
    let sharpestAngle = Math.PI * 2 // We want the smallest interior angle

    for (let i = 0; i < sorted.length; i++) {
      const prev = sorted[(i - 1 + sorted.length) % sorted.length]
      const curr = sorted[i]
      const next = sorted[(i + 1) % sorted.length]

      const toPrev = new Vector3(prev.x - curr.x, 0, prev.z - curr.z).normalize()
      const toNext = new Vector3(next.x - curr.x, 0, next.z - curr.z).normalize()

      const dot = Vector3.Dot(toPrev, toNext)
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)))

      // Cross product Y component: positive = convex, negative = concave
      const cross = toPrev.x * toNext.z - toPrev.z * toNext.x

      // We want the concave corner (cross < 0 for CW winding) with the sharpest angle
      if (cross < 0 && angle < sharpestAngle) {
        sharpestAngle = angle
        bestPoint = curr
      }
    }

    // If no concave corner found (maybe winding is CCW), try cross > 0
    if (!bestPoint) {
      sharpestAngle = Math.PI * 2
      for (let i = 0; i < sorted.length; i++) {
        const prev = sorted[(i - 1 + sorted.length) % sorted.length]
        const curr = sorted[i]
        const next = sorted[(i + 1) % sorted.length]

        const toPrev = new Vector3(prev.x - curr.x, 0, prev.z - curr.z).normalize()
        const toNext = new Vector3(next.x - curr.x, 0, next.z - curr.z).normalize()

        const dot = Vector3.Dot(toPrev, toNext)
        const angle = Math.acos(Math.max(-1, Math.min(1, dot)))
        const cross = toPrev.x * toNext.z - toPrev.z * toNext.x

        if (cross > 0 && angle < sharpestAngle) {
          sharpestAngle = angle
          bestPoint = curr
        }
      }
    }

    return bestPoint
  }

  const getSharpCornerCandidatesLocal = (
    localPerimeterPoints: Vector3[],
    maxInteriorAngleDeg: number = 150
  ): Vector3[] => {
    if (localPerimeterPoints.length < 3) return []

    const cx = localPerimeterPoints.reduce((s, p) => s + p.x, 0) / localPerimeterPoints.length
    const cz = localPerimeterPoints.reduce((s, p) => s + p.z, 0) / localPerimeterPoints.length
    const sorted = [...localPerimeterPoints].sort(
      (a, b) => Math.atan2(a.z - cz, a.x - cx) - Math.atan2(b.z - cz, b.x - cx)
    )

    const maxInteriorAngle = (maxInteriorAngleDeg * Math.PI) / 180
    const candidates: Vector3[] = []

    for (let i = 0; i < sorted.length; i++) {
      const prev = sorted[(i - 1 + sorted.length) % sorted.length]
      const curr = sorted[i]
      const next = sorted[(i + 1) % sorted.length]

      const toPrev = new Vector3(prev.x - curr.x, 0, prev.z - curr.z)
      const toNext = new Vector3(next.x - curr.x, 0, next.z - curr.z)
      if (toPrev.lengthSquared() < 1e-6 || toNext.lengthSquared() < 1e-6) continue

      toPrev.normalize()
      toNext.normalize()

      const dot = Vector3.Dot(toPrev, toNext)
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)))

      // Keep only sharper turns so pivot selection prefers real connector corners.
      if (angle <= maxInteriorAngle) {
        candidates.push(curr)
      }
    }

    return candidates
  }

  const getRotationPivotPointLocal = (model: PlacedModel, scene: Scene): Vector3 | null => {
    if (!usesCornerPivotRotation(model.modelId)) return null

    model.rootNode.computeWorldMatrix(true)
    const rootMatrix = model.rootNode.getWorldMatrix()
    const localPerimeterPoints = getLocalMeshPerimeterPoints(model.rootNode, scene, 64)
    if (localPerimeterPoints.length === 0) return null

    const sharpCornerCandidates = getSharpCornerCandidatesLocal(localPerimeterPoints)
    const searchPoints = sharpCornerCandidates.length > 0 ? sharpCornerCandidates : localPerimeterPoints

    // Use a generous attach distance for corner pivot models
    const maxAttachDistance = Math.min(Math.max(getSnapToleranceMeters() * 4, 0.35), 0.8)
    let bestLocalPoint: Vector3 | null = null
    let bestDistance = Infinity

    placedModelsRef.current.forEach(otherModel => {
      if (otherModel.id === model.id) return

      // Use OBB floor corners instead of mesh perimeter points
      const otherOBB = getOBBData(otherModel.rootNode, scene)
      if (!otherOBB) return
      const otherCorners = otherOBB.corners.slice(0, 4)

      searchPoints.forEach(localPoint => {
        const worldPoint = Vector3.TransformCoordinates(localPoint, rootMatrix)
        otherCorners.forEach(corner => {
          const dx = worldPoint.x - corner.x
          const dz = worldPoint.z - corner.z
          const distance = Math.hypot(dx, dz)
          if (distance < bestDistance) {
            bestDistance = distance
            bestLocalPoint = localPoint
          }
        })
      })
    })

    // If a neighbor attachment point is found within range, use it
    if (bestDistance <= maxAttachDistance && bestLocalPoint) {
      const pt = bestLocalPoint as Vector3
      return new Vector3(pt.x, pt.y, pt.z)
    }

    // Geometric fallback: find the inner concave corner of the model shape.
    // For a 90DEG seat this is the right-angle "elbow" corner.
    const concaveCorner = findConcaveCornerLocal(localPerimeterPoints)
    if (concaveCorner) {
      return new Vector3(concaveCorner.x, concaveCorner.y, concaveCorner.z)
    }

    return null
  }

  const rotateSingleModelPreservingPivot = (
    model: PlacedModel,
    scene: Scene,
    targetRotationY: number
  ) => {
    const pivotLocalPoint = getRotationPivotPointLocal(model, scene)
    const currentCenter = Vector3.Center(model.boundingBox.min, model.boundingBox.max)
    const oldRootPos = model.rootNode.position.clone()

    model.rootNode.computeWorldMatrix(true)
    const pivotWorld = pivotLocalPoint
      ? Vector3.TransformCoordinates(pivotLocalPoint, model.rootNode.getWorldMatrix())
      : null

    model.rootNode.rotation.y = targetRotationY
    model.rootNode.computeWorldMatrix(true)
    model.meshes.forEach(mesh => {
      mesh.computeWorldMatrix(true)
      // Refresh bounding info after rotation to ensure accurate bounds
      if (mesh.refreshBoundingInfo) {
        mesh.refreshBoundingInfo({ applySkeleton: false })
      }
    })

    const rotatedBounds = getWorldBoundsFromMeshes(model.meshes)
    if (!rotatedBounds) return

    if (pivotLocalPoint && pivotWorld) {
      const rotatedPivot = Vector3.TransformCoordinates(
        pivotLocalPoint,
        model.rootNode.getWorldMatrix()
      )
      const pivotDiff = pivotWorld.subtract(rotatedPivot)
      pivotDiff.y = 0
      model.rootNode.position = oldRootPos.add(pivotDiff)
    } else {
      const newCenter = Vector3.Center(rotatedBounds.min, rotatedBounds.max)
      const centerDiff = currentCenter.subtract(newCenter)
      model.rootNode.position = oldRootPos.add(centerDiff)
    }

    model.rootNode.computeWorldMatrix(true)
    model.meshes.forEach(mesh => {
      mesh.computeWorldMatrix(true)
      // Refresh bounds again after position adjustment to ensure final bounds are accurate
      if (mesh.refreshBoundingInfo) {
        mesh.refreshBoundingInfo({ applySkeleton: false })
      }
    })
  }

  // ============================================================
  // ADVANCED MESH-BASED SNAP POINT EXTRACTION
  // ============================================================

  type LocalPerimeterEdge = {
    start: Vector3
    end: Vector3
    midpoint: Vector3
    tangent: Vector3
    normal: Vector3
    length: number
  }

  const buildLocalPerimeterEdge = (
    start: Vector3,
    end: Vector3,
    center: Vector3
  ): LocalPerimeterEdge | null => {
    const delta = end.subtract(start)
    delta.y = 0
    const length = Math.hypot(delta.x, delta.z)
    if (length < 0.01) return null

    const tangent = new Vector3(delta.x / length, 0, delta.z / length)
    const midpoint = start.add(end).scale(0.5)
    let normal = new Vector3(-tangent.z, 0, tangent.x)
    if (Vector3.Dot(normal, midpoint.subtract(center)) < 0) {
      normal = normal.scale(-1)
    }

    return {
      start,
      end,
      midpoint,
      tangent,
      normal,
      length,
    }
  }

  const getMergedLocalPerimeterEdges = (root: TransformNode, scene: Scene, numSamples: number = 96) => {
    const localPoints = getLocalMeshPerimeterPoints(root, scene, numSamples)
    if (localPoints.length < 3) {
      return {
        center: null as Vector3 | null,
        points: localPoints,
        edges: [] as LocalPerimeterEdge[],
      }
    }

    const center = localPoints
      .reduce((acc, point) => acc.add(point), Vector3.Zero())
      .scale(1 / localPoints.length)

    const points = [...localPoints].sort(
      (a, b) => Math.atan2(a.z - center.z, a.x - center.x) - Math.atan2(b.z - center.z, b.x - center.x)
    )

    const baseEdges = points
      .map((point, index) => buildLocalPerimeterEdge(point, points[(index + 1) % points.length], center))
      .filter((edge): edge is LocalPerimeterEdge => !!edge)

    if (baseEdges.length === 0) {
      return { center, points, edges: [] as LocalPerimeterEdge[] }
    }

    const mergeDotThreshold = Math.cos((18 * Math.PI) / 180)
    const mergedEdges: LocalPerimeterEdge[] = []
    let currentEdge = baseEdges[0]

    for (let index = 1; index < baseEdges.length; index++) {
      const nextEdge = baseEdges[index]
      if (Math.abs(Vector3.Dot(currentEdge.tangent, nextEdge.tangent)) >= mergeDotThreshold) {
        currentEdge =
          buildLocalPerimeterEdge(currentEdge.start, nextEdge.end, center) ?? currentEdge
      } else {
        mergedEdges.push(currentEdge)
        currentEdge = nextEdge
      }
    }
    mergedEdges.push(currentEdge)

    if (mergedEdges.length > 1) {
      const first = mergedEdges[0]
      const last = mergedEdges[mergedEdges.length - 1]
      if (Math.abs(Vector3.Dot(first.tangent, last.tangent)) >= mergeDotThreshold) {
        const wrapped = buildLocalPerimeterEdge(last.start, first.end, center)
        if (wrapped) {
          mergedEdges[0] = wrapped
          mergedEdges.pop()
        }
      }
    }

    return {
      center,
      points,
      edges: mergedEdges,
    }
  }

  const dedupeRuntimeAnchors = (anchors: RuntimeAnchor[]): RuntimeAnchor[] => {
    return anchors.filter(
      (anchor, index) =>
        !anchors.slice(0, index).some(existing => {
          const positionGap = Vector3.Distance(existing.localPosition, anchor.localPosition)
          const directionDot = Vector3.Dot(existing.localDirection, anchor.localDirection)
          return positionGap < 1 && directionDot > 0.95
        })
    )
  }

  const getRootLocalModelBounds = (root: TransformNode, scene: Scene) => {
    const visibleMeshes = getVisibleModelMeshes(root, scene)
    if (visibleMeshes.length === 0) return null

    root.computeWorldMatrix(true)
    const inverseRootMatrix = root.getWorldMatrix().clone()
    inverseRootMatrix.invert()

    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity

    visibleMeshes.forEach(mesh => {
      mesh.computeWorldMatrix(true)
      const positions = mesh.getVerticesData('position')
      if (!positions) return

      const worldMatrix = mesh.getWorldMatrix()
      for (let index = 0; index < positions.length; index += 3) {
        const worldPos = Vector3.TransformCoordinates(
          new Vector3(positions[index], positions[index + 1], positions[index + 2]),
          worldMatrix
        )
        const localPos = Vector3.TransformCoordinates(worldPos, inverseRootMatrix)
        minX = Math.min(minX, localPos.x)
        maxX = Math.max(maxX, localPos.x)
        minY = Math.min(minY, localPos.y)
        maxY = Math.max(maxY, localPos.y)
        minZ = Math.min(minZ, localPos.z)
        maxZ = Math.max(maxZ, localPos.z)
      }
    })

    if (!Number.isFinite(minX) || !Number.isFinite(minZ)) return null

    return {
      min: new Vector3(minX, minY, minZ),
      max: new Vector3(maxX, maxY, maxZ),
      center: new Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2),
      width: maxX - minX,
      depth: maxZ - minZ,
    }
  }

  const computeCenterRoleAnchor = (
    root: TransformNode,
    scene: Scene,
    id: string,
    role: AnchorRole,
    localDirection: Vector3
  ): RuntimeAnchor | null => {
    const bounds = getRootLocalModelBounds(root, scene)
    if (!bounds) return null

    const direction = new Vector3(localDirection.x, 0, localDirection.z)
    if (direction.lengthSquared() < 1e-6) return null
    direction.normalize()

    return {
      id,
      role,
      localPosition: new Vector3(bounds.center.x, 0, bounds.center.z),
      localDirection: direction,
    }
  }

  const computeLinearBoundsAnchors = (root: TransformNode, scene: Scene, role: AnchorRole) => {
    const bounds = getRootLocalModelBounds(root, scene)
    if (!bounds) return []

    const useXAxis = bounds.width >= bounds.depth
    const halfSpan = (useXAxis ? bounds.width : bounds.depth) / 2
    if (halfSpan <= 0.05) return []

    const inset = Math.min(0.12, halfSpan * 0.22)
    const offset = Math.max(0, halfSpan - inset)

    const leftPosition = useXAxis
      ? new Vector3(bounds.center.x - offset, 0, bounds.center.z)
      : new Vector3(bounds.center.x, 0, bounds.center.z - offset)
    const rightPosition = useXAxis
      ? new Vector3(bounds.center.x + offset, 0, bounds.center.z)
      : new Vector3(bounds.center.x, 0, bounds.center.z + offset)

    const leftDirection = useXAxis ? new Vector3(-1, 0, 0) : new Vector3(0, 0, -1)
    const rightDirection = useXAxis ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1)

    return dedupeRuntimeAnchors([
      { id: 'left', role, localPosition: leftPosition, localDirection: leftDirection },
      { id: 'right', role, localPosition: rightPosition, localDirection: rightDirection },
    ])
  }



  const computeBoundsExitDistanceXZ = (
    bounds: NonNullable<ReturnType<typeof getRootLocalModelBounds>>,
    origin: Vector3,
    direction: Vector3
  ): number | null => {
    let bestT = Infinity

    const axisDistances: [number, number, number, number][] = [
      [direction.x, origin.x, bounds.min.x, bounds.max.x],
      [direction.z, origin.z, bounds.min.z, bounds.max.z],
    ]

    axisDistances.forEach(([dir, pos, min, max]) => {
      if (Math.abs(dir) < 1e-6) return
      const boundary = dir > 0 ? max : min
      const t = (boundary - pos) / dir
      if (t >= 1e-5 && t < bestT) {
        bestT = t
      }
    })

    return Number.isFinite(bestT) ? bestT : null
  }

  const computePerimeterExitDistanceXZ = (
    root: TransformNode,
    scene: Scene,
    origin: Vector3,
    direction: Vector3
  ): number | null => {
    const { edges } = getMergedLocalPerimeterEdges(root, scene)
    if (edges.length === 0) return null

    const cross2D = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx
    let bestT = Infinity

    edges.forEach(edge => {
      const segX = edge.end.x - edge.start.x
      const segZ = edge.end.z - edge.start.z
      const denom = cross2D(direction.x, direction.z, segX, segZ)
      if (Math.abs(denom) < 1e-6) return

      const relX = edge.start.x - origin.x
      const relZ = edge.start.z - origin.z
      const t = cross2D(relX, relZ, segX, segZ) / denom
      const u = cross2D(relX, relZ, direction.x, direction.z) / denom

      if (t >= 1e-5 && u >= -1e-4 && u <= 1 + 1e-4 && t < bestT) {
        bestT = t
      }
    })

    return Number.isFinite(bestT) ? bestT : null
  }

  const computeAnchorSurfaceInset = (
    root: TransformNode,
    scene: Scene,
    modelId: number,
    anchor: RuntimeAnchor
  ): number => {
    if (anchor.role !== 'seat-side' || !QUILL_DYNAMIC_CLEARANCE_MODEL_IDS.has(modelId)) {
      return 0
    }

    const direction = new Vector3(anchor.localDirection.x, 0, anchor.localDirection.z)
    if (direction.lengthSquared() < 1e-6) return 0
    direction.normalize()

    const bounds = getRootLocalModelBounds(root, scene)
    if (!bounds) return 0

    const perimeterInset = computePerimeterExitDistanceXZ(root, scene, anchor.localPosition, direction)
    const boundsInset = computeBoundsExitDistanceXZ(bounds, anchor.localPosition, direction)
    const rawInset = perimeterInset ?? boundsInset ?? 0
    const maxInset = Math.max(bounds.width, bounds.depth) * 0.5

    return Math.max(0, Math.min(rawInset, maxInset))
  }

  const applyAnchorSurfaceInsets = (
    root: TransformNode,
    scene: Scene,
    modelId: number,
    anchors: RuntimeAnchor[]
  ): RuntimeAnchor[] =>
    anchors.map(anchor => ({
      ...anchor,
      surfaceInset: computeAnchorSurfaceInset(root, scene, modelId, anchor),
    }))

  type PreferredPerimeterAnchorProfile = {
    id: string
    role: AnchorRole
    preferredDirection: Vector3
    side?: 'min-x' | 'max-x'
    minDirectionDot?: number
    minLengthRatio?: number
    requireForwardHalf?: boolean
  }

  const computePreferredPerimeterAnchors = (
    root: TransformNode,
    scene: Scene,
    profiles: PreferredPerimeterAnchorProfile[]
  ): RuntimeAnchor[] => {
    if (profiles.length === 0) return []

    const bounds = getRootLocalModelBounds(root, scene)
    const { center, edges } = getMergedLocalPerimeterEdges(root, scene)
    if (!bounds || !center || edges.length === 0) return []
    const _debugModelId = (root as any).metadata?.modelId as number | undefined
    if (_debugModelId === 101 || _debugModelId === 108) {
      console.log('[PERIM DEBUG] modelId=' + _debugModelId + ' bounds w=' + bounds.width.toFixed(3) + ' d=' + bounds.depth.toFixed(3) + ' center=(' + bounds.center.x.toFixed(3) + ',' + bounds.center.z.toFixed(3) + ')')
      console.log('[PERIM DEBUG] edges=' + JSON.stringify(edges.map((e, i) => ({ i, len: +e.length.toFixed(3), mid: '(' + e.midpoint.x.toFixed(3) + ',' + e.midpoint.z.toFixed(3) + ')', norm: '(' + e.normal.x.toFixed(3) + ',' + e.normal.z.toFixed(3) + ')' }))))
    }

    const spanX = Math.max(bounds.width, 0.001)
    const spanZ = Math.max(bounds.depth, 0.001)
    const maxSpan = Math.max(spanX, spanZ)
    const usedEdgeIndexes = new Set<number>()
    const anchors: RuntimeAnchor[] = []

    for (const profile of profiles) {
      const preferredDirection = new Vector3(
        profile.preferredDirection.x,
        0,
        profile.preferredDirection.z
      )
      if (preferredDirection.lengthSquared() < 1e-6) continue
      preferredDirection.normalize()

      let bestEdgeIndex = -1
      let bestScore = -Infinity

      edges.forEach((edge, edgeIndex) => {
        if (usedEdgeIndexes.has(edgeIndex)) return

        const directionDot = Vector3.Dot(edge.normal, preferredDirection)
        if (directionDot < (profile.minDirectionDot ?? -1)) return

        const lengthRatio = edge.length / maxSpan
        if (lengthRatio < (profile.minLengthRatio ?? 0)) return

        if (profile.side === 'min-x' && edge.midpoint.x >= center.x) return
        if (profile.side === 'max-x' && edge.midpoint.x <= center.x) return
        if (profile.requireForwardHalf && edge.midpoint.z <= center.z) return

        const sideBias =
          profile.side === 'min-x'
            ? (center.x - edge.midpoint.x) / spanX
            : profile.side === 'max-x'
              ? (edge.midpoint.x - center.x) / spanX
              : 0
        const forwardBias = profile.requireForwardHalf
          ? Math.max(0, edge.midpoint.z - center.z) / spanZ
          : 0
        const score = directionDot * 100 + lengthRatio * 20 + sideBias * 8 + forwardBias * 6

        if (score > bestScore) {
          bestScore = score
          bestEdgeIndex = edgeIndex
        }
      })

      if (bestEdgeIndex >= 0) {
        const bestEdge = edges[bestEdgeIndex]
        usedEdgeIndexes.add(bestEdgeIndex)
        anchors.push({
          id: profile.id,
          role: profile.role,
          localPosition: bestEdge.midpoint.clone(),
          localDirection: bestEdge.normal.clone(),
        })
      }
    }

    return dedupeRuntimeAnchors(anchors)
  }

  /**
   * Project seat-side anchor positions outward to the OBB floor boundary.
   * Convex hull edge midpoints for L-shaped / wedge models can be
   * significantly inside the actual connection surface. This function
   * casts a ray from the anchor position along its outward normal
   * and moves the position to the OBB floor-polygon boundary.
   */
  const projectAnchorsToOBBBoundary = (
    root: TransformNode,
    scene: Scene,
    anchors: RuntimeAnchor[]
  ): RuntimeAnchor[] => {
    const obb = getOBBData(root, scene)
    if (!obb) return anchors

    // Get floor corners in root-local space
    root.computeWorldMatrix(true)
    const invRoot = root.getWorldMatrix().clone().invert()
    const localCorners = obb.corners.slice(0, 4).map(c => {
      const lc = Vector3.TransformCoordinates(c, invRoot)
      return { x: lc.x, z: lc.z }
    })

    // Build OBB floor edges (4 edges from 4 corners)
    const obbEdges: { ax: number; az: number; bx: number; bz: number; nx: number; nz: number }[] = []
    for (let i = 0; i < localCorners.length; i++) {
      const a = localCorners[i]
      const b = localCorners[(i + 1) % localCorners.length]
      const dx = b.x - a.x
      const dz = b.z - a.z
      const len = Math.hypot(dx, dz)
      if (len < 0.001) continue
      // Outward normal (assuming counter-clockwise winding; we'll check later)
      obbEdges.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, nx: -dz / len, nz: dx / len })
    }

    return anchors.map(anchor => {
      if (anchor.role !== 'seat-side') return anchor

      const dirX = anchor.localDirection.x
      const dirZ = anchor.localDirection.z
      const dirLen = Math.hypot(dirX, dirZ)
      if (dirLen < 0.001) return anchor
      const ndx = dirX / dirLen
      const ndz = dirZ / dirLen

      const ox = anchor.localPosition.x
      const oz = anchor.localPosition.z

      // Ray-cast from anchor position along normal, find intersection with OBB floor edges
      let bestT = Infinity
      let bestHitX = ox
      let bestHitZ = oz

      for (const edge of obbEdges) {
        // Ray: P = (ox, oz) + t * (ndx, ndz)
        // Edge: Q = (ax, az) + s * (bx-ax, bz-az)
        const edx = edge.bx - edge.ax
        const edz = edge.bz - edge.az
        const denom = ndx * edz - ndz * edx
        if (Math.abs(denom) < 1e-8) continue

        const t = ((edge.ax - ox) * edz - (edge.az - oz) * edx) / denom
        const s = ((edge.ax - ox) * ndz - (edge.az - oz) * ndx) / denom

        if (t > 0.001 && s >= -0.01 && s <= 1.01 && t < bestT) {
          bestT = t
          bestHitX = ox + t * ndx
          bestHitZ = oz + t * ndz
        }
      }

      if (bestT < Infinity) {
        return {
          ...anchor,
          localPosition: new Vector3(bestHitX, anchor.localPosition.y, bestHitZ),
        }
      }
      return anchor
    })
  }

  const pickAnchorIds = (anchors: RuntimeAnchor[], ids: ('left' | 'right')[]) => {
    const byId = new Map(anchors.map(anchor => [anchor.id, anchor] as const))
    return ids.map(id => byId.get(id)).filter((anchor): anchor is RuntimeAnchor => !!anchor)
  }

  const applyAnchorPositionOffsets = (modelId: number, anchors: RuntimeAnchor[]): RuntimeAnchor[] => {
    const offsetByAnchorId = QUILL_SEAM_ANCHOR_OFFSETS.get(modelId)
    if (!offsetByAnchorId) return anchors

    return anchors.map(anchor => {
      const offset = offsetByAnchorId[anchor.id]
      if (!offset || anchor.role !== 'seat-side') return anchor

      const direction = anchor.localDirection.clone()
      direction.y = 0
      if (direction.lengthSquared() < 1e-6) return anchor
      direction.normalize().scaleInPlace(offset)

      return {
        ...anchor,
        localPosition: anchor.localPosition.add(direction),
      }
    })
  }

  const computeQuillLinearSeamAnchors = (
    root: TransformNode,
    scene: Scene,
    sides: ('left' | 'right')[]
  ): RuntimeAnchor[] => {
    const preferredAnchors = computePreferredPerimeterAnchors(
      root,
      scene,
      sides.map(side => ({
        id: side,
        role: 'seat-side' as const,
        preferredDirection: side === 'left' ? new Vector3(-1, 0, 0) : new Vector3(1, 0, 0),
        side: side === 'left' ? 'min-x' : 'max-x',
        minDirectionDot: 0.72,
        minLengthRatio: 0.35,
      }))
    )

    const fallbackAnchors = pickAnchorIds(computeLinearBoundsAnchors(root, scene, 'seat-side'), sides)
    const mergedById = new Map<string, RuntimeAnchor>()
    fallbackAnchors.forEach(anchor => mergedById.set(anchor.id, anchor))
    preferredAnchors.forEach(anchor => mergedById.set(anchor.id, anchor))
    return sides
      .map(side => mergedById.get(side))
      .filter((anchor): anchor is RuntimeAnchor => !!anchor)
  }

  const computeQuillCornerSeamAnchors = (
    root: TransformNode,
    scene: Scene
  ): RuntimeAnchor[] => {
    return computeWedgePerimeterAnchors(root, scene, 'seat-side')
  }

  const inferSemanticAnchors = (
    root: TransformNode,
    scene: Scene,
    modelId: number
  ): RuntimeAnchor[] => {
    const name = getProductNameLower(modelId)
    if (!name) return []

    if (TABLE_CENTER_ATTACH_MODEL_IDS.has(modelId) || name.includes('table')) {
      const attachAnchor = computeCenterRoleAnchor(
        root,
        scene,
        'attach',
        'table-center',
        new Vector3(0, 0, -1)
      )
      return attachAnchor ? [attachAnchor] : []
    }

    if (TABLE_CENTER_PROVIDER_MODEL_IDS.has(modelId)) {
      const sideAnchors = QUILL_CORNER_MODEL_IDS.has(modelId)
        ? computeQuillCornerSeamAnchors(root, scene)
        : computeWedgePerimeterAnchors(root, scene, 'seat-side')
      const providerAnchor = computeCenterRoleAnchor(
        root,
        scene,
        'table',
        'table-center',
        new Vector3(0, 0, 1)
      )
      return dedupeRuntimeAnchors([...sideAnchors, ...(providerAnchor ? [providerAnchor] : [])])
    }

    const quillSides = QUILL_LINEAR_ANCHOR_SIDES.get(modelId)
    if (quillSides) {
      return computeQuillLinearSeamAnchors(root, scene, quillSides)
    }

    if (QUILL_CORNER_MODEL_IDS.has(modelId)) {
      return computeQuillCornerSeamAnchors(root, scene)
    }

    const usesPerimeterSides =
      name.includes(' left') ||
      name.includes(' right') ||
      name.includes('90deg') ||
      name.includes('full left') ||
      name.includes('full right') ||
      name.includes('qvr')

    if (usesPerimeterSides) {
      return computeWedgePerimeterAnchors(root, scene, 'seat-side')
    }

    if (
      name.includes('seat') ||
      name.includes('bench') ||
      name.includes('console') ||
      name.includes('booth')
    ) {
      return computeLinearBoundsAnchors(root, scene, 'seat-side')
    }

    return []
  }

  const computeWedgePerimeterAnchors = (
    root: TransformNode,
    scene: Scene,
    role: AnchorRole
  ): RuntimeAnchor[] => {
    const bounds = getRootLocalModelBounds(root, scene)
    const { center, edges } = getMergedLocalPerimeterEdges(root, scene)
    if (!bounds || !center || edges.length === 0) return []

    const minUsefulLength = Math.max(Math.min(bounds.width, bounds.depth) * 0.18, 0.08)
    const minForwardZ = center.z - bounds.depth * 0.18

    const edgeScore = (edge: LocalPerimeterEdge) =>
      edge.length * 10 + Math.abs(edge.normal.x) * 4 + Math.max(0, edge.midpoint.z - center.z) * 2

    const candidateEdges = edges.filter(
      edge =>
        edge.length >= minUsefulLength &&
        Math.abs(edge.normal.x) > 0.2 &&
        edge.midpoint.z >= minForwardZ
    )

    const leftEdge = [...candidateEdges]
      .filter(edge => edge.midpoint.x < center.x)
      .sort((a, b) => edgeScore(b) - edgeScore(a))[0]
    const rightEdge = [...candidateEdges]
      .filter(edge => edge.midpoint.x > center.x)
      .sort((a, b) => edgeScore(b) - edgeScore(a))[0]

    const selectedEdges = [leftEdge, rightEdge].filter((edge): edge is LocalPerimeterEdge => !!edge)
    if (selectedEdges.length < 2) {
      edges
        .slice()
        .sort((a, b) => edgeScore(b) - edgeScore(a))
        .forEach(edge => {
          const sharesDirection = selectedEdges.some(
            selected => Math.abs(Vector3.Dot(selected.tangent, edge.tangent)) > 0.9
          )
          if (sharesDirection) return
          selectedEdges.push(edge)
        })
    }

    if (selectedEdges.length < 2) return []

    const edge0 = selectedEdges[0]
    const edge1 = selectedEdges[1]

    // Find the center of the arc by intersecting the two radial connection faces
    // The connection faces are segments (start->end). Their lines intersect at the arc center.
    const cross2D = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx
    const dir0x = edge0.end.x - edge0.start.x
    const dir0z = edge0.end.z - edge0.start.z
    const dir1x = edge1.end.x - edge1.start.x
    const dir1z = edge1.end.z - edge1.start.z

    const denom = cross2D(dir0x, dir0z, dir1x, dir1z)
    let arcCenter = center
    if (Math.abs(denom) > 1e-6) {
      const relX = edge1.start.x - edge0.start.x
      const relZ = edge1.start.z - edge0.start.z
      const t = cross2D(relX, relZ, dir1x, dir1z) / denom
      arcCenter = new Vector3(edge0.start.x + t * dir0x, 0, edge0.start.z + t * dir0z)
    }

    return dedupeRuntimeAnchors(
      selectedEdges.slice(0, 2).map((edge, index) => {
        // Use the outer corner (furthest from arc center) instead of the midpoint.
        // This ensures wedges with different depths align their backrests (outer curve) flush.
        const distStart = Vector3.DistanceSquared(edge.start, arcCenter)
        const distEnd = Vector3.DistanceSquared(edge.end, arcCenter)
        const outerCorner = distStart > distEnd ? edge.start : edge.end

        return {
          id: `anchor_${index}`,
          role,
          localPosition: outerCorner.clone(),
          localDirection: edge.normal.clone(),
        }
      })
    )
  }

  const computeCornerPerimeterAnchors = (
    root: TransformNode,
    scene: Scene,
    role: AnchorRole
  ): RuntimeAnchor[] => {
    const { points, edges } = getMergedLocalPerimeterEdges(root, scene)
    if (points.length < 3 || edges.length === 0) return []

    const concaveCorner = findConcaveCornerLocal(points)
    if (!concaveCorner) return []

    let minX = Infinity
    let maxX = -Infinity
    let minZ = Infinity
    let maxZ = -Infinity
    points.forEach(point => {
      minX = Math.min(minX, point.x)
      maxX = Math.max(maxX, point.x)
      minZ = Math.min(minZ, point.z)
      maxZ = Math.max(maxZ, point.z)
    })

    const cornerTolerance = Math.max(Math.min(maxX - minX, maxZ - minZ) * 0.12, 4)

    const rankedEdges = edges
      .map(edge => {
        const cornerDistance = Math.min(
          Vector3.Distance(edge.start, concaveCorner),
          Vector3.Distance(edge.end, concaveCorner)
        )
        return {
          edge,
          score: edge.length * 5 - cornerDistance * 1.2,
          cornerDistance,
        }
      })
      .filter(candidate => candidate.cornerDistance <= cornerTolerance * 2)
      .sort((a, b) => b.score - a.score)

    const selectedEdges: LocalPerimeterEdge[] = []
    for (const candidate of rankedEdges) {
      const sharesDirection = selectedEdges.some(
        edge => Math.abs(Vector3.Dot(edge.tangent, candidate.edge.tangent)) > 0.82
      )
      if (sharesDirection) continue
      selectedEdges.push(candidate.edge)
      if (selectedEdges.length === 2) break
    }

    if (selectedEdges.length < 2) {
      edges
        .slice()
        .sort((a, b) => b.length - a.length)
        .forEach(edge => {
          const sharesDirection = selectedEdges.some(
            selected => Math.abs(Vector3.Dot(selected.tangent, edge.tangent)) > 0.82
          )
          if (sharesDirection) return
          selectedEdges.push(edge)
        })
    }

    return dedupeRuntimeAnchors(
      selectedEdges.slice(0, 2).map((edge, index) => ({
        id: `anchor_${index}`,
        role,
        localPosition: edge.midpoint.clone(),
        localDirection: edge.normal.clone(),
      }))
    )
  }

  const clusterPointsXZ = (points: Vector3[], radius: number): Vector3[][] => {
    const clusters: Vector3[][] = []
    const assigned = new Set<number>()

    for (let index = 0; index < points.length; index++) {
      if (assigned.has(index)) continue

      const cluster: Vector3[] = [points[index]]
      assigned.add(index)
      const queue = [index]

      while (queue.length > 0) {
        const currentIndex = queue.shift()
        if (currentIndex === undefined) continue

        for (let otherIndex = 0; otherIndex < points.length; otherIndex++) {
          if (assigned.has(otherIndex)) continue
          const dx = points[currentIndex].x - points[otherIndex].x
          const dz = points[currentIndex].z - points[otherIndex].z
          if (Math.hypot(dx, dz) <= radius) {
            cluster.push(points[otherIndex])
            assigned.add(otherIndex)
            queue.push(otherIndex)
          }
        }
      }

      clusters.push(cluster)
    }

    return clusters
  }

  // ========================================================================
  // ANCHOR SYSTEM: Compute, store, snap, and recompute anchor connections
  // ========================================================================

  /**
   * Compute RuntimeAnchors for a model from its connection-face meshes or
   * procedural perimeter analysis. Local anchor frames are derived in root-local
   * space so this remains valid even after the model has moved or rotated.
   */
  const computeModelAnchors = (
    root: TransformNode,
    scene: Scene,
    modelId: number
  ): RuntimeAnchor[] => {
    if (!isModularModel(modelId)) return []

    const config = ANCHOR_MESH_CONFIG.get(modelId)
    let computedAnchors: RuntimeAnchor[] = []

    const meshNames = config?.meshNames
    if (config && meshNames && meshNames.length > 0) {
      const meshes = scene.meshes.filter(
        m =>
          (m.parent === root || m.parent?.parent === root) &&
          m.isVisible &&
          meshNames.some(name => m.name === name)
      ) as Mesh[]

      if (meshes.length > 0) {
        root.computeWorldMatrix(true)
        const inverseRootMatrix = root.getWorldMatrix().clone()
        inverseRootMatrix.invert()

        // Compute model center in XZ from ALL visible meshes (for outward normal direction)
        const allVisible = getVisibleModelMeshes(root, scene)
        let mMinX = Infinity,
          mMaxX = -Infinity,
          mMinZ = Infinity,
          mMaxZ = -Infinity
        for (const m of allVisible) {
          m.computeWorldMatrix(true)
          const positions = m.getVerticesData('position')
          if (!positions) continue
          const worldMatrix = m.getWorldMatrix()
          for (let i = 0; i < positions.length; i += 3) {
            const worldPos = Vector3.TransformCoordinates(
              new Vector3(positions[i], positions[i + 1], positions[i + 2]),
              worldMatrix
            )
            const rootLocalPos = Vector3.TransformCoordinates(worldPos, inverseRootMatrix)
            if (rootLocalPos.x < mMinX) mMinX = rootLocalPos.x
            if (rootLocalPos.x > mMaxX) mMaxX = rootLocalPos.x
            if (rootLocalPos.z < mMinZ) mMinZ = rootLocalPos.z
            if (rootLocalPos.z > mMaxZ) mMaxZ = rootLocalPos.z
          }
        }

        if (Number.isFinite(mMinX) && Number.isFinite(mMinZ)) {
          const modelCenter = new Vector3((mMinX + mMaxX) / 2, 0, (mMinZ + mMaxZ) / 2)

          // Collect all connection-face vertices in root-local space.
          const allVerts: Vector3[] = []
          for (const mesh of meshes) {
            mesh.computeWorldMatrix(true)
            const positions = mesh.getVerticesData('position')
            if (!positions) continue
            const wm = mesh.getWorldMatrix()
            for (let i = 0; i < positions.length; i += 3) {
              const wp = Vector3.TransformCoordinates(
                new Vector3(positions[i], positions[i + 1], positions[i + 2]),
                wm
              )
              const rootLocalPos = Vector3.TransformCoordinates(wp, inverseRootMatrix)
              allVerts.push(new Vector3(rootLocalPos.x, 0, rootLocalPos.z))
            }
          }

          if (allVerts.length >= 3) {
            // Cluster vertices by XZ proximity to find separate connection faces
            // (e.g., Solid9 may be one mesh with left+right disjoint parts, or two separate meshes)
            const clusters = clusterPointsXZ(allVerts, 0.25)

            const anchors: RuntimeAnchor[] = []
            let anchorIdx = 0

            for (const cluster of clusters) {
              if (cluster.length < 3) continue

              // Centroid
              const cx = cluster.reduce((s, p) => s + p.x, 0) / cluster.length
              const cz = cluster.reduce((s, p) => s + p.z, 0) / cluster.length
              const center = new Vector3(cx, 0, cz)

              // Face edge direction: between two most distant points in XZ
              let maxD = 0,
                bp1 = cluster[0],
                bp2 = cluster[1]
              for (let i = 0; i < cluster.length; i++) {
                for (let j = i + 1; j < cluster.length; j++) {
                  const d = Vector3.Distance(cluster[i], cluster[j])
                  if (d > maxD) {
                    maxD = d
                    bp1 = cluster[i]
                    bp2 = cluster[j]
                  }
                }
              }
              if (maxD < 0.01) continue

              const edgeDir = bp2.subtract(bp1).normalize()
              // Normal = perpendicular to edge in XZ
              let normal = new Vector3(-edgeDir.z, 0, edgeDir.x)
              // Ensure outward (pointing away from model center)
              if (Vector3.Dot(normal, center.subtract(modelCenter)) < 0) {
                normal = normal.scale(-1)
              }

              anchors.push({
                id: `anchor_${anchorIdx++}`,
                role: config.role,
                localPosition: center,
                localDirection: normal,
              })
            }

            const dedupedAnchors = dedupeRuntimeAnchors(anchors)
            if (dedupedAnchors.length > 0) {
              computedAnchors = dedupedAnchors
            }
          }
        }
      }
    }

    if (computedAnchors.length === 0 && config?.strategy === 'corner-perimeter') {
      computedAnchors = computeCornerPerimeterAnchors(root, scene, config.role)
    }

    if (computedAnchors.length === 0 && config?.strategy === 'wedge-perimeter') {
      computedAnchors = computeWedgePerimeterAnchors(root, scene, config.role)
    }

    const needsSemanticFallback =
      computedAnchors.length === 0 ||
      TABLE_CENTER_PROVIDER_MODEL_IDS.has(modelId) ||
      TABLE_CENTER_ATTACH_MODEL_IDS.has(modelId)
    const semanticAnchors = needsSemanticFallback
      ? inferSemanticAnchors(root, scene, modelId)
      : []
    const finalAnchors = applyAnchorSurfaceInsets(
      root,
      scene,
      modelId,
      applyAnchorPositionOffsets(
        modelId,
        dedupeRuntimeAnchors([...computedAnchors, ...semanticAnchors])
      )
    )
    console.log('[ANCHOR DEBUG] modelId=' + modelId + ' anchors=' + JSON.stringify(finalAnchors.map(a => ({ id: a.id, role: a.role, pos: '(' + a.localPosition.x.toFixed(3) + ',' + a.localPosition.z.toFixed(3) + ')', dir: '(' + a.localDirection.x.toFixed(3) + ',' + a.localDirection.z.toFixed(3) + ')' }))))
    return finalAnchors
  }

  /**
   * Get the world-space position and direction of an anchor given the model's
   * current rotation.y and position.
   */
  const getAnchorWorldTransform = (
    anchor: RuntimeAnchor,
    modelPos: Vector3,
    modelRotY: number
  ): { position: Vector3; direction: Vector3 } => {
    const worldPos = modelPos.add(rotateAroundY(anchor.localPosition, modelRotY))
    const worldDir = rotateAroundY(anchor.localDirection, modelRotY)
    return {
      position: new Vector3(worldPos.x, 0, worldPos.z),
      direction: new Vector3(worldDir.x, 0, worldDir.z),
    }
  }

  /**
   * Find the best compatible anchor pair between a new model and all existing models.
   * Returns null if no compatible pair found within maxDist.
   */
  const findBestAnchorMatch = (
    newInstanceId: string,
    newAnchors: RuntimeAnchor[],
    newModelPos: Vector3,
    newModelRotY: number,
    maxDist: number
  ): {
    newAnchor: RuntimeAnchor
    existAnchor: RuntimeAnchor
    existInstanceId: string
    existPos: Vector3
    existRotY: number
    distance: number
  } | null => {
    let best: ReturnType<typeof findBestAnchorMatch> = null

    for (const [existId, existData] of anchorDataRef.current) {
      if (existId === newInstanceId) continue

      // Check which of this instance's anchors are already occupied
      const occupiedAnchors = new Set(
        anchorConnectionsRef.current
          .filter(c => c.fromInstanceId === existId || c.toInstanceId === existId)
          .flatMap(c => {
            const ids: string[] = []
            if (c.fromInstanceId === existId) ids.push(c.fromAnchorId)
            if (c.toInstanceId === existId) ids.push(c.toAnchorId)
            return ids
          })
      )

      const existModel = placedModelsRef.current.find(m => m.id === existId)
      if (!existModel) continue
      const existPos = existModel.rootNode.position
      const existRotY = existModel.rootNode.rotation.y

      for (const ea of existData.anchors) {
        if (occupiedAnchors.has(ea.id)) continue

        // Check role compatibility
        for (const na of newAnchors) {
          const compatRoles = ANCHOR_ROLE_COMPAT[na.role]
          if (!compatRoles || !compatRoles.includes(ea.role)) continue

          // Tables must snap to the canonical corner-seat frame only.
          if (na.role === 'table-center' && !TABLE_CENTER_PROVIDER_MODEL_IDS.has(existData.modelId)) {
            continue
          }

          const eWorld = getAnchorWorldTransform(ea, existPos, existRotY)
          const nWorld = getAnchorWorldTransform(na, newModelPos, newModelRotY)
          const rawDist = Vector3.Distance(eWorld.position, nWorld.position)
          // Account for surface insets: anchors are at edge midpoints inside the model,
          // so the effective snap distance should subtract the inset distances.
          const totalInset = (ea.surfaceInset ?? 0) + (na.surfaceInset ?? 0)
          const dist = Math.max(0, rawDist - totalInset)

          if (dist < maxDist && (!best || dist < best.distance)) {
            best = {
              newAnchor: na,
              existAnchor: ea,
              existInstanceId: existId,
              existPos,
              existRotY,
              distance: dist,
            }
          }
        }
      }
    }

    return best
  }

  /**
   * Compute the exact rotation.y and position for model B so that its anchor
   * aligns face-to-face with model A's anchor. Deterministic, no drift.
   *
   * rotation: B.rotation.y = anchorB.localAngle - (existAnchorWorldAngle + π)
   * position: B.position = existAnchorWorldPos - rotateY(anchorB.localPos, B.rotation.y)
   */
  const computeAnchorSnapTransform = (
    newAnchor: RuntimeAnchor,
    existAnchor: RuntimeAnchor,
    existModelPos: Vector3,
    existModelRotY: number,
    newModelId?: number,
    existModelId?: number
  ): { position: Vector3; rotationY: number } => {
    // Existing anchor in world space
    const eWorld = getAnchorWorldTransform(existAnchor, existModelPos, existModelRotY)

    // Target: new anchor's world direction must equal -eWorld.direction (face-to-face)
    const targetAngle = Math.atan2(-eWorld.direction.z, -eWorld.direction.x)
    const localAngle = Math.atan2(newAnchor.localDirection.z, newAnchor.localDirection.x)

    // In Babylon.js: worldAngle = localAngle - rotation.y
    // So: rotation.y = localAngle - targetAngle
    let rotY = localAngle - targetAngle
    // Normalize to [-π, π]
    while (rotY > Math.PI) rotY -= 2 * Math.PI
    while (rotY < -Math.PI) rotY += 2 * Math.PI

    // Position: anchor world pos = modelPos + rotateY(anchor.localPos, rotY)
    // We want anchor world pos = eWorld.position
    // So: modelPos = eWorld.position - rotateY(anchor.localPos, rotY)
    const rotatedLocal = rotateAroundY(newAnchor.localPosition, rotY)
    const position = new Vector3(
      eWorld.position.x - rotatedLocal.x,
      0, // Y handled separately by ensureModelOnGround
      eWorld.position.z - rotatedLocal.z
    )

    const pairOffsetDistance =
      typeof newModelId === 'number' && typeof existModelId === 'number'
        ? QUILL_PAIR_SNAP_OFFSETS.get(`${newModelId}:${existModelId}`) || 0
        : 0

    const isConsole45Seat90Pair =
      (newModelId === 101 && existModelId === 108) || (newModelId === 108 && existModelId === 101)
    const measuredSeamClearance =
      isConsole45Seat90Pair
        ? Math.max(0, existAnchor.surfaceInset ?? 0) + Math.max(0, newAnchor.surfaceInset ?? 0)
        : 0
    const seamSeparation = measuredSeamClearance + pairOffsetDistance

    if (seamSeparation > 0) {
      const seamDirection = new Vector3(eWorld.direction.x, 0, eWorld.direction.z)
      if (seamDirection.lengthSquared() > 1e-6) {
        seamDirection.normalize()
        position.addInPlace(seamDirection.scale(seamSeparation))
      }
    }

    return { position, rotationY: rotY }
  }

  /**
   * Register an anchor connection in the graph.
   */
  const addAnchorConnection = (
    fromInstanceId: string,
    fromAnchorId: string,
    toInstanceId: string,
    toAnchorId: string
  ) => {
    // Remove any existing connection on either anchor
    anchorConnectionsRef.current = anchorConnectionsRef.current.filter(
      c =>
        !(c.fromInstanceId === fromInstanceId && c.fromAnchorId === fromAnchorId) &&
        !(c.toInstanceId === toInstanceId && c.toAnchorId === toAnchorId) &&
        !(c.fromInstanceId === toInstanceId && c.fromAnchorId === toAnchorId) &&
        !(c.toInstanceId === fromInstanceId && c.toAnchorId === fromAnchorId)
    )
    anchorConnectionsRef.current.push({
      fromInstanceId,
      fromAnchorId,
      toInstanceId,
      toAnchorId,
    })
  }

  /**
   * Remove all anchor connections for a given instance (when deleting a model).
   */
  const removeInstanceAnchors = (instanceId: string) => {
    anchorDataRef.current.delete(instanceId)
    anchorConnectionsRef.current = anchorConnectionsRef.current.filter(
      c => c.fromInstanceId !== instanceId && c.toInstanceId !== instanceId
    )
  }

  const detachAnchorConnectionsForInstances = (instanceIds: string[]) => {
    if (instanceIds.length === 0) return
    const instanceIdSet = new Set(instanceIds)
    anchorConnectionsRef.current = anchorConnectionsRef.current.filter(
      c => !instanceIdSet.has(c.fromInstanceId) && !instanceIdSet.has(c.toInstanceId)
    )
  }

  const ensureInstanceAnchorData = (
    root: TransformNode,
    scene: Scene
  ): InstanceAnchorData | null => {
    const instanceId = root.name
    const placedModel = placedModelsRef.current.find(model => model.id === instanceId)
    if (!placedModel) return null
    if (!isModularModel(placedModel.modelId)) {
      anchorDataRef.current.delete(instanceId)
      anchorConnectionsRef.current = anchorConnectionsRef.current.filter(
        connection =>
          connection.fromInstanceId !== instanceId && connection.toInstanceId !== instanceId
      )
      return null
    }

    const existing = anchorDataRef.current.get(instanceId)
    if (existing && existing.anchors.length > 0) {
      return existing
    }

    const anchors = computeModelAnchors(root, scene, placedModel.modelId)
    if (anchors.length === 0) return null

    const anchorData = {
      instanceId,
      modelId: placedModel.modelId,
      anchors,
      isRoot: isReferenceRootModel(placedModel.modelId),
    }
    anchorDataRef.current.set(instanceId, anchorData)
    return anchorData
  }

  const tryRuntimeAnchorSnap = (
    root: TransformNode,
    scene: Scene,
    maxDist: number
  ): {
    position: Vector3
    rotationY: number
    match: NonNullable<ReturnType<typeof findBestAnchorMatch>>
  } | null => {
    const anchorData = ensureInstanceAnchorData(root, scene)
    if (!anchorData) return null

    placedModelsRef.current.forEach(model => {
      ensureInstanceAnchorData(model.rootNode, scene)
    })

    const match = findBestAnchorMatch(
      root.name,
      anchorData.anchors,
      root.position.clone(),
      root.rotation.y,
      maxDist
    )
    if (!match) return null

    const snap = computeAnchorSnapTransform(
      match.newAnchor,
      match.existAnchor,
      match.existPos,
      match.existRotY,
      anchorData.modelId,
      anchorDataRef.current.get(match.existInstanceId)?.modelId
    )

    return {
      position: snap.position,
      rotationY: snap.rotationY,
      match,
    }
  }

  /**
   * Recompute the entire connection chain from root nodes outward.
   * This eliminates cumulative drift by computing each transform directly
   * from the root, not incrementally from the previous piece.
   */
  const recomputeConnectionChain = (scene: Scene) => {
    const connections = anchorConnectionsRef.current
    if (connections.length === 0) return

    // Build adjacency graph
    const adj = new Map<string, { neighborId: string; myAnchorId: string; theirAnchorId: string }[]>()
    for (const c of connections) {
      if (!adj.has(c.fromInstanceId)) adj.set(c.fromInstanceId, [])
      if (!adj.has(c.toInstanceId)) adj.set(c.toInstanceId, [])
      adj.get(c.fromInstanceId)!.push({
        neighborId: c.toInstanceId,
        myAnchorId: c.fromAnchorId,
        theirAnchorId: c.toAnchorId,
      })
      adj.get(c.toInstanceId)!.push({
        neighborId: c.fromInstanceId,
        myAnchorId: c.toAnchorId,
        theirAnchorId: c.fromAnchorId,
      })
    }

    // Find root nodes (corners/consoles) or pick the first connected node
    const roots: string[] = []
    for (const id of adj.keys()) {
      const data = anchorDataRef.current.get(id)
      if (data?.isRoot) roots.push(id)
    }
    if (roots.length === 0 && adj.size > 0) {
      roots.push(adj.keys().next().value!)
    }

    // BFS from each root, computing exact transforms
    const visited = new Set<string>()

    for (const rootId of roots) {
      if (visited.has(rootId)) continue
      visited.add(rootId)

      const queue = [rootId]
      while (queue.length > 0) {
        const currentId = queue.shift()!
        const currentModel = placedModelsRef.current.find(m => m.id === currentId)
        const currentAnchors = anchorDataRef.current.get(currentId)
        if (!currentModel || !currentAnchors) continue

        const neighbors = adj.get(currentId) || []
        for (const neighbor of neighbors) {
          if (visited.has(neighbor.neighborId)) continue
          visited.add(neighbor.neighborId)

          const neighborModel = placedModelsRef.current.find(m => m.id === neighbor.neighborId)
          const neighborAnchors = anchorDataRef.current.get(neighbor.neighborId)
          if (!neighborModel || !neighborAnchors) continue

          const myAnchor = currentAnchors.anchors.find(a => a.id === neighbor.myAnchorId)
          const theirAnchor = neighborAnchors.anchors.find(a => a.id === neighbor.theirAnchorId)
          if (!myAnchor || !theirAnchor) continue

          // Compute exact transform for the neighbor relative to current
          const { position, rotationY } = computeAnchorSnapTransform(
            theirAnchor,
            myAnchor,
            currentModel.rootNode.position,
            currentModel.rootNode.rotation.y,
            neighborModel.modelId,
            currentModel.modelId
          )

          neighborModel.rootNode.rotation.y = rotationY
          neighborModel.rootNode.position.x = position.x
          neighborModel.rootNode.position.z = position.z

          // Refresh world matrices
          neighborModel.rootNode.computeWorldMatrix(true)
          neighborModel.meshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          ensureModelOnGround(neighborModel.rootNode, scene)
          updatePlacedModelBounds(neighborModel.rootNode)

          queue.push(neighbor.neighborId)
        }
      }
    }
  }

  // ============================================================
  // ROTATION SNAPPING SYSTEM
  // ============================================================

  // Standard snap angles in degrees (0°, 45°, 90°, 135°, 180°, etc.)
  const STANDARD_SNAP_ANGLES_DEG = [0, 45, 90, 135, 180, 225, 270, 315, 360]
  const ROTATION_SNAP_THRESHOLD_DEG = 8 // Snap within 8 degrees

  // Normalize angle to 0-360 range
  const normalizeAngleDeg = (angleDeg: number): number => {
    let normalized = angleDeg % 360
    if (normalized < 0) normalized += 360
    return normalized
  }

  // Find the best rotation angle that aligns with nearby models
  const getBestSnapRotation = (
    root: TransformNode,
    currentRotationDeg: number,
    scene: Scene
  ): { angleDeg: number; source: 'neighbor' | 'standard' | 'none'; score: number } => {
    const snapDist = getSnapToleranceMeters() * 4 // Use larger threshold for rotation snap detection

    let bestResult: { angleDeg: number; source: 'neighbor' | 'standard' | 'none'; score: number } =
      {
        angleDeg: currentRotationDeg,
        source: 'none',
        score: 0,
      }

    const rootOBB = getOBBData(root, scene)
    if (!rootOBB) {
      // Fallback to standard angles only
      return getStandardAngleSnap(currentRotationDeg)
    }

    const rootCenter = rootOBB.center

    // Check each neighbor model for potential rotation alignment
    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const otherOBB = getOBBData(model.rootNode, scene)
      if (!otherOBB) continue

      // Distance check - only consider nearby models
      const centerDist = Vector3.Distance(rootCenter, otherOBB.center)
      const maxDist = rootOBB.halfExtents.length() + otherOBB.halfExtents.length() + snapDist * 2
      if (centerDist > maxDist) continue

      // Get the neighbor's rotation
      const neighborRotationDeg = normalizeAngleDeg((otherOBB.rotationY * 180) / Math.PI)

      // Check angles that would align edges with the neighbor:
      // Same rotation, +90°, +180°, +270° (to align any edge pair)
      const alignmentAngles = [
        neighborRotationDeg,
        normalizeAngleDeg(neighborRotationDeg + 90),
        normalizeAngleDeg(neighborRotationDeg + 180),
        normalizeAngleDeg(neighborRotationDeg + 270),
      ]

      for (const alignAngle of alignmentAngles) {
        const diff = Math.abs(normalizeAngleDeg(currentRotationDeg) - alignAngle)
        const minDiff = Math.min(diff, 360 - diff)

        if (minDiff < ROTATION_SNAP_THRESHOLD_DEG) {
          // Score based on proximity and angle closeness
          const proximityScore = 1 - centerDist / maxDist
          const angleScore = 1 - minDiff / ROTATION_SNAP_THRESHOLD_DEG
          const totalScore = proximityScore * 2 + angleScore * 3 // Weight angle alignment higher

          if (totalScore > bestResult.score) {
            bestResult = { angleDeg: alignAngle, source: 'neighbor', score: totalScore }
          }
        }
      }
    }

    // If no neighbor snap found, check standard angles
    if (bestResult.source === 'none') {
      const standardSnap = getStandardAngleSnap(currentRotationDeg)
      if (standardSnap.score > 0) {
        return standardSnap
      }
    }

    return bestResult
  }

  // Snap to standard angles (0°, 45°, 90°, etc.)
  const getStandardAngleSnap = (
    currentRotationDeg: number
  ): { angleDeg: number; source: 'standard' | 'none'; score: number } => {
    const normalized = normalizeAngleDeg(currentRotationDeg)

    for (const snapAngle of STANDARD_SNAP_ANGLES_DEG) {
      const diff = Math.abs(normalized - snapAngle)
      const minDiff = Math.min(diff, 360 - diff)

      if (minDiff < ROTATION_SNAP_THRESHOLD_DEG) {
        const score = 1 - minDiff / ROTATION_SNAP_THRESHOLD_DEG
        // Handle 360° = 0° case
        const finalAngle = snapAngle >= 360 ? 0 : snapAngle
        return { angleDeg: finalAngle, source: 'standard', score }
      }
    }

    return { angleDeg: currentRotationDeg, source: 'none', score: 0 }
  }

  // Apply rotation snap and return the snapped rotation in radians
  const applyRotationSnap = (
    root: TransformNode,
    targetRotationDeg: number,
    scene: Scene
  ): number => {
    if (!settingsRef.current.snapItems) {
      return (targetRotationDeg * Math.PI) / 180
    }

    const snapResult = getBestSnapRotation(root, targetRotationDeg, scene)

    if (snapResult.source !== 'none') {
      // Trigger haptic feedback for rotation snap
      if (Math.abs(normalizeAngleDeg(targetRotationDeg) - snapResult.angleDeg) > 0.5) {
        triggerHapticFeedback('snap')
      }
      return (snapResult.angleDeg * Math.PI) / 180
    }

    return (targetRotationDeg * Math.PI) / 180
  }

  type ConnectionAnchor = {
    id: 'front' | 'back' | 'left' | 'right' | 'center'
    kind: 'side' | 'center'
    position: Vector3
    normal: Vector3
    tangent: Vector3
  }

  type AnchorSnapResult = {
    offset: Vector3
    rotationDelta: number
    distance: number
    score: number
  }

  const normalizeAngleRad = (angle: number) => {
    let normalized = angle
    while (normalized > Math.PI) normalized -= Math.PI * 2
    while (normalized < -Math.PI) normalized += Math.PI * 2
    return normalized
  }

  const signedAngleXZ = (from: Vector3, to: Vector3) => {
    const from2 = new Vector3(from.x, 0, from.z).normalize()
    const to2 = new Vector3(to.x, 0, to.z).normalize()
    const dot = Math.max(-1, Math.min(1, Vector3.Dot(from2, to2)))
    const crossY = from2.x * to2.z - from2.z * to2.x
    return Math.atan2(crossY, dot)
  }

  const rotateDirectionAroundY = (direction: Vector3, angleRad: number) => {
    const cos = Math.cos(angleRad)
    const sin = Math.sin(angleRad)
    return new Vector3(
      direction.x * cos - direction.z * sin,
      direction.y,
      direction.x * sin + direction.z * cos
    )
  }

  const rotatePointAroundY = (point: Vector3, pivot: Vector3, angleRad: number) => {
    const relative = point.subtract(pivot)
    const rotated = rotateDirectionAroundY(relative, angleRad)
    return pivot.add(rotated)
  }

  const isTableLikeModel = (modelId?: number) => {
    if (modelId === undefined) return false
    const name = productsMetadataRecord[String(modelId)]?.name?.toLowerCase() || ''
    return name.includes('table')
  }

  const getConnectionAnchors = (obb: NonNullable<ReturnType<typeof getOBBData>>, modelId?: number) => {
    const axisX = obb.axes[0].normalize()
    const axisZ = obb.axes[2].normalize()
    const halfX = obb.halfExtents.x
    const halfZ = obb.halfExtents.z
    const center = obb.center

    const sideAnchors: ConnectionAnchor[] = [
      {
        id: 'right',
        kind: 'side',
        position: center.add(axisX.scale(halfX)),
        normal: axisX,
        tangent: axisZ,
      },
      {
        id: 'left',
        kind: 'side',
        position: center.subtract(axisX.scale(halfX)),
        normal: axisX.scale(-1),
        tangent: axisZ.scale(-1),
      },
      {
        id: 'front',
        kind: 'side',
        position: center.add(axisZ.scale(halfZ)),
        normal: axisZ,
        tangent: axisX.scale(-1),
      },
      {
        id: 'back',
        kind: 'side',
        position: center.subtract(axisZ.scale(halfZ)),
        normal: axisZ.scale(-1),
        tangent: axisX,
      },
    ]

    // Table-like modules can expose a center anchor for deterministic center attachments.
    if (isTableLikeModel(modelId)) {
      sideAnchors.push({
        id: 'center',
        kind: 'center',
        position: center.clone(),
        normal: axisZ,
        tangent: axisX,
      })
    }

    return sideAnchors
  }

  const anchorsCompatible = (
    anchorA: ConnectionAnchor,
    anchorB: ConnectionAnchor,
    modelAId?: number,
    modelBId?: number
  ) => {
    if (anchorA.kind !== anchorB.kind) return false
    if (anchorA.kind === 'center') {
      const aIsTable = isTableLikeModel(modelAId)
      const bIsTable = isTableLikeModel(modelBId)
      return aIsTable || bIsTable
    }
    return true
  }

  const tryAnchorSnap = (
    root: TransformNode,
    proposedPos: Vector3,
    scene: Scene,
    maxDist: number,
    allowRotationAdjust: boolean
  ): AnchorSnapResult | null => {
    const rootModelId = (root as any).metadata?.modelId as number | undefined
    const rootOBB = getOBBData(root, scene)
    if (!rootOBB) return null

    const delta = proposedPos.subtract(root.position)
    const pivot = proposedPos.clone()
    const rootAnchors = getConnectionAnchors(rootOBB, rootModelId).map(anchor => ({
      ...anchor,
      position: anchor.position.add(delta),
    }))

    let bestResult: AnchorSnapResult | null = null

    for (const model of placedModelsRef.current) {
      if (model.rootNode === root) continue

      const otherOBB = getOBBData(model.rootNode, scene)
      if (!otherOBB) continue

      const otherAnchors = getConnectionAnchors(otherOBB, model.modelId)

      for (const rootAnchor of rootAnchors) {
        for (const otherAnchor of otherAnchors) {
          if (!anchorsCompatible(rootAnchor, otherAnchor, rootModelId, model.modelId)) continue

          const preDist = Vector3.Distance(
            new Vector3(rootAnchor.position.x, 0, rootAnchor.position.z),
            new Vector3(otherAnchor.position.x, 0, otherAnchor.position.z)
          )
          if (preDist > maxDist * 1.5) continue

          let rotationDelta = 0
          if (allowRotationAdjust) {
            const desiredNormal = otherAnchor.normal.scale(-1)
            rotationDelta = normalizeAngleRad(signedAngleXZ(rootAnchor.normal, desiredNormal))

            // Keep auto-rotation small to avoid surprising jumps while preserving frame alignment.
            if (Math.abs(rotationDelta) > Math.PI / 6) continue
          }

          const rotatedPosition =
            Math.abs(rotationDelta) > 0.0001
              ? rotatePointAroundY(rootAnchor.position, pivot, rotationDelta)
              : rootAnchor.position

          const rotatedNormal =
            Math.abs(rotationDelta) > 0.0001
              ? rotateDirectionAroundY(rootAnchor.normal, rotationDelta).normalize()
              : rootAnchor.normal.normalize()

          const rotatedTangent =
            Math.abs(rotationDelta) > 0.0001
              ? rotateDirectionAroundY(rootAnchor.tangent, rotationDelta).normalize()
              : rootAnchor.tangent.normalize()

          const normalDot = Vector3.Dot(rotatedNormal, otherAnchor.normal.normalize())
          if (normalDot > -0.98) continue

          const tangentDot = Math.abs(Vector3.Dot(rotatedTangent, otherAnchor.tangent.normalize()))
          if (tangentDot < 0.8) continue

          const offset = otherAnchor.position.subtract(rotatedPosition)
          offset.y = 0
          const distance = Math.hypot(offset.x, offset.z)
          if (distance > maxDist) continue

          const score =
            (1 - distance / Math.max(maxDist, 0.0001)) * 12 +
            (-normalDot) * 5 +
            tangentDot * 2 -
            Math.abs(rotationDelta) * 0.5

          if (!bestResult || score > bestResult.score) {
            bestResult = { offset, rotationDelta, distance, score }
          }
        }
      }
    }

    return bestResult
  }

  // Calculate perpendicular distance from a point to a line (infinite line, not segment)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _pointToLineDistance = (point: Vector3, lineStart: Vector3, lineEnd: Vector3): number => {
    const lineDir = lineEnd.subtract(lineStart).normalize()
    const pointVec = point.subtract(lineStart)
    const projection = lineDir.scale(Vector3.Dot(pointVec, lineDir))
    const perpendicular = pointVec.subtract(projection)
    return perpendicular.length()
  }

  // Handle pointer move
  const handlePointerMove = (scene: Scene, camera: ArcRotateCamera, evt?: any) => {
    // Update cursor for hoverable models when not dragging
    if (!draggingRef.current && !rotateDragRef.current) {
      const pick = scene.pick(scene.pointerX, scene.pointerY)
      if (pick?.pickedMesh) {
        let node: any = pick.pickedMesh
        let isPlacedModel = false
        while (node) {
          if (node.metadata?.isPlacedRoot) {
            isPlacedModel = true
            break
          }
          node = node.parent
        }
        const canvas = scene.getEngine().getRenderingCanvas()
        if (canvas) {
          // Show ew-resize cursor in free rotate mode, grab cursor otherwise
          if (isPlacedModel && !settingsRef.current.lockForEdit) {
            canvas.style.cursor = freeRotateModeRef.current ? 'ew-resize' : 'grab'
          } else {
            canvas.style.cursor = 'default'
          }
        }
      }
    }

    if (rotateDragRef.current) {
      const { root, startX, startRotationDeg, instanceId, allowFreeRotation } =
        rotateDragRef.current
      const currentX = scene.pointerX
      const deltaX = currentX - startX
      const rawTargetDeg = startRotationDeg + deltaX * 0.5

      if (allowFreeRotation) {
        const model = placedModelsRef.current.find(m => m.id === instanceId)
        if (!model) return

        rotateSingleModelPreservingPivot(model, scene, (rawTargetDeg * Math.PI) / 180)
        updateBoundingBoxPosition(model.rootNode, scene)
        updatePlacedModelBounds(model.rootNode)
        return
      }

      // Enforce strict 45-degree snapping - no free rotation allowed
      const snappedTargetDeg = Math.round(rawTargetDeg / 45) * 45

      const currentDeg = (root.rotation.y * 180) / Math.PI
      // Normalize both to compare properly
      const normalizedCurrent = Math.round(currentDeg / 45) * 45
      const delta = snappedTargetDeg - normalizedCurrent

      if (Math.abs(delta) >= 44) {
        rotateModel(instanceId, delta)
      }
      return
    }

    const dragState = draggingRef.current
    if (!dragState) return

    const { root, offset, planeY, originalColor, isAccessory } = dragState
    const ray = scene.createPickingRay(scene.pointerX, scene.pointerY, Matrix.Identity(), camera)

    // Check if Shift key is held for free 3D movement (accessories only)
    const shiftHeld = evt?.shiftKey ?? false

    // For accessories, allow picking on any surface; for regular models, use floor plane
    let newPos: Vector3
    let accessoryBottomOffset: number | null = null
    let accessorySurfaceY: number | null = null
    let accessorySurfaceModelId: number | undefined

    if (isAccessory && shiftHeld) {
      // FREE 3D MOVEMENT MODE (Shift held): Move on a plane facing the camera
      // This allows moving up/down (Y axis) freely
      const cameraForward = camera.getForwardRay().direction
      // Create a vertical plane facing the camera (perpendicular to camera's XZ direction)
      const planeNormal = new Vector3(cameraForward.x, 0, cameraForward.z).normalize()
      const currentPos = root.position.clone()
      const verticalPlane = Plane.FromPositionAndNormal(currentPos, planeNormal)
      const distance = ray.intersectsPlane(verticalPlane)
      if (!distance) return

      const pickPoint = ray.origin.add(ray.direction.scale(distance))
      newPos = pickPoint.add(offset)
      // Keep Y free - don't constrain to any surface
      // But ensure it doesn't go below ground
      if (newPos.y < 0) newPos.y = 0
    } else if (isAccessory) {
      // SMART ACCESSORY MODE: Detect surface under cursor and snap to it
      // This allows QUL POWER to snap to armrests, seat backs, or seat cushions

      const bottomData = getAccessoryBottomData(root, scene)
      accessoryBottomOffset = bottomData.bottomOffset

      // Try to find a surface under the cursor to snap to
      const surfaceHit = findSurfaceUnderCursor(scene, root)
      if (surfaceHit) {
        dragState.lastSurfaceY = surfaceHit.y
        dragState.lastSurfaceModelId = surfaceHit.modelId
        accessorySurfaceModelId = surfaceHit.modelId
      }

      // Use detected surface height if found, otherwise reuse last good surface height
      const targetHeight = surfaceHit?.y ?? dragState.lastSurfaceY ?? SEAT_CUSHION_HEIGHT

      accessorySurfaceY = targetHeight

      // Calculate XZ position on the surface plane
      const plane = Plane.FromPositionAndNormal(new Vector3(0, targetHeight, 0), Vector3.Up())
      const distance = ray.intersectsPlane(plane)
      if (!distance) return

      const pickPoint = ray.origin.add(ray.direction.scale(distance))
      newPos = pickPoint.add(offset)
      // Position the ROOT so that the BOTTOM of the accessory sits on the surface
      newPos.y = targetHeight - bottomData.bottomOffset
    } else {
      // Regular models: constrain to floor plane
      const plane = Plane.FromPositionAndNormal(new Vector3(0, planeY, 0), Vector3.Up())
      const distance = ray.intersectsPlane(plane)
      if (!distance) return

      const pickPoint = ray.origin.add(ray.direction.scale(distance))
      newPos = pickPoint.add(offset)
      newPos.y = planeY
    }

    // Grid Snapping disabled: keep movement completely free even when grid is visible

    // Calculate tentative Snap using advanced edge alignment
    const proposedPos = newPos.clone()

    let snapAppliedDuringDrag = false
    const snapDist = getSnapToleranceMeters()
    if (settingsRef.current.snapItems && snapDist > 0) {
      // Use 2x snap distance during drag for responsive but not overly aggressive snapping
      const snapVec = getOBBSnapVector(root, proposedPos, scene, snapDist * 2)
      if (snapVec && (Math.abs(snapVec.x) > 0.001 || Math.abs(snapVec.z) > 0.001)) {
        newPos.x += snapVec.x
        newPos.z += snapVec.z
        snapAppliedDuringDrag = true
        triggerHapticFeedback('snap')
      }
    }

    // For non-accessories, ensure Y stays at the original ground level (planeY) unless stacking
    if (!isAccessory) {
      newPos.y = planeY
    }

    // === COLLISION DETECTION ===
    // Skip collision blocking when snap is applied - snapped positions are valid
    // Only check for stacking opportunities
    const collisionResult = snapAppliedDuringDrag
      ? {
          hasCollision: false,
          severity: 'none' as const,
          canStack: false,
          stackTargetY: null,
          collidingModelId: null,
          overlapDepth: 0,
          pushOutVector: null,
        }
      : checkAdvancedCollision(root, newPos, scene)

    // Visual feedback for collision or snap
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )

    // Show green tint when snapped (models are touching correctly)
    if (snapAppliedDuringDrag) {
      const feedbackColor = new Color3(0, 0.4, 0.2) // Green tint for valid snap
      meshes.forEach(mesh => {
        if (mesh.material) {
          ;(mesh.material as any).emissiveColor = feedbackColor
        }
      })
    } else if (collisionResult.hasCollision && collisionResult.severity === 'blocking') {
      // For accessories, blocking collisions should snap to the best available surface
      if (isAccessory && collisionResult.collidingModelId && !shiftHeld) {
        const targetModel = placedModelsRef.current.find(
          m => m.id === collisionResult.collidingModelId
        )
        if (targetModel) {
          let targetSurfaceY: number | null = null

          if (accessorySurfaceY !== null && accessorySurfaceModelId === targetModel.modelId) {
            targetSurfaceY = accessorySurfaceY
          } else if (
            dragState.lastSurfaceModelId === targetModel.modelId &&
            dragState.lastSurfaceY !== undefined
          ) {
            targetSurfaceY = dragState.lastSurfaceY
          } else {
            targetSurfaceY = getSeatSurfaceHeight(
              targetModel.modelId,
              targetModel.boundingBox.min.y,
              targetModel.boundingBox.max.y
            )
          }

          const bottomOffset =
            accessoryBottomOffset ?? getAccessoryBottomData(root, scene).bottomOffset

          newPos.y = targetSurfaceY - bottomOffset

          // Apply green tint for valid stacking
          const feedbackColor = new Color3(0, 0.5, 0.3)
          meshes.forEach(mesh => {
            if (mesh.material) {
              ;(mesh.material as any).emissiveColor = feedbackColor
            }
          })
          triggerHapticFeedback('snap')
        }
      } else {
        // Apply red tint to indicate invalid position
        const feedbackColor = getCollisionFeedbackColor('blocking')
        meshes.forEach(mesh => {
          if (mesh.material) {
            ;(mesh.material as any).emissiveColor = feedbackColor
          }
        })

        // Trigger haptic feedback for collision
        triggerHapticFeedback('collision')
      }
    } else if (collisionResult.canStack && collisionResult.stackTargetY !== null) {
      // Stacking allowed - apply green tint and adjust Y position
      const feedbackColor = new Color3(0, 0.5, 0.3) // Green tint for stacking
      meshes.forEach(mesh => {
        if (mesh.material) {
          ;(mesh.material as any).emissiveColor = feedbackColor
        }
      })
      // Set Y position to stack on top of the target
      if (!isAccessory || !shiftHeld) {
        if (isAccessory) {
          const bottomOffset =
            accessoryBottomOffset ?? getAccessoryBottomData(root, scene).bottomOffset
          newPos.y = collisionResult.stackTargetY - bottomOffset
        } else {
          newPos.y = collisionResult.stackTargetY
        }
      }
      triggerHapticFeedback('snap')
    } else {
      // No collision - restore original colors and allow movement
      originalColor.forEach((color, mesh) => {
        if (mesh.material) {
          ;(mesh.material as any).emissiveColor = color || new Color3(0, 0, 0)
        }
      })
      // Keep model on ground plane when not stacking
      if (!isAccessory) {
        newPos.y = planeY
      }
    }

    // Update visual position with lighter interpolation for freer movement
    dragTargetRef.current = newPos.clone()
    const lerpFactor = 0.85
    root.position = Vector3.Lerp(root.position, newPos, lerpFactor)

    // Update bounding box position for this model
    updateBoundingBoxPosition(root, scene)

    // Move grouped models along with the main model
    if (dragState.groupedModels) {
      dragState.groupedModels.forEach(grouped => {
        const groupedNewPos = root.position.add(grouped.relativePosition)
        grouped.root.position = groupedNewPos
        updateBoundingBoxPosition(grouped.root, scene)
      })
    }

    // Update measurements during drag
    requestMeasurementUpdate()
  }

  // Handle pointer up
  const handlePointerUp = (scene: Scene, camera: ArcRotateCamera, canvas: HTMLCanvasElement) => {
    if (rotateDragRef.current) {
      const { root, allowFreeRotation } = rotateDragRef.current

      // Apply final 45-degree rotation snap (enforce strict 45° increments)
      if (!allowFreeRotation) {
        const currentRotationDeg = (root.rotation.y * 180) / Math.PI
        const snappedDeg = Math.round(currentRotationDeg / 45) * 45
        const snappedRotationRad = (snappedDeg * Math.PI) / 180
        const rotationDiff = snappedRotationRad - root.rotation.y

        if (Math.abs(rotationDiff) > 0.001) {
          const model = placedModelsRef.current.find(m => m.rootNode === root)
          if (model) {
            rotateSingleModelPreservingPivot(model, scene, snappedRotationRad)
            triggerHapticFeedback('snap')
          }
        }
      }

      // Force update all matrices after rotation
      root.computeWorldMatrix(true)
      scene.meshes
        .filter(m => m.parent === root || m.parent?.parent === root)
        .forEach(m => {
          m.computeWorldMatrix(true)
          // Refresh bounding info for accurate snapping (force world bounds recalc)
          if (m.refreshBoundingInfo) {
            m.refreshBoundingInfo({ applySkeleton: false })
          }
        })

      // Update placed model bounds after rotation
      updateBoundingBoxPosition(root, scene)
      updatePlacedModelBounds(root)

      // Apply position snap if enabled (after rotation is finalized)
      applyFinalSnap(root, scene)

      rotateDragRef.current = null
      canvas.style.cursor = 'default'
      camera.attachControl(canvas, true)

      // Stay in free rotate mode - user can click the button again or press ESC to exit
      // Don't auto-exit so they can do multiple rotations

      return
    }

    if (draggingRef.current) {
      const { root, originalColor, isAccessory } = draggingRef.current

      // Snap to final target position
      if (dragTargetRef.current) {
        root.position = dragTargetRef.current.clone()
      }

      // Apply final exact snap (skip for accessories - they stay at fixed height)
      if (!isAccessory && settingsRef.current.snapItems) {
        applyFinalSnap(root, scene)
      }

      // === COLLISION PUSH-OUT ===
      // IMPORTANT: When snap is enabled, we SKIP collision push-out entirely
      // The snap system positions models correctly touching each other
      // Push-out would undo the snap and separate them
      if (!settingsRef.current.snapItems) {
        const finalCollision = checkAdvancedCollision(root, root.position, scene)
        if (finalCollision.hasCollision && finalCollision.pushOutVector) {
          const pushMagnitude = finalCollision.pushOutVector.length()
          if (pushMagnitude > 0.1) {
            // Only push if overlap > 10cm
            if (isAccessory) {
              const pushOut = finalCollision.pushOutVector.clone()
              pushOut.y = 0
              if (pushOut.lengthSquared() > 0.01) {
                resolveCollisionWithPushOut(root, pushOut, true)
              }
            } else {
              resolveCollisionWithPushOut(root, finalCollision.pushOutVector, true)
            }
          }
        }
      }

      // Final check: ensure model is on ground
      if (!isAccessory) {
        ensureModelOnGround(root, scene)
      }

      // Update final bounding box position
      updateBoundingBoxPosition(root, scene)

      // Finalize grouped models' positions
      if (draggingRef.current.groupedModels) {
        draggingRef.current.groupedModels.forEach(grouped => {
          const groupedNewPos = root.position.add(grouped.relativePosition)
          grouped.root.position = groupedNewPos
          ensureModelOnGround(grouped.root, scene)
          updateBoundingBoxPosition(grouped.root, scene)
          updatePlacedModelBounds(grouped.root)
        })
      }

      // Restore original colors
      originalColor.forEach((color, mesh) => {
        if (mesh.material) {
          ;(mesh.material as any).emissiveColor = color || new Color3(0, 0, 0)
        }
      })

      // Clear snap guides
      clearSnapGuides()

      // Update placed model bounds in ref
      updatePlacedModelBounds(root)

      draggingRef.current = null
      dragTargetRef.current = null
      isDraggingRef.current = false
      canvas.style.cursor = 'default'
      camera.attachControl(canvas, true)

      // Post-drag Auto-framing: Smoothly pan camera to the model's visual center
      if (settingsRef.current.cameraAutoFraming) {
        const { Animation, CubicEase, EasingFunction } = require('@babylonjs/core')

        const bounds = root.getHierarchyBoundingVectors()
        const center = Vector3.Center(bounds.min, bounds.max)

        const targetAnimation = new Animation(
          'camTargetPan',
          'target',
          60,
          Animation.ANIMATIONTYPE_VECTOR3,
          Animation.ANIMATIONLOOPMODE_CONSTANT
        )

        targetAnimation.setKeys([
          { frame: 0, value: camera.target.clone() },
          { frame: 60, value: center },
        ])

        const easing = new CubicEase()
        easing.setEasingMode(EasingFunction.EASINGMODE_EASEINOUT)
        targetAnimation.setEasingFunction(easing)

        scene.beginDirectAnimation(camera, [targetAnimation], 0, 60, false)
      }
    }
  }

  // Update bounding box wireframe position when dragging
  const updateBoundingBoxPosition = (root: TransformNode, scene: Scene) => {
    const instanceId = root.name
    const bboxMesh = scene.getMeshByName(`${instanceId}_bbox`)
    if (!bboxMesh) return

    // Get current world bounds of the model
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return

    meshes.forEach(m => m.computeWorldMatrix(true))

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    // Dispose old bbox and create new one at updated position
    bboxMesh.dispose()

    const bboxLines: Vector3[][] = [
      [new Vector3(min.x, min.y, min.z), new Vector3(max.x, min.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, min.y, max.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(min.x, min.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, min.y, min.z)],
      [new Vector3(min.x, max.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, max.y, min.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(max.x, max.y, max.z), new Vector3(min.x, max.y, max.z)],
      [new Vector3(min.x, max.y, max.z), new Vector3(min.x, max.y, min.z)],
      [new Vector3(min.x, min.y, min.z), new Vector3(min.x, max.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, max.y, max.z)],
    ]

    const newBbox = MeshBuilder.CreateLineSystem(`${instanceId}_bbox`, { lines: bboxLines }, scene)

    // Set color based on selection
    const isSelected = instanceId === selectedInstanceId
    ;(newBbox as any).color = isSelected ? SINGLE_SELECTION_COLOR : DEFAULT_BBOX_COLOR

    newBbox.isPickable = false
    newBbox.isVisible = isSelected
  }

  // Update all bounding box colors
  const updateBoundingBoxColors = (
    scene: Scene,
    selectedId: string | null,
    multiSelectedIds: string[] = []
  ) => {
    placedModelsRef.current.forEach(model => {
      const isSelected = model.id === selectedId || multiSelectedIds.includes(model.id)
      const selectionColor =
        multiSelectedIds.length > 1 ? MULTI_SELECTION_COLOR : SINGLE_SELECTION_COLOR

      const bbox = scene.getMeshByName(`${model.id}_bbox`)
      if (bbox) {
        ;(bbox as any).color = isSelected ? selectionColor : DEFAULT_BBOX_COLOR
        bbox.isVisible = isSelected
      }

      model.meshes.forEach(mesh => {
        if (mesh.isDisposed()) return
        mesh.renderOverlay = isSelected
        mesh.overlayColor = isSelected ? selectionColor : Color3.Black()
        mesh.overlayAlpha = isSelected ? (multiSelectedIds.length > 1 ? 0.28 : 0.12) : 0
        mesh.renderOutline = isSelected
        mesh.outlineColor = isSelected ? selectionColor : Color3.Black()
        mesh.outlineWidth = isSelected ? (multiSelectedIds.length > 1 ? 0.07 : 0.03) : 0
        if (!isSelected) {
          mesh.freezeWorldMatrix()
        }
      })
    })
  }

  // Show snap guides (connection lines) - DISABLED
  // Removed updateSnapGuides function as it's not used

  // Clear snap guide visuals
  const clearSnapGuides = () => {
    snapGuidesRef.current.forEach(guide => guide.dispose())
    snapGuidesRef.current = []
  }

  // Apply final exact snap
  const applyFinalSnap = (root: TransformNode, scene: Scene, opts?: { auto?: boolean }) => {
    if (!settingsRef.current.snapItems) {
      ensureModelOnGround(root, scene)
      return
    }

    const baseSnapDist = getSnapToleranceMeters()
    // Generous snap distance to accommodate large wedge/corner pieces whose anchors
    // sit at edge midpoints well inside the model boundary.
    const minSnapDist = opts?.auto ? baseSnapDist * 5 : baseSnapDist * 4
    if (minSnapDist <= 0) {
      ensureModelOnGround(root, scene)
      return
    }

    const runtimeAnchorSnap = tryRuntimeAnchorSnap(root, scene, minSnapDist)
    const modelId = (root as any).metadata?.modelId as number | undefined
    console.log('[SNAP DEBUG] applyFinalSnap modelId=', modelId, 'auto=', opts?.auto, 'anchorSnap=', !!runtimeAnchorSnap, 'minSnapDist=', minSnapDist)
    if (runtimeAnchorSnap) {
      console.log('[SNAP DEBUG] ANCHOR snap used:', runtimeAnchorSnap.match.newAnchor.id, '↔', runtimeAnchorSnap.match.existAnchor.id, 'dist=', runtimeAnchorSnap.match.distance)
      root.rotation.y = runtimeAnchorSnap.rotationY
      root.position.x = runtimeAnchorSnap.position.x
      root.position.z = runtimeAnchorSnap.position.z
      root.computeWorldMatrix(true)

      scene.meshes
        .filter(m => m.parent === root || m.parent?.parent === root)
        .forEach(m => {
          m.computeWorldMatrix(true)
          if (m.refreshBoundingInfo) {
            m.refreshBoundingInfo({ applySkeleton: false })
          }
        })

      addAnchorConnection(
        runtimeAnchorSnap.match.existInstanceId,
        runtimeAnchorSnap.match.existAnchor.id,
        root.name,
        runtimeAnchorSnap.match.newAnchor.id
      )

      recomputeConnectionChain(scene)
      updatePlacedModelBounds(root)
      ensureModelOnGround(root, scene)
      triggerHapticFeedback('snap')
      return
    }

    // Step 1: OBB-based rotation correction via SAT axis alignment.
    // Auto-placement allows up to 90° rotation to fully align new pieces.
    // Manual release allows up to 25° for gentle rotation correction.
    console.log('[SNAP DEBUG] No anchor snap found, falling through to OBB snap for modelId=', modelId)
    const maxRotation = opts?.auto ? Math.PI / 2 : Math.PI / 7
    const obbSnap = tryOBBSnap(root, root.position.clone(), scene, minSnapDist, true, maxRotation)
    console.log('[SNAP DEBUG] OBB snap result:', obbSnap ? { rotDelta: obbSnap.rotationDelta.toFixed(3), offsetX: obbSnap.offset.x.toFixed(4), offsetZ: obbSnap.offset.z.toFixed(4), score: obbSnap.score.toFixed(2) } : null)

    if (obbSnap && Math.abs(obbSnap.rotationDelta) > 0.0001) {
      const model = placedModelsRef.current.find(m => m.rootNode === root)
      if (model) {
        rotateSingleModelPreservingPivot(model, scene, root.rotation.y + obbSnap.rotationDelta)
      } else {
        root.rotation.y += obbSnap.rotationDelta
      }
      root.computeWorldMatrix(true)
      scene.meshes
        .filter(m => m.parent === root || m.parent?.parent === root)
        .forEach(m => {
          m.computeWorldMatrix(true)
          if (m.refreshBoundingInfo) {
            m.refreshBoundingInfo({ applySkeleton: false })
          }
        })
    }

    // Step 2: OBB position snap after rotation is applied.
    const snapVec = getOBBSnapVector(root, root.position.clone(), scene, minSnapDist)
    const snapped = snapVec && (Math.abs(snapVec.x) > 0.001 || Math.abs(snapVec.z) > 0.001)
    if (snapped) {
      root.position.x += snapVec!.x
      root.position.z += snapVec!.z
      root.computeWorldMatrix(true)

      // Step 3: Refinement pass for flush fit.
      const refineVec = getOBBSnapVector(root, root.position.clone(), scene, baseSnapDist)
      if (refineVec && (Math.abs(refineVec.x) > 0.0005 || Math.abs(refineVec.z) > 0.0005)) {
        root.position.x += refineVec.x
        root.position.z += refineVec.z
      }
    }

    if (obbSnap || snapped) {
      updatePlacedModelBounds(root)
      triggerHapticFeedback('snap')
    }

    // Ensure model stays on ground after snap
    ensureModelOnGround(root, scene)
  }

  // Helper function to ensure a model sits on the ground (y=0)
  const ensureModelOnGround = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0) return

    meshes.forEach(m => m.computeWorldMatrix(true))

    let minY = Infinity
    for (const mesh of meshes) {
      const bb = mesh.getBoundingInfo().boundingBox
      minY = Math.min(minY, bb.minimumWorld.y)
    }

    // Adjust position so bottom of model is at y=0
    if (Math.abs(minY) > 0.001) {
      root.position.y -= minY
      root.computeWorldMatrix(true)
      meshes.forEach(m => m.computeWorldMatrix(true))
    }
  }

  // Update placed model bounds after drag
  const updatePlacedModelBounds = (root: TransformNode) => {
    const scene = sceneRef.current
    if (!scene) return

    const placedModel = placedModelsRef.current.find(m => m.rootNode === root)
    if (!placedModel) return

    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return

    meshes.forEach(m => {
      m.computeWorldMatrix(true)
      // CRITICAL: Refresh bounding info after transformation to ensure bounds are accurate
      // Without this, snap calculations use stale bounds and modules misalign after rotation
      if (m.refreshBoundingInfo) {
        m.refreshBoundingInfo({ applySkeleton: false })
      }
    })

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    placedModel.boundingBox = { min, max }
  }

  // Snap to neighbors - Removed unused function
  // Get bounding box in world space
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _getBoundsWorld = (root: TransformNode, scene: Scene) => {
    const meshes = scene.meshes.filter(
      m =>
        (m.parent === root || m.parent?.parent === root) &&
        m.isVisible &&
        !m.name?.includes('_bbox')
    )
    if (meshes.length === 0 || !meshes[0] || !meshes[0].getBoundingInfo()) return null

    // Force matrix recomputation for accurate bounds after rotation
    root.computeWorldMatrix(true)
    meshes.forEach(m => m.computeWorldMatrix(true))

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()

    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    return { min, max }
  }

  // Grid effect
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const existingGrid = scene.getTransformNodeByName('__gridRoot')
    if (existingGrid) {
      existingGrid.dispose()
    }

    if (settings.showGrid) {
      const gridRoot = new TransformNode('__gridRoot', scene)
      gridRoot.position.y = 0.005 // Lift slightly to prevent Z-fighting with ground
      const size = 100
      const gridSize = Math.max(0.1, settings.gridSize || 1.0)
      const divisions = Math.max(2, Math.round(size / gridSize))
      const majorStep = Math.max(0.1, settings.gridSize || 1.0)
      const minorStep = majorStep / 5 // 5 minor squares per major square

      const majorLines: Vector3[][] = []
      const minorLines: Vector3[][] = []
      const half = size / 2
      const step = size / divisions
      const lines: Vector3[][] = []

      // Main grid lines
      for (let i = 0; i <= divisions; i++) {
        const pos = -half + i * step
        lines.push([new Vector3(pos, 0, -half), new Vector3(pos, 0, half)])
        lines.push([new Vector3(-half, 0, pos), new Vector3(half, 0, pos)])
      }

      // Minor grid lines
      for (let pos = -half; pos <= half; pos += minorStep) {
        // Skip positions that would overlap with major lines to keep them distinct if needed
        // but here we just push them all and major will be drawn on top or with different color
        minorLines.push([new Vector3(pos, 0, -half), new Vector3(pos, 0, half)])
        minorLines.push([new Vector3(-half, 0, pos), new Vector3(half, 0, pos)])
      }

      // Major grid lines
      for (let pos = -half; pos <= half; pos += majorStep) {
        majorLines.push([new Vector3(pos, 0, -half), new Vector3(pos, 0, half)])
        majorLines.push([new Vector3(-half, 0, pos), new Vector3(half, 0, pos)])
      }

      const gridMesh = MeshBuilder.CreateLineSystem('gridLines', { lines }, scene)
      ;(gridMesh as any).color = new Color3(0.68, 0.68, 0.68)
      gridMesh.isPickable = false
      gridMesh.parent = gridRoot

      // Create minor grid mesh
      const minorGridMesh = MeshBuilder.CreateLineSystem(
        'minorGridLines',
        { lines: minorLines },
        scene
      )
      ;(minorGridMesh as any).color = new Color3(0.8, 0.8, 0.8) // Darker grey for minor lines
      minorGridMesh.isPickable = false
      minorGridMesh.parent = gridRoot

      // Create major grid mesh
      const majorGridMesh = MeshBuilder.CreateLineSystem(
        'majorGridLines',
        { lines: majorLines },
        scene
      )
      ;(majorGridMesh as any).color = new Color3(0.65, 0.65, 0.65) // Darker grey for major lines
      majorGridMesh.isPickable = false
      majorGridMesh.parent = gridRoot
    }
  }, [settings.showGrid, settings.gridSize])

  // Update mesh pickability when snap setting changes
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    // Update all placed meshes pickability - always true now
    scene.meshes.forEach(mesh => {
      if ((mesh as any).metadata?.isPlaced) {
        mesh.isPickable = true
      }
    })
  }, [settings.snapItems])

  // Helper function to format measurements based on unit preference
  const formatMeasurement = (valueInMeters: number): string => {
    if (settings.useImperialUnits) {
      // Convert meters to inches
      const inches = valueInMeters * 39.3701
      const feet = Math.floor(inches / 12)
      const remainingInches = Math.round(inches % 12)

      if (feet > 0) {
        return remainingInches > 0 ? `${feet} ' ${remainingInches}"` : `${feet}'`
      }
      return `${Math.round(inches)} "`
    } else {
      // Metric: show in millimeters
      return `${(valueInMeters * 1000).toFixed(0)} mm`
    }
  }

  // Function to update total dimensions for all placed models
  const updateTotalDimensions = () => {
    const scene = sceneRef.current
    if (!scene) return

    const legacyRoot = scene.getTransformNodeByName('__totalDimensions')
    if (legacyRoot && legacyRoot !== measurementRef.current.root) {
      legacyRoot.getChildMeshes().forEach(m => m.dispose())
      legacyRoot.dispose()
    }

    if (placedModelsRef.current.length === 0 || !settings.showMeasurements) {
      disposeMeasurementHelpers()
      return
    }

    const bounds = calculateSceneBounds()
    if (!bounds) {
      disposeMeasurementHelpers()
      return
    }

    const { min, max } = bounds
    const width = max.x - min.x
    const height = max.y - min.y
    const depth = max.z - min.z

    const { DynamicTexture, StandardMaterial } = require('@babylonjs/core')

    let totalRoot = measurementRef.current.root
    if (!totalRoot || (totalRoot as any).isDisposed?.()) {
      totalRoot = new TransformNode('__totalDimensions', scene)
      measurementRef.current.root = totalRoot
    }

    const center = Vector3.Center(min, max)
    const camera = cameraRef.current
    const isFront = camera ? camera.position.z >= center.z : true
    const isRight = camera ? camera.position.x >= center.x : true
    const baseOffset = Math.max(0.25, Math.min(0.8, Math.max(width, depth) * 0.12))
    const offset = baseOffset
    const labelOffset = baseOffset + 0.1
    const tickSize = 0.05
    const lineColor = new Color3(0, 0, 0)

    const ensureLine = (name: string, points: Vector3[]) => {
      const existing = scene.getMeshByName(name) as Mesh | null
      if (existing) {
        MeshBuilder.CreateLines(name, { points, instance: existing as any })
        existing.parent = totalRoot
        ;(existing as any).color = lineColor
        existing.isPickable = false
        existing.renderingGroupId = 2
        return existing
      }

      const mesh = MeshBuilder.CreateLines(name, { points, updatable: true }, scene)
      ;(mesh as any).color = lineColor
      mesh.parent = totalRoot
      mesh.isPickable = false
      mesh.renderingGroupId = 2
      return mesh
    }

    const getLabel = (key: string) => {
      const cached = measurementRef.current.labels[key]
      if (cached && !cached.plane.isDisposed()) {
        cached.plane.parent = totalRoot
        return cached
      }

      const plane = MeshBuilder.CreatePlane(`label_${key}`, { width: 0.85, height: 0.24 }, scene)
      plane.renderingGroupId = 2
      plane.isPickable = false
      plane.parent = totalRoot

      const texture = new DynamicTexture(`label_tex_${key}`, { width: 256, height: 96 }, scene)
      texture.hasAlpha = true
      const mat = new StandardMaterial(`label_mat_${key}`, scene)
      mat.diffuseTexture = texture
      ;(mat as any).useAlphaFromDiffuseTexture = true
      mat.emissiveColor = new Color3(0, 0, 0)
      mat.disableLighting = true
      mat.backFaceCulling = false
      ;(mat as any).disableDepthWrite = true
      plane.material = mat

      measurementRef.current.labels[key] = { plane, texture, lastText: '' }
      return measurementRef.current.labels[key]
    }

    const updateLabel = (
      key: string,
      text: string,
      position: Vector3,
      opts?: { flat?: boolean; rotationY?: number }
    ) => {
      const label = getLabel(key)
      const { plane, texture } = label

      plane.parent = totalRoot
      plane.position.copyFrom(position)
      plane.renderingGroupId = 2
      plane.isPickable = false

      if (opts?.flat) {
        plane.billboardMode = 0
        plane.rotation.x = Math.PI / 2
        plane.rotation.y = opts.rotationY ?? 0
        plane.rotation.z = 0
        plane.position.y = Math.max(position.y, min.y + 0.02)
      } else {
        plane.billboardMode = 2
        plane.rotation.x = 0
        plane.rotation.y = 0
        plane.rotation.z = 0
      }

      if (label.lastText !== text) {
        const ctx = texture.getContext()
        ctx.clearRect(0, 0, 256, 96)
        ctx.font = '300 24px "Montserrat", sans-serif'
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(text, 128, 48)
        texture.update()
        label.lastText = text
      }
    }

    const widthY = min.y
    const widthZ = isFront ? max.z + offset : min.z - offset

    ensureLine('totalDim_width', [
      new Vector3(min.x, widthY, widthZ),
      new Vector3(max.x, widthY, widthZ),
    ])

    ensureLine('totalDim_width_tick1', [
      new Vector3(min.x, widthY - tickSize, widthZ),
      new Vector3(min.x, widthY + tickSize, widthZ),
    ])

    ensureLine('totalDim_width_tick2', [
      new Vector3(max.x, widthY - tickSize, widthZ),
      new Vector3(max.x, widthY + tickSize, widthZ),
    ])

    updateLabel(
      'width',
      formatMeasurement(width),
      new Vector3((min.x + max.x) / 2, min.y, widthZ + (isFront ? labelOffset : -labelOffset)),
      {
        flat: true,
        rotationY: isFront ? Math.PI : 0,
      }
    )

    const heightX = isRight ? min.x - offset : max.x + offset
    const heightZ = isFront ? max.z + offset : min.z - offset

    ensureLine('totalDim_height', [
      new Vector3(heightX, min.y, heightZ),
      new Vector3(heightX, max.y, heightZ),
    ])

    ensureLine('totalDim_height_tick1', [
      new Vector3(heightX - tickSize, min.y, heightZ),
      new Vector3(heightX + tickSize, min.y, heightZ),
    ])

    ensureLine('totalDim_height_tick2', [
      new Vector3(heightX - tickSize, max.y, heightZ),
      new Vector3(heightX + tickSize, max.y, heightZ),
    ])

    updateLabel(
      'height',
      formatMeasurement(height),
      new Vector3(heightX + (isRight ? -labelOffset : labelOffset), (min.y + max.y) / 2, heightZ)
    )

    const depthX = isRight ? max.x + offset : min.x - offset
    const depthY = min.y

    ensureLine('totalDim_depth', [
      new Vector3(depthX, depthY, min.z),
      new Vector3(depthX, depthY, max.z),
    ])

    ensureLine('totalDim_depth_tick1', [
      new Vector3(depthX - tickSize, depthY, min.z),
      new Vector3(depthX + tickSize, depthY, min.z),
    ])

    ensureLine('totalDim_depth_tick2', [
      new Vector3(depthX - tickSize, depthY, max.z),
      new Vector3(depthX + tickSize, depthY, max.z),
    ])

    updateLabel(
      'depth',
      formatMeasurement(depth),
      new Vector3(depthX + (isRight ? labelOffset : -labelOffset), depthY, (min.z + max.z) / 2),
      {
        flat: true,
        rotationY: isRight ? Math.PI / 2 : -Math.PI / 2,
      }
    )
  }

  // Keep measurements aligned to camera view
  useEffect(() => {
    const camera = cameraRef.current
    if (!camera) return

    const handle = camera.onViewMatrixChangedObservable.add(() => {
      if (!settingsRef.current.showMeasurements) return
      if (measurementDebounceRef.current) {
        clearTimeout(measurementDebounceRef.current)
      }
      measurementDebounceRef.current = setTimeout(() => {
        requestMeasurementUpdate()
        measurementDebounceRef.current = null
      }, 120)
    })

    return () => {
      camera.onViewMatrixChangedObservable.remove(handle)
      if (measurementDebounceRef.current) {
        clearTimeout(measurementDebounceRef.current)
        measurementDebounceRef.current = null
      }
    }
  }, [sceneReady])

  // Shadow control effect
  useEffect(() => {
    const shadowGen = shadowGeneratorRef.current
    if (!shadowGen) return

    if (settings.showShadows) {
      shadowGen.setDarkness(settings.shadowIntensity || 0.3)
      // Also ensure the directional light has shadows enabled
      const dirLight = directionalLightRef.current
      if (dirLight) dirLight.shadowEnabled = true
    } else {
      shadowGen.setDarkness(0)
    }
  }, [settings.showShadows, settings.shadowIntensity])

  // Dimming effect
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    if (settings.dimEnvironment) {
      scene.environmentIntensity = 0.3
      const hemiLight = scene.getLightByName('hemiLight')
      if (hemiLight) hemiLight.intensity = 0.3
    } else {
      scene.environmentIntensity = settings.environmentIntensity
      const hemiLight = scene.getLightByName('hemiLight')
      if (hemiLight) hemiLight.intensity = 0.7
    }
  }, [settings.dimEnvironment, settings.environmentIntensity])

  // Measurement visibility effect
  useEffect(() => {
    if (!settings.showMeasurements) {
      disposeMeasurementHelpers()
      return
    }
    requestMeasurementUpdate()
  }, [settings.showMeasurements, settings.useImperialUnits])

  // Load model template
  const loadModelTemplate = async (
    modelId: number
  ): Promise<{ meshes: AbstractMesh[]; bounds: { min: Vector3; max: Vector3 }; sourcePath: string }> => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not ready')

    // Use ref to get latest catalog products (avoids stale closure issues)
    // First try current product line, then try all products (for shared designs)
    let products = catalogProductsRef.current
    let product = products.find(p => p.id === modelId)

    // If not found in current line, check all products (for cross-line shared designs)
    if (!product && allProductsRef.current.length > 0) {
      product = allProductsRef.current.find(p => p.id === modelId)
      if (product) {
        if (enableDebugLogging) {
          console.log(`Model ${modelId} found in different product line: ${product.line}`)
        }
      }
    }

    const productFile = product?.file || ''

    let modelPath: string
    if (productFile) {
      modelPath = productFile.startsWith('/') ? productFile : `/${productFile}`
      if (enableDebugLogging) {
        console.log(`Loading model ${modelId} from catalog: ${modelPath}`)
      }
    } else {
      // Fallback if catalog entry is missing
      const modelNum = modelId > 100 ? modelId - 100 : modelId
      const paddedNum = modelNum.toString().padStart(2, '0')
      const fallbackFolder = modelId > 100 ? 'P3' : 'P4'
      modelPath = `/models-compressed/${fallbackFolder}/Model_${paddedNum}.glb`
      console.warn(`Model ${modelId} not in catalog, using fallback: ${modelPath}`)
    }

    const cachedTemplate = modelTemplates.get(modelId)
    if (cachedTemplate) {
      if (cachedTemplate.sourcePath === modelPath) {
        return cachedTemplate
      }

      cachedTemplate.meshes.forEach(mesh => {
        if (!(mesh as any).isDisposed?.()) {
          mesh.dispose()
        }
      })
      modelTemplates.delete(modelId)
    }

    const fullPath = encodeURI(`${window.location.origin}${modelPath}`)
      .replace(/\[/g, '%5B')
      .replace(/\]/g, '%5D')

    const response = await fetch(fullPath, { method: 'HEAD' })
    if (!response.ok) throw new Error(`Model not found: ${modelPath}`)

    // Configure SceneLoader for faster loading
    SceneLoader.ShowLoadingScreen = false
    SceneLoader.ForceFullSceneLoadingForIncremental = false

    const result = await SceneLoader.ImportMeshAsync('', fullPath, '', scene)

    // Bake all transforms so meshes can be cloned without hierarchy issues
    result.meshes.forEach(mesh => {
      if (mesh.name === '__root__') return
      if (mesh instanceof Mesh) {
        mesh.bakeCurrentTransformIntoVertices()
        // Refresh bounding info after baking transforms
        mesh.refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
      }
    })

    const meshes = result.meshes.filter(m => m.name !== '__root__') as AbstractMesh[]

    if (enableDebugLogging) {
      console.log('🔍 === MESH NAMES IN MODEL ===')
      meshes.forEach(mesh => {
        console.log(`  Mesh: "${mesh.name}" | Material: "${mesh.material?.name || 'none'}"`)
      })
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const applySolid6DefaultMaterial = (targetMeshes: AbstractMesh[]) => {
      targetMeshes.forEach(mesh => {
        if (!mesh?.name?.includes('Solid6')) return

        if (enableDebugLogging) {
          console.log(`    🎨 Applying Kvadrat-Moss texture to Solid6 mesh: "${mesh.name}"`)
        }

        const fabricMat = new StandardMaterial(`solid6Fabric_${mesh.name}`, scene)
        const texture = new Texture(
          '/textures/Kvadrat-Moss-0012-Diffuse-01.jpg',
          scene,
          false,
          true,
          Texture.TRILINEAR_SAMPLINGMODE
        )
        applyTextureQuality(texture, scene)

        // Generate UVs if missing
        const hasUVs = mesh.isVerticesDataPresent && mesh.isVerticesDataPresent('uv')
        if (!hasUVs && mesh.geometry) {
          try {
            const positions = mesh.getVerticesData('position')
            if (positions) {
              let minX = Infinity,
                maxX = -Infinity
              let minZ = Infinity,
                maxZ = -Infinity
              let minY = Infinity,
                maxY = -Infinity

              for (let i = 0; i < positions.length; i += 3) {
                const x = positions[i]
                const y = positions[i + 1]
                const z = positions[i + 2]
                if (x < minX) minX = x
                if (x > maxX) maxX = x
                if (y < minY) minY = y
                if (y > maxY) maxY = y
                if (z < minZ) minZ = z
                if (z > maxZ) maxZ = z
              }

              const width = maxX - minX || 1
              const height = maxY - minY || 1
              const depth = maxZ - minZ || 1

              const normals = mesh.getVerticesData('normal')
              const uvs: number[] = []

              for (let i = 0; i < positions.length; i += 3) {
                const x = positions[i]
                const y = positions[i + 1]
                const z = positions[i + 2]

                let u = 0
                let v = 0

                if (normals) {
                  const nx = Math.abs(normals[i])
                  const ny = Math.abs(normals[i + 1])
                  const nz = Math.abs(normals[i + 2])

                  if (ny > nx && ny > nz) {
                    u = (x - minX) / width
                    v = (z - minZ) / depth
                  } else if (nx > ny && nx > nz) {
                    u = (z - minZ) / depth
                    v = (y - minY) / height
                  } else {
                    u = (x - minX) / width
                    v = (y - minY) / height
                  }
                } else {
                  u = (x - minX) / width
                  v = (z - minZ) / depth
                }

                uvs.push(u, v)
              }
              mesh.setVerticesData('uv', uvs)
            }
          } catch {
            // Silent fail
          }
        }

        // Calculate mesh dimensions for proper texture scaling
        mesh.computeWorldMatrix(true)
        const boundingBox = mesh.getBoundingInfo().boundingBox
        const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)
        const maxDim = Math.max(size.x, size.y, size.z)

        let finalScale = 2.0
        if (maxDim > 4) {
          finalScale = maxDim / 500
        } else {
          finalScale = maxDim / 0.5
        }
        finalScale = Math.max(finalScale, 2.0)

        texture.uScale = finalScale
        texture.vScale = finalScale
        texture.wrapU = Texture.WRAP_ADDRESSMODE
        texture.wrapV = Texture.WRAP_ADDRESSMODE

        fabricMat.diffuseTexture = texture
        fabricMat.diffuseColor = new Color3(1, 1, 1)
        fabricMat.specularColor = new Color3(0.05, 0.05, 0.05)
        fabricMat.specularPower = 4
        fabricMat.backFaceCulling = false
        fabricMat.twoSidedLighting = true
        mesh.material = fabricMat
      })
    }

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const applySolid4WoodMaterial = (targetMeshes: AbstractMesh[]) => {
      const { StandardMaterial, Texture } = require('@babylonjs/core')

      targetMeshes.forEach(mesh => {
        if (!mesh?.name?.includes('Solid4')) return

        if (enableDebugLogging) {
          console.log(`    🪵 Applying Oak Wood texture to Solid4 mesh: "${mesh.name}"`)
        }

        const woodMat = new StandardMaterial(`solid4Wood_${mesh.name}`, scene)
        const texture = new Texture(
          '/textures/wood-024_oak-european-1_d_03.png',
          scene,
          false,
          true,
          Texture.TRILINEAR_SAMPLINGMODE
        )
        applyTextureQuality(texture, scene)

        // Generate UVs if missing
        const hasUVs = mesh.isVerticesDataPresent && mesh.isVerticesDataPresent('uv')
        if (!hasUVs && mesh.geometry) {
          try {
            const positions = mesh.getVerticesData('position')
            if (positions) {
              let minX = Infinity,
                maxX = -Infinity
              let minZ = Infinity,
                maxZ = -Infinity
              let minY = Infinity,
                maxY = -Infinity

              for (let i = 0; i < positions.length; i += 3) {
                const x = positions[i]
                const y = positions[i + 1]
                const z = positions[i + 2]
                if (x < minX) minX = x
                if (x > maxX) maxX = x
                if (y < minY) minY = y
                if (y > maxY) maxY = y
                if (z < minZ) minZ = z
                if (z > maxZ) maxZ = z
              }

              const width = maxX - minX || 1
              const height = maxY - minY || 1
              const depth = maxZ - minZ || 1

              const normals = mesh.getVerticesData('normal')
              const uvs: number[] = []

              for (let i = 0; i < positions.length; i += 3) {
                const x = positions[i]
                const y = positions[i + 1]
                const z = positions[i + 2]

                let u = 0
                let v = 0

                if (normals) {
                  const nx = Math.abs(normals[i])
                  const ny = Math.abs(normals[i + 1])
                  const nz = Math.abs(normals[i + 2])

                  if (ny > nx && ny > nz) {
                    u = (x - minX) / width
                    v = (z - minZ) / depth
                  } else if (nx > ny && nx > nz) {
                    u = (z - minZ) / depth
                    v = (y - minY) / height
                  } else {
                    u = (x - minX) / width
                    v = (y - minY) / height
                  }
                } else {
                  u = (x - minX) / width
                  v = (z - minZ) / depth
                }

                uvs.push(u, v)
              }
              mesh.setVerticesData('uv', uvs)
            }
          } catch {
            // Silent fail
          }
        }

        // Calculate mesh dimensions for proper texture scaling
        mesh.computeWorldMatrix(true)
        const boundingBox = mesh.getBoundingInfo().boundingBox
        const size = boundingBox.maximumWorld.subtract(boundingBox.minimumWorld)
        const maxDim = Math.max(size.x, size.y, size.z)

        let finalScale = 2.0
        if (maxDim > 4) {
          finalScale = maxDim / 500
        } else {
          finalScale = maxDim / 0.5
        }
        finalScale = Math.max(finalScale, 2.0)

        texture.uScale = finalScale
        texture.vScale = finalScale
        texture.wrapU = Texture.WRAP_ADDRESSMODE
        texture.wrapV = Texture.WRAP_ADDRESSMODE

        woodMat.diffuseTexture = texture
        woodMat.diffuseColor = new Color3(1, 1, 1)
        woodMat.specularColor = new Color3(0.15, 0.15, 0.15)
        woodMat.specularPower = 16
        woodMat.backFaceCulling = false
        woodMat.twoSidedLighting = true
        mesh.material = woodMat
      })
    }

    const applyDefaultModelMaterials = (targetMeshes: AbstractMesh[]) => {
      const { StandardMaterial } = require('@babylonjs/core')
      if (!defaultModelMaterialRef.current) {
        const mat = new StandardMaterial('defaultModelMat', scene)
        mat.diffuseColor = new Color3(0.7, 0.7, 0.7)
        mat.specularColor = new Color3(0.2, 0.2, 0.2)
        defaultModelMaterialRef.current = mat
      }

      targetMeshes.forEach(mesh => {
        if (!mesh.material) {
          mesh.material = defaultModelMaterialRef.current
        }

        if ((mesh.material as any)?.backFaceCulling !== undefined) {
          ;(mesh.material as any).backFaceCulling = false
        }
      })
    }

    // Don't apply Solid4/Solid6 functions - let applyNamedMaterials handle based on material names
    applyDefaultModelMaterials(meshes)

    // Apply specific materials based on material names from GLB
    const applyNamedMaterials = async (targetMeshes: AbstractMesh[]) => {
      const { StandardMaterial, Texture } = require('@babylonjs/core')

      if (enableDebugLogging) {
        console.log('🎨 === APPLYING NAMED MATERIALS ===')
        console.log(`Processing ${targetMeshes.length} meshes`)
      }

      const fabricMeshes = targetMeshes.filter(mesh =>
        isFabricMaterialName((mesh.material?.name || '').toLowerCase())
      )
      const woodMeshes = targetMeshes.filter(mesh =>
        isWoodMaterialName((mesh.material?.name || '').toLowerCase())
      )
      const fabricProjectionBounds = computeProjectionBounds(fabricMeshes)
      const woodProjectionBounds = computeProjectionBounds(woodMeshes)
      const fabricTextureScale = calculateTextureScaleFromBounds(fabricProjectionBounds)
      const woodTextureScale = calculateTextureScaleFromBounds(woodProjectionBounds)

      for (const mesh of targetMeshes) {
        const originalMaterialName = mesh.material?.name || ''
        const matName = originalMaterialName.toLowerCase()
        let materialKind: 'fabric' | 'wood' | 'plastic' | 'default' = 'default'

        if (enableDebugLogging) {
          console.log(
            `  Mesh: "${mesh.name}" | Material: "${originalMaterialName}" | matName: "${matName}"`
          )
        }

        if (isPlasticMaterialName(matName)) {
          if (enableDebugLogging) {
            console.log(`    ✅ Matched: Black / Plastic - Black`)
          }
          const blackMat = new StandardMaterial(`plasticBlack_${mesh.name}`, scene)
          blackMat.diffuseColor = new Color3(0.02, 0.02, 0.02)
          blackMat.specularColor = new Color3(0.3, 0.3, 0.3)
          blackMat.specularPower = 64
          blackMat.backFaceCulling = false
          mesh.material = blackMat
          materialKind = 'plastic'
        } else if (isFabricMaterialName(matName)) {
          if (enableDebugLogging) {
            console.log(`    ✅ Matched: Fabric (Kvadrat-Moss)`)
          }
          const fabricMat = new StandardMaterial(`kvadratMoss_${mesh.name}`, scene)
          const texture = new Texture(
            '/textures/Kvadrat-Moss-0012-Diffuse-01.jpg',
            scene,
            false,
            true,
            Texture.TRILINEAR_SAMPLINGMODE
          )
          applyTextureQuality(texture, scene)

          await new Promise<void>(resolve => {
            if (texture.isReady()) {
              resolve()
            } else {
              texture.onLoadObservable.addOnce(() => resolve())
            }
          })

          const fabricMeshBounds = computeProjectionBounds([mesh]) || fabricProjectionBounds
          if (fabricMeshBounds) {
            const regenerated = ensureWorldBoxProjectedUVs(mesh, fabricMeshBounds, {
              force: true,
            })
            if (enableDebugLogging && regenerated) {
              console.log(`    ✅ World-projected UVs generated for fabric mesh "${mesh.name}"`)
            }
          }

          texture.uScale = fabricTextureScale
          texture.vScale = fabricTextureScale
          texture.wrapU = Texture.WRAP_ADDRESSMODE
          texture.wrapV = Texture.WRAP_ADDRESSMODE

          fabricMat.diffuseTexture = texture
          fabricMat.diffuseColor = new Color3(1, 1, 1)
          fabricMat.specularColor = new Color3(0.05, 0.05, 0.05)
          fabricMat.specularPower = 4
          fabricMat.backFaceCulling = false
          fabricMat.twoSidedLighting = true
          mesh.material = fabricMat
          materialKind = 'fabric'
        } else if (isWoodMaterialName(matName)) {
          if (enableDebugLogging) {
            console.log(`    ✅ Matched: P4- Oak (wood)`)
          }

          const woodMat = new StandardMaterial(`oakWood_${mesh.name}`, scene)
          const woodTexture = new Texture(
            '/textures/wood-024_oak-european-1_d_03.png',
            scene,
            false,
            true,
            Texture.TRILINEAR_SAMPLINGMODE
          )
          applyTextureQuality(woodTexture, scene)

          await new Promise<void>(resolve => {
            if (woodTexture.isReady()) {
              resolve()
            } else {
              woodTexture.onLoadObservable.addOnce(() => resolve())
            }
          })

          if (woodProjectionBounds) {
            const regenerated = ensureWorldBoxProjectedUVs(mesh, woodProjectionBounds, {
              force: true,
              projection: 'xz',
            })
            if (enableDebugLogging && regenerated) {
              console.log(`    ✅ World-projected UVs generated for wood mesh "${mesh.name}"`)
            }
          }

          woodTexture.uScale = woodTextureScale
          woodTexture.vScale = woodTextureScale
          woodTexture.wrapU = Texture.WRAP_ADDRESSMODE
          woodTexture.wrapV = Texture.WRAP_ADDRESSMODE

          woodMat.diffuseTexture = woodTexture
          woodMat.diffuseColor = new Color3(1, 1, 1)
          woodMat.specularColor = new Color3(0.05, 0.05, 0.05)
          woodMat.specularPower = 4
          woodMat.emissiveColor = new Color3(0, 0, 0)
          woodMat.backFaceCulling = true
          woodMat.twoSidedLighting = true
          mesh.material = woodMat
          materialKind = 'wood'
          if (enableDebugLogging) {
            console.log(`    🪵 Applied Oak wood texture to mesh: "${mesh.name}"`)
          }
        } else if (enableDebugLogging) {
          console.log(`    ❌ No match for material: "${originalMaterialName}"`)
        }

        ;(mesh as any).metadata = {
          ...(mesh as any).metadata,
          originalMaterialName,
          materialKind,
        }
      }

      if (enableDebugLogging) {
        console.log('🎨 === MATERIAL APPLICATION COMPLETE ===')
      }
    }

    await applyNamedMaterials(meshes)

    if (meshes.length === 0) {
      throw new Error(`No meshes found in model: ${modelPath}`)
    }

    // Force compute world matrices before getting bounds
    meshes.forEach(m => m.computeWorldMatrix(true))

    // Calculate bounds
    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }

    // Hide templates and freeze for performance
    meshes.forEach(mesh => {
      mesh.isVisible = false
      mesh.isPickable = false
      mesh.freezeWorldMatrix() // Freeze template meshes for performance
      const existingMeta = (mesh as any).metadata || {}
      ;(mesh as any).metadata = { ...existingMeta, isTemplate: true, modelId }
    })

    const template = { meshes, bounds: { min, max }, sourcePath: modelPath }
    modelTemplates.set(modelId, template)
    return template
  }

  // Calculate scene bounds
  const calculateSceneBounds = () => {
    const scene = sceneRef.current
    if (!scene) return null

    const meshes = scene.meshes.filter(m => m.isVisible && (m as any).metadata?.isPlaced)
    if (meshes.length === 0) return null

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox
      min = Vector3.Minimize(min, bb.minimumWorld)
      max = Vector3.Maximize(max, bb.maximumWorld)
    }
    return { min, max }
  }

  // Calculate local dimensions of a model (independent of rotation)
  const calculateModelDimensions = (root: TransformNode, meshes: AbstractMesh[]) => {
    if (!root || !meshes || meshes.length === 0) return null

    // Force computation
    root.computeWorldMatrix(true)
    meshes.forEach(m => m.computeWorldMatrix(true))

    const rootMatrix = root.getWorldMatrix()
    const inverseRootMatrix = rootMatrix.clone().invert()

    let min = new Vector3(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE)
    let max = new Vector3(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE)
    let hasBounds = false

    meshes.forEach(m => {
      // Skip bounding box meshes
      if (m.name.includes('_bbox')) return

      const boundingInfo = m.getBoundingInfo()
      if (!boundingInfo) return

      // Transform world corners to local space of the root
      const worldCorners = boundingInfo.boundingBox.vectorsWorld
      worldCorners.forEach(corner => {
        const localCorner = Vector3.TransformCoordinates(corner, inverseRootMatrix)
        min = Vector3.Minimize(min, localCorner)
        max = Vector3.Maximize(max, localCorner)
        hasBounds = true
      })
    })

    if (!hasBounds) return null

    return {
      width: max.x - min.x,
      height: max.y - min.y,
      depth: max.z - min.z,
    }
  }

  // Frame camera
  const frameCameraToFit = () => {
    const scene = sceneRef.current
    const camera = cameraRef.current
    if (!scene || !camera) return

    const bounds = calculateSceneBounds()
    if (!bounds) {
      camera.setTarget(Vector3.Zero())
      camera.radius = 20
      return
    }

    const center = Vector3.Center(bounds.min, bounds.max)
    const size = bounds.max.subtract(bounds.min)
    const maxDim = Math.max(size.x, size.y, size.z)

    camera.setTarget(center)
    camera.radius = Math.max(maxDim * 1.8, 15)
  }

  const getBoundsCorners = (min: Vector3, max: Vector3): Vector3[] => [
    new Vector3(min.x, min.y, min.z),
    new Vector3(max.x, min.y, min.z),
    new Vector3(min.x, max.y, min.z),
    new Vector3(max.x, max.y, min.z),
    new Vector3(min.x, min.y, max.z),
    new Vector3(max.x, min.y, max.z),
    new Vector3(min.x, max.y, max.z),
    new Vector3(max.x, max.y, max.z),
  ]

  const getViewBasis = (cameraDir: Vector3, preferredUp: Vector3 = Vector3.Up()) => {
    const normalizedDir = cameraDir.normalize()
    const lookDir = normalizedDir.scale(-1)

    let right = Vector3.Cross(preferredUp, lookDir)
    if (right.lengthSquared() < 0.0001) {
      right = Vector3.Cross(new Vector3(0, 0, 1), lookDir)
    }
    if (right.lengthSquared() < 0.0001) {
      right = Vector3.Cross(new Vector3(1, 0, 0), lookDir)
    }
    right.normalize()

    const up = Vector3.Cross(lookDir, right).normalize()

    return { right, up, cameraDir: normalizedDir }
  }

  const getShortestAnimatedAlpha = (current: number, target: number) => {
    const fullTurn = Math.PI * 2
    let delta = (target - current) % fullTurn
    if (delta > Math.PI) delta -= fullTurn
    if (delta < -Math.PI) delta += fullTurn
    return current + delta
  }

  const getFittedCameraPose = (
    bounds: { min: Vector3; max: Vector3 },
    camera: ArcRotateCamera,
    cameraDir: Vector3,
    preferredUp: Vector3 = Vector3.Up()
  ) => {
    const target = Vector3.Center(bounds.min, bounds.max)
    const corners = getBoundsCorners(bounds.min, bounds.max)
    const { right, up, cameraDir: normalizedDir } = getViewBasis(cameraDir, preferredUp)

    const engine = camera.getScene().getEngine()
    const renderHeight = Math.max(engine.getRenderHeight(), 1)
    const aspect = Math.max(engine.getRenderWidth() / renderHeight, 0.01)
    const tanHalfVerticalFov = Math.max(Math.tan(camera.fov / 2), 0.01)
    const tanHalfHorizontalFov = tanHalfVerticalFov * aspect

    let requiredDistance = 0

    corners.forEach(corner => {
      const rel = corner.subtract(target)
      const projectedX = Math.abs(Vector3.Dot(rel, right))
      const projectedY = Math.abs(Vector3.Dot(rel, up))
      const depthTowardCamera = Vector3.Dot(rel, normalizedDir)

      requiredDistance = Math.max(
        requiredDistance,
        depthTowardCamera + projectedX / tanHalfHorizontalFov,
        depthTowardCamera + projectedY / tanHalfVerticalFov
      )
    })

    const padding = 1.12
    const minRadius = 6
    const maxYComponent = 0.995
    const clampedY = Math.max(-maxYComponent, Math.min(maxYComponent, normalizedDir.y))

    return {
      target,
      radius: Math.max(requiredDistance * padding, minRadius),
      alpha: Math.atan2(normalizedDir.z, normalizedDir.x),
      beta: Math.acos(clampedY),
    }
  }

  // Camera view presets with smooth animation
  const setCameraView = (view: 'front' | 'top' | 'left' | 'right' | 'center') => {
    const camera = cameraRef.current
    const scene = sceneRef.current
    if (!camera || !scene) return

    const bounds = calculateSceneBounds()
    // Import Animation for smooth transitions
    const { Animation } = require('@babylonjs/core')
    const viewDirections: Record<typeof view, { dir: Vector3; up?: Vector3 }> = {
      front: { dir: new Vector3(0, 0.14, 1) },
      top: { dir: new Vector3(0, 1, 0.001), up: new Vector3(0, 0, -1) },
      left: { dir: new Vector3(-1, 0.14, 0) },
      right: { dir: new Vector3(1, 0.14, 0) },
      center: { dir: new Vector3(1, 0.72, 1) },
    }

    const fallbackPoses: Record<
      typeof view,
      { target: Vector3; alpha: number; beta: number; radius: number }
    > = {
      front: { target: Vector3.Zero(), alpha: Math.PI / 2, beta: 1.43, radius: 20 },
      top: { target: Vector3.Zero(), alpha: Math.PI / 2, beta: 0.12, radius: 20 },
      left: { target: Vector3.Zero(), alpha: Math.PI, beta: 1.43, radius: 20 },
      right: { target: Vector3.Zero(), alpha: 0, beta: 1.43, radius: 20 },
      center: { target: Vector3.Zero(), alpha: Math.PI / 4, beta: Math.PI / 3, radius: 20 },
    }

    const targetPose = bounds
      ? getFittedCameraPose(bounds, camera, viewDirections[view].dir, viewDirections[view].up)
      : fallbackPoses[view]

    const targetAlpha = getShortestAnimatedAlpha(camera.alpha, targetPose.alpha)
    const targetBeta = Math.min(
      camera.upperBetaLimit ?? Math.PI / 2 - 0.1,
      Math.max(camera.lowerBetaLimit ?? 0.1, targetPose.beta)
    )
    const targetRadius = Math.min(
      camera.upperRadiusLimit ?? Number.MAX_SAFE_INTEGER,
      Math.max(camera.lowerRadiusLimit ?? 3, targetPose.radius)
    )

    // Animate camera target
    const targetAnimation = new Animation(
      'cameraTargetAnimation',
      'target',
      60,
      Animation.ANIMATIONTYPE_VECTOR3,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    targetAnimation.setKeys([
      { frame: 0, value: camera.target.clone() },
      { frame: 60, value: targetPose.target },
    ])

    // Animate alpha (horizontal rotation)
    const alphaAnimation = new Animation(
      'cameraAlphaAnimation',
      'alpha',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    alphaAnimation.setKeys([
      { frame: 0, value: camera.alpha },
      { frame: 60, value: targetAlpha },
    ])

    // Animate beta (vertical rotation)
    const betaAnimation = new Animation(
      'cameraBetaAnimation',
      'beta',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    betaAnimation.setKeys([
      { frame: 0, value: camera.beta },
      { frame: 60, value: targetBeta },
    ])

    // Animate radius (zoom)
    const radiusAnimation = new Animation(
      'cameraRadiusAnimation',
      'radius',
      60,
      Animation.ANIMATIONTYPE_FLOAT,
      Animation.ANIMATIONLOOPMODE_CONSTANT
    )
    radiusAnimation.setKeys([
      { frame: 0, value: camera.radius },
      { frame: 60, value: targetRadius },
    ])

    // Apply easing for smooth animation
    const easingFunction = new (require('@babylonjs/core').CubicEase)()
    easingFunction.setEasingMode(require('@babylonjs/core').EasingFunction.EASINGMODE_EASEINOUT)

    targetAnimation.setEasingFunction(easingFunction)
    alphaAnimation.setEasingFunction(easingFunction)
    betaAnimation.setEasingFunction(easingFunction)
    radiusAnimation.setEasingFunction(easingFunction)

    // Run animations
    scene.beginDirectAnimation(
      camera,
      [targetAnimation, alphaAnimation, betaAnimation, radiusAnimation],
      0,
      60,
      false
    )

    setShowCameraMenu(false)
  }

  // Toggle fullscreen on the whole app so overlays stay visible
  const toggleFullscreen = () => {
    const targetElement = appContainerRef.current ?? viewerContainerRef.current
    if (!targetElement) return

    if (!document.fullscreenElement) {
      targetElement.requestFullscreen().catch(err => {
        console.error('Error attempting to enable fullscreen:', err)
      })
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen()
      }
    }
  }

  // Preview model with bounding box
  const previewModel = async (modelId: number) => {
    const scene = sceneRef.current
    if (!scene) return

    // Clear previous preview
    clearPreview()

    setIsLoading(true)
    try {
      const template = await loadModelTemplate(modelId)
      const { bounds } = template

      // Create preview bounding box
      const previewRoot = new TransformNode(`preview_${modelId}`, scene)
      ;(previewRoot as any).metadata = { isPreview: true, modelId }

      const center = Vector3.Center(bounds.min, bounds.max)
      const width = bounds.max.x - bounds.min.x
      const height = bounds.max.y - bounds.min.y
      const depth = bounds.max.z - bounds.min.z

      // Position preview
      const sceneBounds = calculateSceneBounds()
      let posX = 0
      if (sceneBounds) {
        if (placementMode === 'left') {
          posX = sceneBounds.min.x - width / 2 - 0.5
        } else {
          posX = sceneBounds.max.x + width / 2 + 0.5
        }
        previewRoot.position.z = (sceneBounds.min.z + sceneBounds.max.z) / 2
      }
      previewRoot.position.x = posX
      previewRoot.position.y = center.y

      // Create bounding box wireframe
      const halfW = width / 2
      const halfH = height / 2
      const halfD = depth / 2

      const lines: Vector3[][] = [
        // Bottom
        [new Vector3(-halfW, -halfH, -halfD), new Vector3(halfW, -halfH, -halfD)],
        [new Vector3(halfW, -halfH, -halfD), new Vector3(halfW, -halfH, halfD)],
        [new Vector3(halfW, -halfH, halfD), new Vector3(-halfW, -halfH, halfD)],
        [new Vector3(-halfW, -halfH, halfD), new Vector3(-halfW, -halfH, -halfD)],
        // Top
        [new Vector3(-halfW, halfH, -halfD), new Vector3(halfW, halfH, -halfD)],
        [new Vector3(halfW, halfH, -halfD), new Vector3(halfW, halfH, halfD)],
        [new Vector3(halfW, halfH, halfD), new Vector3(-halfW, halfH, halfD)],
        [new Vector3(-halfW, halfH, halfD), new Vector3(-halfW, halfH, -halfD)],
        // Verticals
        [new Vector3(-halfW, -halfH, -halfD), new Vector3(-halfW, halfH, -halfD)],
        [new Vector3(halfW, -halfH, -halfD), new Vector3(halfW, halfH, -halfD)],
        [new Vector3(halfW, -halfH, halfD), new Vector3(halfW, halfH, halfD)],
        [new Vector3(-halfW, -halfH, halfD), new Vector3(-halfW, halfH, halfD)],
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(`previewBbox_${modelId}`, { lines }, scene)
      ;(bboxMesh as any).color = new Color3(0.2, 0.5, 1)
      bboxMesh.isPickable = false
      bboxMesh.isVisible = false // Hide preview bounding box
      bboxMesh.parent = previewRoot

      setSelectedModelId(modelId)

      if (settings.cameraAutoFraming) {
        frameCameraToFit()
      }
    } catch (err) {
      console.error('Error previewing model:', err)
    } finally {
      setIsLoading(false)
    }
  }

  // Clear preview
  const clearPreview = () => {
    const scene = sceneRef.current
    if (!scene) return

    const previews = scene.transformNodes.filter(n => (n as any).metadata?.isPreview)
    previews.forEach(p => p.dispose())
  }

  // Add model to canvas with proper edge-to-edge snapping
  // Wrapped with mutex to prevent race conditions when adding models in quick succession
  const addModel = async (
    modelId: number,
    options?: { applyLastFabric?: boolean }
  ): Promise<string | undefined> => {
    // Serialize concurrent calls to prevent lost updates to placedModelsRef
    let resolveOuter: () => void
    const prevMutex = addModelMutexRef.current
    addModelMutexRef.current = new Promise<void>(resolve => {
      resolveOuter = resolve
    })
    await prevMutex

    // Auto-collapse mobile panel
    setPanelExpanded(false)

    const scene = sceneRef.current
    if (!scene) {
      resolveOuter!()
      return undefined
    }

    setIsLoading(true)
    try {
      // Check if this model is an accessory EARLY so we can handle placement differently
      const product =
        catalogProductsRef.current.find(p => p.id === modelId) ||
        allProductsRef.current.find(p => p.id === modelId)
      const isAccessory = product?.accessory ?? false

      if (enableDebugLogging) {
        console.log(`Adding model ${modelId}: isAccessory=${isAccessory}, product=`, product?.name)
      }

      const template = await loadModelTemplate(modelId)
      const { meshes: templateMeshes } = template

      // Create instance
      const count = (placedCounts[modelId] || 0) + 1
      // Use a globally incrementing counter + timestamp to guarantee unique IDs even when adding models in quick succession
      instanceIdCounterRef.current += 1
      const instanceId = `model_${modelId}_${instanceIdCounterRef.current}_${Date.now()}`
      const instanceRoot = new TransformNode(instanceId, scene)
      ;(instanceRoot as any).metadata = { isPlacedRoot: true, modelId, instanceId }

      // Clone meshes - keep their original relative positions
      const clonedMeshes: AbstractMesh[] = []

      templateMeshes.forEach((templateMesh, idx) => {
        try {
          let clone: AbstractMesh | null = null

          // GLTF duplicate nodes may arrive as InstancedMesh (for example the
          // second Solid2 in QUL CONSOLE 45DEG). If we clone those instances
          // directly they keep pointing at the hidden template source mesh and
          // disappear, so we rebuild them as real meshes with the instance's
          // world transform baked into local transform.
          if (templateMesh.getClassName() === 'InstancedMesh' && (templateMesh as any).sourceMesh) {
            const sourceMesh = (templateMesh as any).sourceMesh as Mesh
            const meshClone = sourceMesh.clone(`${instanceId}_mesh_${idx}`, instanceRoot)
            if (meshClone) {
              templateMesh.computeWorldMatrix(true)
              const clonedScale = new Vector3(1, 1, 1)
              const clonedRotation = new Quaternion()
              const clonedPosition = new Vector3(0, 0, 0)
              templateMesh.getWorldMatrix().decompose(
                clonedScale,
                clonedRotation,
                clonedPosition
              )
              meshClone.position = clonedPosition
              meshClone.scaling = clonedScale
              meshClone.rotationQuaternion = clonedRotation
              clone = meshClone
            }
          } else {
            clone = templateMesh.clone(`${instanceId}_mesh_${idx}`, instanceRoot)
          }

          if (clone) {
            if (templateMesh.getClassName() !== 'InstancedMesh') {
              // Reset position/rotation/scaling since transforms are baked into vertices
              clone.position = Vector3.Zero()
              clone.rotation = Vector3.Zero()
              clone.rotationQuaternion = null
              clone.scaling = new Vector3(1, 1, 1)
            }
            clone.isVisible = true
            clone.isPickable = true // Always pickable now
            const baseMeta = (templateMesh as any).metadata || {}
            ;(clone as any).metadata = {
              ...baseMeta,
              isPlaced: true,
              modelId,
              instanceId,
            }
            clonedMeshes.push(clone)
          } else {
            console.warn(`Failed to clone mesh ${idx} for model ${modelId}`)
          }
        } catch (err) {
          console.error(`Error cloning mesh ${idx}:`, err)
        }
      })

      // Check if we have any cloned meshes
      if (clonedMeshes.length === 0) {
        console.error('No meshes were cloned for model', modelId)
        resolveOuter!()
        return undefined
      }

      // Force compute world matrix
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => m.computeWorldMatrix(true))

      // Get the actual bounding box of this new instance at current position
      let instMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let instMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        instMin = Vector3.Minimize(instMin, bb.minimumWorld)
        instMax = Vector3.Maximize(instMax, bb.maximumWorld)
      }

      // First, center this model at origin (so its bounding box center is at 0,0,0)
      const instCenter = Vector3.Center(instMin, instMax)
      instanceRoot.position.x = -instCenter.x
      instanceRoot.position.z = -instCenter.z
      // Position Y so the bottom of the model is at ground level (y=0)
      instanceRoot.position.y = -instMin.y

      // Recompute bounds after centering
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => m.computeWorldMatrix(true))

      instMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      instMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        instMin = Vector3.Minimize(instMin, bb.minimumWorld)
        instMax = Vector3.Maximize(instMax, bb.maximumWorld)
      }

      // ANCHOR COMPUTATION: model is at identity pose (origin, rotation.y=0).
      // Compute anchors now so localPosition/localDirection are in true model-local space.
      const modelAnchors = computeModelAnchors(instanceRoot, scene, modelId)
      if (modelAnchors.length > 0) {
        anchorDataRef.current.set(instanceId, {
          instanceId,
          modelId,
          anchors: modelAnchors,
          isRoot: isReferenceRootModel(modelId),
        })
      }

      // Calculate where to position this model
      const sceneBounds = calculateSceneBounds()
      const gap = 0.02 // Tiny gap so model starts within snap range
      let connectorPlaced = false // Track if anchor-based placement was used

      // ACCESSORY PLACEMENT: If this is an accessory, place it on top of a SEAT model
      // (not consoles, partitions, etc.) using bounding-box alignment
      if (isAccessory && placedModelsRef.current.length > 0) {
        // Find target SEAT model to place accessory on top of
        let targetModel: PlacedModel | null = null

        // Helper to check if a model is a SEAT (not console, partition, screen, etc.)
        const isSeatModel = (modelId: number): boolean => {
          const prod =
            catalogProductsRef.current.find(p => p.id === modelId) ||
            allProductsRef.current.find(p => p.id === modelId)
          if (!prod) return false
          const name = prod.name?.toUpperCase() || ''
          // Only target SEAT models, not CONSOLE, PARTITION, SCREEN, TABLE, POWER, etc.
          return name.includes('SEAT')
        }

        // First, try the currently selected model if it's a SEAT
        if (selectedInstanceId) {
          const selected = placedModelsRef.current.find(m => m.id === selectedInstanceId)
          if (selected && isSeatModel(selected.modelId)) {
            targetModel = selected
          }
        }

        // If no selected seat, find the best SEAT target
        if (!targetModel) {
          // Find SEAT models only (exclude consoles, partitions, accessories, etc.)
          const seatTargets = placedModelsRef.current.filter(m => isSeatModel(m.modelId))

          // Use the last placed seat model
          if (seatTargets.length > 0) {
            targetModel = seatTargets[seatTargets.length - 1]
          }
        }

        // If still no target, place on the highest non-accessory surface available
        if (!targetModel) {
          const candidates = placedModelsRef.current.filter(m => !m.isAccessory)
          if (candidates.length > 0) {
            targetModel = candidates.reduce((highest, m) => {
              const hMax = highest.boundingBox.max.y
              const mMax = m.boundingBox.max.y
              return mMax > hMax ? m : highest
            })
          }
        }

        if (targetModel) {
          // Get LIVE world-space bounding box from the target model's meshes
          const targetMeshes = scene.meshes.filter(
            m =>
              (m.parent === targetModel.rootNode || m.parent?.parent === targetModel.rootNode) &&
              m.isVisible &&
              !m.name?.includes('_bbox')
          )

          let targetMin = targetModel.boundingBox.min.clone()
          let targetMax = targetModel.boundingBox.max.clone()

          if (targetMeshes.length > 0) {
            targetMeshes.forEach(m => m.computeWorldMatrix(true))
            targetMin = targetMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
            targetMax = targetMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
            for (let i = 1; i < targetMeshes.length; i++) {
              const bb = targetMeshes[i].getBoundingInfo().boundingBox
              targetMin = Vector3.Minimize(targetMin, bb.minimumWorld)
              targetMax = Vector3.Maximize(targetMax, bb.maximumWorld)
            }
          }

          const fallbackSeatTopY = getSeatSurfaceHeight(
            targetModel.modelId,
            targetMin.y,
            targetMax.y
          )

          // Accessory size in world space (after centering at origin)
          const accessoryHalfW = (instMax.x - instMin.x) / 2
          const accessoryHalfD = (instMax.z - instMin.z) / 2

          const clamp = (value: number, min: number, max: number) => {
            if (min > max) return (min + max) / 2
            return Math.max(min, Math.min(max, value))
          }

          // Use target center, but clamp so accessory bounds stay within target bounds
          const targetCenterX = (targetMin.x + targetMax.x) / 2
          const targetCenterZ = (targetMin.z + targetMax.z) / 2

          // ADVANCED: Pick an initial placement point by sampling a grid of vertical rays over the target.
          // Seat models include tall backrests; a naive bbox center can land on the back instead of the cushion.
          const safeMinX = targetMin.x + accessoryHalfW
          const safeMaxX = targetMax.x - accessoryHalfW
          const safeMinZ = targetMin.z + accessoryHalfD
          const safeMaxZ = targetMax.z - accessoryHalfD

          const gridCount: number = 5
          const expectedSurfaceY = fallbackSeatTopY
          // Only consider hits reasonably close to the expected cushion/armrest height,
          // to avoid selecting the backrest top (too high) or base geometry (too low).
          const minSurfaceY = Math.max(targetMin.y + 0.1, expectedSurfaceY - 0.35)
          const maxSurfaceY = Math.min(targetMax.y - 0.1, expectedSurfaceY + 0.35)

          const axisSample = (min: number, max: number, idx: number) =>
            gridCount === 1 ? (min + max) / 2 : min + (max - min) * (idx / (gridCount - 1))

          let bestCushionSample: { x: number; z: number; y: number } | null = null

          if (safeMaxX >= safeMinX && safeMaxZ >= safeMinZ) {
            for (let xi = 0; xi < gridCount; xi++) {
              const sampleX = axisSample(safeMinX, safeMaxX, xi)
              for (let zi = 0; zi < gridCount; zi++) {
                const sampleZ = axisSample(safeMinZ, safeMaxZ, zi)
                const sampleY = findTopUpFacingSurfaceYAtXZ(
                  scene,
                  targetModel.rootNode,
                  sampleX,
                  sampleZ
                )
                if (sampleY === null) continue
                if (sampleY < minSurfaceY || sampleY > maxSurfaceY) continue

                if (!bestCushionSample) {
                  bestCushionSample = { x: sampleX, z: sampleZ, y: sampleY }
                  continue
                }

                const bestScore = Math.abs(bestCushionSample.y - expectedSurfaceY)
                const score = Math.abs(sampleY - expectedSurfaceY)

                // Prefer the hit closest to the expected surface height (cushion/armrest),
                // then prefer closer to the model's bbox center to avoid edge cases.
                if (score < bestScore - 0.01) {
                  bestCushionSample = { x: sampleX, z: sampleZ, y: sampleY }
                } else if (Math.abs(score - bestScore) <= 0.02) {
                  const d = Math.abs(sampleX - targetCenterX) + Math.abs(sampleZ - targetCenterZ)
                  const bestD =
                    Math.abs(bestCushionSample.x - targetCenterX) +
                    Math.abs(bestCushionSample.z - targetCenterZ)
                  if (d < bestD) {
                    bestCushionSample = { x: sampleX, z: sampleZ, y: sampleY }
                  }
                }
              }
            }
          }

          const desiredCenterX = bestCushionSample?.x ?? clamp(targetCenterX, safeMinX, safeMaxX)
          const desiredCenterZ = bestCushionSample?.z ?? clamp(targetCenterZ, safeMinZ, safeMaxZ)

          const targetTopY =
            bestCushionSample?.y ??
            findTopUpFacingSurfaceYAtXZ(
              scene,
              targetModel.rootNode,
              desiredCenterX,
              desiredCenterZ
            ) ??
            fallbackSeatTopY

          // Calculate current accessory center in world space
          const currentCenterX = (instMin.x + instMax.x) / 2
          const currentCenterZ = (instMin.z + instMax.z) / 2

          if (enableDebugLogging) {
            console.log('Accessory placement debug:')
            console.log(
              `  Current center: (${currentCenterX.toFixed(3)}, ${currentCenterZ.toFixed(3)})`
            )
            console.log(
              `  Desired center: (${desiredCenterX.toFixed(3)}, ${desiredCenterZ.toFixed(3)})`
            )
            console.log(
              `  Current root pos: (${instanceRoot.position.x.toFixed(3)}, ${instanceRoot.position.y.toFixed(3)}, ${instanceRoot.position.z.toFixed(3)})`
            )
          }

          // Move the root so that the accessory center ends up at the desired position
          // The accessory center in world space is: root.position + (center offset from root)
          // So: desiredCenter = root.position + centerOffset
          // Therefore: root.position = desiredCenter - centerOffset
          // But centerOffset = currentCenter - root.position (since currentCenter = root.position + centerOffset)
          // So we need: root.position += (desiredCenter - currentCenter)
          instanceRoot.position.x += desiredCenterX - currentCenterX
          instanceRoot.position.z += desiredCenterZ - currentCenterZ

          if (enableDebugLogging) {
            console.log(
              `  New root pos after XZ: (${instanceRoot.position.x.toFixed(3)}, ${instanceRoot.position.y.toFixed(3)}, ${instanceRoot.position.z.toFixed(3)})`
            )
          }

          // CRITICAL: Update world matrices BEFORE calculating bottom offset
          // This ensures we get accurate world-space bounding box data
          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          // Place bottom of accessory on the seat cushion surface.
          // Get the current bottom Y and calculate offset needed
          const { bottomY, bottomOffset } = getAccessoryBottomData(instanceRoot, scene)

          if (enableDebugLogging) {
            console.log(`  Target surface Y: ${targetTopY.toFixed(3)}`)
            console.log(`  Current bottom Y: ${bottomY.toFixed(3)}`)
            console.log(`  Bottom offset: ${bottomOffset.toFixed(3)}`)
          }

          // We want bottomY to equal targetTopY
          // bottomY = root.position.y + bottomOffset
          // targetTopY = new_root.position.y + bottomOffset
          // new_root.position.y = targetTopY - bottomOffset
          instanceRoot.position.y = targetTopY - bottomOffset

          if (enableDebugLogging) {
            console.log(`  Final root Y: ${instanceRoot.position.y.toFixed(3)}`)
          }

          // Update world matrices again after Y positioning
          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          if (enableDebugLogging) {
            console.log(
              `Placing accessory on seat surface: targetTopY=${targetTopY}, bottomOffset=${bottomOffset}, finalRootY=${instanceRoot.position.y}`
            )
            console.log(`Target model bounds: min.y=${targetMin.y}, max.y=${targetMax.y}`)
          }
        } else {
          // No SEAT found - place accessory on the ground at origin or near scene
          // User can drag it to desired location (ground or on top of models)

          // Calculate current accessory center in world space
          const currentCenterX = (instMin.x + instMax.x) / 2
          const currentCenterZ = (instMin.z + instMax.z) / 2

          let desiredX = 0
          let desiredZ = 0

          if (sceneBounds) {
            // Place near the scene center
            desiredX = (sceneBounds.min.x + sceneBounds.max.x) / 2
            desiredZ = (sceneBounds.min.z + sceneBounds.max.z) / 2
          }

          // Move the root so accessory center ends up at desired position
          instanceRoot.position.x += desiredX - currentCenterX
          instanceRoot.position.z += desiredZ - currentCenterZ

          // CRITICAL: Update world matrices BEFORE calculating ground position
          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          // Calculate the actual bottom offset using getAccessoryBottomData for consistency
          const { bottomOffset } = getAccessoryBottomData(instanceRoot, scene)
          // Place bottom at ground level (Y = 0)
          instanceRoot.position.y = 0 - bottomOffset

          // Update world matrices after Y positioning
          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          if (enableDebugLogging) {
            console.log('No SEAT found - placing accessory on ground. Drag to move.')
          }
        }
      } else if (sceneBounds && placedModelsRef.current.length > 0) {
        // ================================================================
        // ANCHOR-BASED PLACEMENT (deterministic, drift-free)
        // ================================================================
        // Model is currently at identity (origin, rotation=0) after centering.
        // Compute anchors at identity pose so localPosition/localDirection are correct.
        const newAnchors = computeModelAnchors(instanceRoot, scene, modelId)

        if (newAnchors.length > 0 && anchorDataRef.current.size > 0) {
          // Find best compatible anchor on an existing model
          const match = findBestAnchorMatch(
            instanceId,
            newAnchors,
            instanceRoot.position,
            instanceRoot.rotation.y,
            Infinity // No distance limit for auto-placement
          )

          if (match) {
            // Compute exact transform from anchor frames
            const snap = computeAnchorSnapTransform(
              match.newAnchor,
              match.existAnchor,
              match.existPos,
              match.existRotY,
              modelId,
              anchorDataRef.current.get(match.existInstanceId)?.modelId
            )

            instanceRoot.rotation.y = snap.rotationY
            instanceRoot.position.x = snap.position.x
            instanceRoot.position.z = snap.position.z
            instanceRoot.computeWorldMatrix(true)
            clonedMeshes.forEach(m => {
              m.computeWorldMatrix(true)
              if ('refreshBoundingInfo' in m) {
                ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
              }
            })

            // Register the connection in the graph
            addAnchorConnection(
              match.existInstanceId,
              match.existAnchor.id,
              instanceId,
              match.newAnchor.id
            )
            connectorPlaced = true

            // Recompute entire chain from root to eliminate drift
            recomputeConnectionChain(scene)
          }
        }

        // If no anchor match, try rough AABB placement as fallback
        if (!connectorPlaced) {
          if (placementMode === 'left') {
            const offsetX = sceneBounds.min.x - instMax.x - gap
            instanceRoot.position.x += offsetX
          } else if (placementMode === 'alternate') {
            const totalPlaced = placedModelsRef.current.length
            if (totalPlaced % 2 === 0) {
              const offsetX = sceneBounds.max.x - instMin.x + gap
              instanceRoot.position.x += offsetX
            } else {
              const offsetX = sceneBounds.min.x - instMax.x - gap
              instanceRoot.position.x += offsetX
            }
          } else {
            const offsetX = sceneBounds.max.x - instMin.x + gap
            instanceRoot.position.x += offsetX
          }
          const sceneZCenter = (sceneBounds.min.z + sceneBounds.max.z) / 2
          const instZCenter = (instMin.z + instMax.z) / 2
          instanceRoot.position.z += sceneZCenter - instZCenter
        }
      } else {
        // First model - place at origin
        instanceRoot.position.x = 0
        instanceRoot.position.z = 0
      }

      // Recompute bounds after positioning
      instanceRoot.computeWorldMatrix(true)
      clonedMeshes.forEach(m => {
        m.computeWorldMatrix(true)
        if ('refreshBoundingInfo' in m) {
          ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
        }
      })

      if (clonedMeshes.length === 0) {
        console.error('No meshes available after positioning')
        resolveOuter!()
        return undefined
      }

      let newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
      let newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
      for (let i = 1; i < clonedMeshes.length; i++) {
        const bb = clonedMeshes[i].getBoundingInfo().boundingBox
        newMin = Vector3.Minimize(newMin, bb.minimumWorld)
        newMax = Vector3.Maximize(newMax, bb.maximumWorld)
      }

      // CRITICAL: Ensure model sits exactly on ground (y=0)
      // This is the final adjustment after all positioning
      // EXCEPT for accessories which are placed on top of other models

      // Only adjust to ground for non-accessories
      if (!isAccessory) {
        const yAdjustment = -newMin.y
        if (Math.abs(yAdjustment) > 0.0001) {
          instanceRoot.position.y += yAdjustment

          // Force update
          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          // Recalculate bounds after ground adjustment
          newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
          for (let i = 1; i < clonedMeshes.length; i++) {
            const bb = clonedMeshes[i].getBoundingInfo().boundingBox
            newMin = Vector3.Minimize(newMin, bb.minimumWorld)
            newMax = Vector3.Maximize(newMax, bb.maximumWorld)
          }
        }
      }

      // Prevent overlaps on initial placement
      // Skip collision push-out for accessories since they're intentionally placed on top
      if (!isAccessory) {
        const initialCollision = checkAdvancedCollision(instanceRoot, instanceRoot.position, scene)
        if (initialCollision.hasCollision && initialCollision.pushOutVector) {
          resolveCollisionWithPushOut(instanceRoot, initialCollision.pushOutVector, false)

          instanceRoot.computeWorldMatrix(true)
          clonedMeshes.forEach(m => {
            m.computeWorldMatrix(true)
            if ('refreshBoundingInfo' in m) {
              ;(m as any).refreshBoundingInfo({ applySkeleton: false, applyMorph: false })
            }
          })

          newMin = clonedMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone()
          newMax = clonedMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone()
          for (let i = 1; i < clonedMeshes.length; i++) {
            const bb = clonedMeshes[i].getBoundingInfo().boundingBox
            newMin = Vector3.Minimize(newMin, bb.minimumWorld)
            newMax = Vector3.Maximize(newMax, bb.maximumWorld)
          }
        }
      }

      // Create bounding box
      const bboxLines: Vector3[][] = [
        [new Vector3(newMin.x, newMin.y, newMin.z), new Vector3(newMax.x, newMin.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMin.z), new Vector3(newMax.x, newMin.y, newMax.z)],
        [new Vector3(newMax.x, newMin.y, newMax.z), new Vector3(newMin.x, newMin.y, newMax.z)],
        [new Vector3(newMin.x, newMin.y, newMax.z), new Vector3(newMin.x, newMin.y, newMin.z)],
        [new Vector3(newMin.x, newMax.y, newMin.z), new Vector3(newMax.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMax.y, newMin.z), new Vector3(newMax.x, newMax.y, newMax.z)],
        [new Vector3(newMax.x, newMax.y, newMax.z), new Vector3(newMin.x, newMax.y, newMax.z)],
        [new Vector3(newMin.x, newMax.y, newMax.z), new Vector3(newMin.x, newMax.y, newMin.z)],
        [new Vector3(newMin.x, newMin.y, newMin.z), new Vector3(newMin.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMin.z), new Vector3(newMax.x, newMax.y, newMin.z)],
        [new Vector3(newMax.x, newMin.y, newMax.z), new Vector3(newMax.x, newMax.y, newMax.z)],
        [new Vector3(newMin.x, newMin.y, newMax.z), new Vector3(newMin.x, newMax.y, newMax.z)],
      ]

      const bboxMesh = MeshBuilder.CreateLineSystem(
        `${instanceId}_bbox`,
        { lines: bboxLines },
        scene
      )
      ;(bboxMesh as any).color = new Color3(0.2, 0.8, 0.3) // Default green
      bboxMesh.isPickable = false
      bboxMesh.isVisible = false // Hide bounding box

      // Select the new model
      setSelectedInstanceId(instanceId)
      setSelectedInstanceIds([]) // Clear multi-selection when adding new model
      updateBoundingBoxColors(scene, instanceId, [])

      // Auto snap newly added model to nearest neighbor
      // Skip for connector-placed models — they're already precisely aligned.
      if (!isAccessory && !connectorPlaced) {
        applyFinalSnap(instanceRoot, scene, { auto: true })
      }

      // Add all meshes to shadow generator - creates unified shadow for entire model
      const shadowGen = shadowGeneratorRef.current
      if (shadowGen) {
        const shadowMap = shadowGen.getShadowMap()
        const renderList = shadowMap?.renderList

        if (enableDebugLogging) {
          console.log(
            '🌑 Adding shadow casters for model:',
            modelId,
            'meshes:',
            clonedMeshes.length
          )
        }

        // Add each mesh as shadow caster (not TransformNode - it doesn't have getBoundingInfo)
        clonedMeshes.forEach(mesh => {
          if (mesh) {
            mesh.isVisible = true
            mesh.receiveShadows = false // Only ground receives shadows
            shadowGen.addShadowCaster(mesh)
            if (enableDebugLogging) {
              console.log('  ✓ Added shadow caster:', mesh.name)
            }
            if (renderList && !renderList.includes(mesh)) {
              renderList.push(mesh)
            }
          }
        })

        if (enableDebugLogging) {
          console.log('🌑 Shadow render list size:', renderList?.length || 0)
        }
        if (shadowMap) shadowMap.refreshRate = 1
      } else {
        console.warn('⚠️ Shadow generator not available!')
      }

      // Store placed model (isAccessory was already determined at the start of addModel)
      const placedModel: PlacedModel = {
        id: instanceId,
        modelId,
        rootNode: instanceRoot,
        meshes: clonedMeshes,
        boundingBox: { min: newMin, max: newMax },
        isAccessory,
      }

      placedModelsRef.current = [...placedModelsRef.current, placedModel]
      setPlacedCounts(prev => ({ ...prev, [modelId]: count }))

      // Auto-apply last selected fabric to the new model
      if (options?.applyLastFabric !== false && lastSelectedFabricRef.current) {
        await applyMaterial(lastSelectedFabricRef.current, { instanceId, silent: true })
      }

      // Push to undo stack
      pushUndo({ type: 'add', instanceId, modelId })

      // Clear preview
      clearPreview()

      if (settings.cameraAutoFraming) {
        frameCameraToFit()
      }

      // Update total dimensions
      requestMeasurementUpdate()
      return instanceId
    } catch (err) {
      console.error('Error adding model:', err)
      return undefined
    } finally {
      setIsLoading(false)
      resolveOuter!()
    }
  }

  // Remove model by instance ID (also removes entire group if model is grouped)
  const removeModelByInstanceId = (instanceId: string, removeEntireGroup: boolean = true) => {
    const scene = sceneRef.current
    if (!scene) return

    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Get all models to remove (either just this one or the entire group)
    let modelsToRemove: PlacedModel[] = [model]
    if (removeEntireGroup && model.groupId) {
      const groupedModels = getGroupedModels(model.groupId)
      if (groupedModels.length > 1) modelsToRemove = groupedModels
    }

    // Remove each model
    modelsToRemove.forEach(m => {
      // Remove bounding box
      const bboxMesh = scene.getMeshByName(`${m.id}_bbox`)
      if (bboxMesh) bboxMesh.dispose()

      // Dispose root node
      m.rootNode.dispose()
    })

    // Get IDs of removed models
    const removedIds = new Set(modelsToRemove.map(m => m.id))

    // Clean up anchor graph for removed models
    removedIds.forEach(id => removeInstanceAnchors(id))

    // Update refs and state
    placedModelsRef.current = placedModelsRef.current.filter(m => !removedIds.has(m.id))

    // Update placed counts
    const countUpdates: Record<number, number> = {}
    modelsToRemove.forEach(m => {
      countUpdates[m.modelId] = Math.max(0, (placedCounts[m.modelId] || 0) - 1)
    })
    setPlacedCounts(prev => ({ ...prev, ...countUpdates }))

    // Keep group metadata in sync after removals.
    setModelGroups(prev => {
      const updatedGroups = prev
        .map(group => ({
          ...group,
          modelIds: group.modelIds.filter(id => !removedIds.has(id)),
        }))
        .filter(group => group.modelIds.length > 1)
      return normalizeModelGroups(updatedGroups)
    })

    // Clear selection if any of the removed models was selected
    if (removedIds.has(selectedInstanceId || '')) {
      setSelectedInstanceId(null)
    }
    setSelectedInstanceIds(prev => prev.filter(id => !removedIds.has(id)))

    if (settings.cameraAutoFraming) {
      frameCameraToFit()
    }

    requestMeasurementUpdate()
  }

  // Rotate model (or entire group if model is grouped)
  const rotateModel = (
    instanceId: string,
    degrees: number,
    rotateEntireGroup: boolean = true,
    skipUndo: boolean = false
  ) => {
    const scene = sceneRef.current
    if (!scene) return

    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Push to undo stack before rotating (unless this is an undo operation itself)
    if (!skipUndo) {
      pushUndo({
        type: 'rotate',
        instanceId,
        modelId: model.modelId,
        previousRotationY: model.rootNode.rotation.y,
        previousPositionX: model.rootNode.position.x,
        previousPositionZ: model.rootNode.position.z,
      })
    }

    // Get all models to rotate (either just this one or the entire group)
    let modelsToRotate: PlacedModel[] = [model]
    if (rotateEntireGroup && model.groupId) {
      const groupedModels = getGroupedModels(model.groupId)
      if (groupedModels.length > 1) modelsToRotate = groupedModels
    }

    if (modelsToRotate.length === 1) {
      rotateSingleModelPreservingPivot(
        model,
        scene,
        model.rootNode.rotation.y + (degrees * Math.PI) / 180
      )
      updateBoundingBoxPosition(model.rootNode, scene)
      updatePlacedModelBounds(model.rootNode)
    } else {
      // Group rotation - rotate all models around the group's center
      // Calculate the combined bounding box center of all grouped models
      let groupMin = modelsToRotate[0].boundingBox.min.clone()
      let groupMax = modelsToRotate[0].boundingBox.max.clone()
      modelsToRotate.forEach(m => {
        groupMin = Vector3.Minimize(groupMin, m.boundingBox.min)
        groupMax = Vector3.Maximize(groupMax, m.boundingBox.max)
      })
      const groupCenter = Vector3.Center(groupMin, groupMax)
      const radians = (degrees * Math.PI) / 180

      // Rotate each model around the group center
      modelsToRotate.forEach(m => {
        // Calculate position relative to group center
        const relativePos = m.rootNode.position.subtract(groupCenter)

        // Rotate the relative position around Y axis
        const newX = relativePos.x * Math.cos(radians) - relativePos.z * Math.sin(radians)
        const newZ = relativePos.x * Math.sin(radians) + relativePos.z * Math.cos(radians)

        // Update position
        m.rootNode.position.x = groupCenter.x + newX
        m.rootNode.position.z = groupCenter.z + newZ

        // Also rotate the model itself
        m.rootNode.rotation.y += radians

        // Update matrices and refresh bounds for accurate snapping
        m.rootNode.computeWorldMatrix(true)
        m.meshes.forEach(mesh => {
          mesh.computeWorldMatrix(true)
          // Refresh bounding info after rotation to prevent misalignment
          if (mesh.refreshBoundingInfo) {
            mesh.refreshBoundingInfo({ applySkeleton: false })
          }
        })
        updateBoundingBoxPosition(m.rootNode, scene)
        updatePlacedModelBounds(m.rootNode)
      })
    }

    // Apply position snapping after rotation (if not being called during drag)
    // Apply snap for button-triggered rotations (45° increments)
    const absDeg = Math.abs(degrees)
    if (
      absDeg === 45 ||
      absDeg === 90 ||
      absDeg === 135 ||
      absDeg === 180 ||
      absDeg === 225 ||
      absDeg === 270 ||
      absDeg === 315
    ) {
      modelsToRotate.forEach(m => {
        applyFinalSnap(m.rootNode, scene)
      })
    }

    requestMeasurementUpdate()
  }

  // Duplicate model (or entire group if model is grouped)
  const duplicateModel = async (instanceId: string, duplicateEntireGroup: boolean = true) => {
    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model) return

    // Get all models to duplicate
    let modelsToDuplicate: PlacedModel[] = [model]
    if (duplicateEntireGroup && model.groupId) {
      const groupedModels = getGroupedModels(model.groupId)
      if (groupedModels.length > 1) modelsToDuplicate = groupedModels
    }

    // If duplicating a group, we need to create new models and group them together
    const newModelIds: string[] = []

    // Calculate offset for duplicated models (place them slightly to the side)
    const offsetX = 2 // 2 meters to the right

    for (const m of modelsToDuplicate) {
      const sourceFabric = modelMaterials[m.id]
      let sourceTexturePath: string | null = null
      if (sourceFabric) {
        if (sourceFabric.endsWith('.jpg') || sourceFabric.endsWith('.png')) {
          sourceTexturePath = sourceFabric
        } else if (fabricTextures.includes(`${sourceFabric}_TILE.jpg`)) {
          sourceTexturePath = `${sourceFabric}_TILE.jpg`
        } else if (fabricTextures.includes(sourceFabric)) {
          sourceTexturePath = sourceFabric
        }
      }

      // Add the model - addModel now returns the instanceId and is mutex-protected
      const newInstanceId = await addModel(m.modelId, { applyLastFabric: false })

      if (newInstanceId) {
        // Find the newly added model by its exact instanceId
        const newModel = placedModelsRef.current.find(pm => pm.id === newInstanceId)
        if (newModel) {
          newModelIds.push(newModel.id)

          // Preserve source model material/fabric on duplicate.
          if (sourceTexturePath) {
            await applyMaterial(sourceTexturePath, { instanceId: newModel.id, silent: true })
          }

          // Position it relative to original but with offset
          const scene = sceneRef.current
          if (scene) {
            if (modelsToDuplicate.length > 1) {
              // For groups, position relative to the first model's position plus offset
              const firstOriginalPos = modelsToDuplicate[0].rootNode.position
              const relativePos = m.rootNode.position.subtract(firstOriginalPos)
              newModel.rootNode.position = firstOriginalPos
                .clone()
                .add(relativePos)
                .addInPlaceFromFloats(offsetX, 0, 0)
            } else {
              // For single model, position with offset from original
              newModel.rootNode.position = m.rootNode.position
                .clone()
                .addInPlaceFromFloats(offsetX, 0, 0)
            }
            newModel.rootNode.rotation = m.rootNode.rotation.clone()

            newModel.rootNode.computeWorldMatrix(true)
            newModel.meshes.forEach(mesh => mesh.computeWorldMatrix(true))
            updateBoundingBoxPosition(newModel.rootNode, scene)
            updatePlacedModelBounds(newModel.rootNode)
          }
        }
      }
    }

    // If duplicating a group, create a new group for the duplicated models
    if (modelsToDuplicate.length > 1 && newModelIds.length > 1) {
      const newGroupId = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      // Assign group ID to all new models
      newModelIds.forEach(id => {
        const newModel = placedModelsRef.current.find(m => m.id === id)
        if (newModel) {
          newModel.groupId = newGroupId
        }
      })

      // Add the new group
      const newGroup: ModelGroup = {
        id: newGroupId,
        modelIds: newModelIds,
        createdAt: Date.now(),
      }
      setModelGroups(prev => normalizeModelGroups([...prev, newGroup]))

      // Select the new group
      setSelectedInstanceId(newModelIds[0])
      setSelectedInstanceIds(newModelIds)
      const scene = sceneRef.current
      if (scene) {
        updateBoundingBoxColors(scene, newModelIds[0], newModelIds)
      }

      setToast({
        open: true,
        title: 'Group duplicated',
        description: `${newModelIds.length} models duplicated as a group.`,
        type: 'success',
      })
    }
  }

  // Group selected models together
  const groupSelectedModels = () => {
    // Need at least 2 models to group
    const idsToGroup =
      selectedInstanceIds.length > 1
        ? selectedInstanceIds
        : selectedInstanceId
          ? [selectedInstanceId, ...selectedInstanceIds.filter(id => id !== selectedInstanceId)]
          : []

    if (idsToGroup.length < 2) {
      setToast({
        open: true,
        title: 'Select multiple models',
        description: 'Hold Shift and click on models to select multiple, then group them.',
        type: 'info',
      })
      return
    }

    // Check if any of the selected models are already in groups
    const existingGroupIds = new Set<string>()
    idsToGroup.forEach(id => {
      const model = placedModelsRef.current.find(m => m.id === id)
      if (model?.groupId) {
        existingGroupIds.add(model.groupId)
      }
    })

    // Create a new group ID
    const newGroupId = `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // If merging existing groups, collect all their model IDs
    let allModelIds = [...idsToGroup]
    existingGroupIds.forEach(groupId => {
      const existingGroup = modelGroupsRef.current.find(g => g.id === groupId)
      if (existingGroup) {
        existingGroup.modelIds.forEach(id => {
          if (!allModelIds.includes(id)) {
            allModelIds.push(id)
          }
        })
      }
    })

    // Update all models with the new group ID
    placedModelsRef.current.forEach(model => {
      if (allModelIds.includes(model.id)) {
        model.groupId = newGroupId
      }
    })

    // Remove old groups that were merged
    const updatedGroups = modelGroupsRef.current.filter(g => !existingGroupIds.has(g.id))

    // Add the new group
    const newGroup: ModelGroup = {
      id: newGroupId,
      modelIds: allModelIds,
      createdAt: Date.now(),
    }

    setModelGroups(normalizeModelGroups([...updatedGroups, newGroup]))
    setSelectedInstanceIds(allModelIds) // Keep all grouped models selected

    // Update visual feedback
    const scene = sceneRef.current
    if (scene) {
      updateBoundingBoxColors(scene, selectedInstanceId, allModelIds)
    }

    setToast({
      open: true,
      title: 'Models grouped',
      description: `${allModelIds.length} models are now grouped together.`,
      type: 'success',
    })

    triggerHapticFeedback('snap')
  }

  // Ungroup a group of models
  const ungroupModels = (groupIdToRemove?: string) => {
    const targetGroupId =
      groupIdToRemove ||
      (selectedInstanceId
        ? placedModelsRef.current.find(m => m.id === selectedInstanceId)?.groupId
        : null)

    if (!targetGroupId) {
      setToast({
        open: true,
        title: 'No group selected',
        description: 'Select a grouped model to ungroup.',
        type: 'info',
      })
      return
    }

    // Remove groupId from all models in this group
    placedModelsRef.current.forEach(model => {
      if (model.groupId === targetGroupId) {
        model.groupId = undefined
      }
    })

    // Remove the group from state
    setModelGroups(prev => normalizeModelGroups(prev.filter(g => g.id !== targetGroupId)))
    setSelectedInstanceIds([]) // Clear multi-selection

    // Update visual feedback
    const scene = sceneRef.current
    if (scene) {
      updateBoundingBoxColors(scene, selectedInstanceId, [])
    }

    setToast({
      open: true,
      title: 'Models ungrouped',
      description: 'Models can now be moved individually.',
      type: 'success',
    })

    triggerHapticFeedback('light')
  }

  // Check if current selection is part of a group
  const isSelectionGrouped = (): boolean => {
    if (!selectedInstanceId) return false
    const model = placedModelsRef.current.find(m => m.id === selectedInstanceId)
    if (!model?.groupId) return false
    return getGroupModelIds(model.groupId).length > 1
  }

  // Get all models in the same group as the selected model
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const _getGroupedModelIds = (instanceId: string): string[] => {
    const model = placedModelsRef.current.find(m => m.id === instanceId)
    if (!model?.groupId) return [instanceId]

    const groupedIds = getGroupModelIds(model.groupId)
    return groupedIds.length > 1 ? groupedIds : [instanceId]
  }

  const snapRotationDegrees = (degrees: number, step: number = 90) => {
    if (!Number.isFinite(degrees)) return 0
    return Math.round(degrees / step) * step
  }

  // Apply material to a model (defaults to selected model, can target any instance)
  const applyMaterial = async (
    texturePath: string,
    options?: { instanceId?: string; silent?: boolean }
  ) => {
    const scene = sceneRef.current
    const targetInstanceId = options?.instanceId || selectedInstanceId
    if (!scene || !targetInstanceId) return

    const model = placedModelsRef.current.find(m => m.id === targetInstanceId)
    if (!model) return

    // Remember the last chosen fabric so new modules get the same one
    lastSelectedFabricRef.current = texturePath

    const { Texture, StandardMaterial } = await import('@babylonjs/core')
    const fabricTexture = await getOrCreateFabricTexture(texturePath, scene, Texture)

    // Apply material only to fabric-capable meshes (based on original material/metadata)
    const targetMeshes = model.meshes.filter(mesh => {
      const meta = (mesh as any).metadata || {}
      const matName = (mesh.material?.name || '').toLowerCase()
      const meshName = (mesh.name || '').toLowerCase()
      const originalMatName = (meta.originalMaterialName || '').toString().toLowerCase()

      if (meta.materialKind === 'fabric') return true
      if (originalMatName.includes('kvadrat')) return true
      if (matName.includes('kvadrat') || matName.includes('fabric')) return true
      if (meshName.includes('solid1_2')) return true
      return false
    })

    const projectionBounds = computeProjectionBounds(targetMeshes)
    const sharedTextureScale = calculateTextureScaleFromBounds(projectionBounds)

    targetMeshes.forEach((mesh, index) => {
      const meshMeta = ((mesh as any).metadata = (mesh as any).metadata || {})

      const meshProjectionBounds = computeProjectionBounds([mesh]) || projectionBounds
      if (meshProjectionBounds) {
        const regenerated = ensureWorldBoxProjectedUVs(mesh, meshProjectionBounds, { force: true })
        if (enableDebugLogging && regenerated) {
          console.log(`✅ Regenerated world-projected UVs for fabric mesh: ${mesh.name}`)
        }
      }

      let finalScale = sharedTextureScale
      if (!projectionBounds) {
        const boundingBox = mesh.getBoundingInfo().boundingBox
        const size = boundingBox.maximum.subtract(boundingBox.minimum)
        const maxDim = Math.max(size.x, size.y, size.z)
        finalScale = maxDim > 4 ? maxDim / 500 : maxDim / 0.5
        finalScale = Math.max(finalScale, 2.0)
      }
      meshMeta.fabricTextureScale = finalScale

      const materialKey = `${texturePath}::${finalScale.toFixed(4)}`
      let material = fabricMaterialCacheRef.current.get(materialKey)

      if (!material || material.isDisposed?.()) {
        const matName = `fabric_${texturePath.replace(/[^a-z0-9]/gi, '_')}_${index}_${finalScale.toFixed(2)}`
        material = new StandardMaterial(matName, scene)

        // Clone base texture once per material-scale combination, not per mesh.
        const meshTexture = fabricTexture.clone()
        applyTextureQuality(meshTexture, scene)
        meshTexture.uScale = finalScale
        meshTexture.vScale = finalScale
        meshTexture.wrapU = Texture.WRAP_ADDRESSMODE
        meshTexture.wrapV = Texture.WRAP_ADDRESSMODE

        material.diffuseTexture = meshTexture
        material.diffuseColor = new Color3(1, 1, 1)
        material.specularColor = new Color3(0.05, 0.05, 0.05)
        material.specularPower = 4
        material.emissiveColor = new Color3(0, 0, 0)
        material.backFaceCulling = true
        material.twoSidedLighting = true

        fabricMaterialCacheRef.current.set(materialKey, material)
      }

      mesh.material = material
    })

    // Store the material name for this instance
    const fabricName = texturePath.replace('_TILE.jpg', '').replace('.jpg', '')
    setModelMaterials(prev => ({
      ...prev,
      [targetInstanceId]: fabricName,
    }))

    if (!options?.silent) {
      setShowMaterialPicker(false)
      setToast({
        open: true,
        title: 'Fabric Applied',
        description: `Applied ${fabricName} texture`,
        type: 'success',
      })
    }
  }

  // Clear all
  const clearAll = () => {
    const scene = sceneRef.current
    if (!scene) return

    placedModelsRef.current.forEach(model => {
      const bboxMesh = scene.getMeshByName(`${model.id}_bbox`)
      if (bboxMesh) bboxMesh.dispose()

      model.rootNode.dispose()
    })

    placedModelsRef.current = []
    anchorDataRef.current.clear()
    anchorConnectionsRef.current = []
    setPlacedCounts({})
    setSelectedInstanceId(null)
    setSelectedInstanceIds([]) // Clear multi-selection
    setModelGroups([]) // Clear all groups
    clearPreview()
    frameCameraToFit()

    // Update total dimensions (will remove them since no models)
    disposeMeasurementHelpers()
  }

  // Handle catalog selection - show bounding box briefly then auto-place
  const handleCatalogSelect = async (modelId: number) => {
    // Show bounding box preview first
    await previewModel(modelId)

    // Auto-place after brief delay to show the bounding box
    setTimeout(() => {
      addModel(modelId)
    }, 300)
  }

  // Removed unused handleAddInstance and handleRemoveInstance

  const buildExportModelsSummary = () => {
    const countByModelId = new Map<number, number>()

    for (const model of placedModelsRef.current) {
      countByModelId.set(model.modelId, (countByModelId.get(model.modelId) || 0) + 1)
    }

    return Array.from(countByModelId.entries())
      .filter(([, count]) => count > 0)
      .sort((a, b) => a[0] - b[0])
      .map(([modelId, count]) => {
        const idKey = String(modelId)
        const catalogProduct =
          catalogProductsRef.current.find(p => p.id === modelId) ||
          allProductsRef.current.find(p => p.id === modelId)
        const metadataProduct = productsMetadataRecord[idKey]

        return {
          modelId,
          count,
          name: catalogProduct?.name || metadataProduct?.name || `Model ${idKey}`,
          code: catalogProduct?.code || metadataProduct?.code || undefined,
        }
      })
  }

  // Export handlers
  const handleGeneratePDF = async () => {
    const scene = sceneRef.current
    if (!scene) return

    setIsExporting(true)
    try {
      const modelsSummary = buildExportModelsSummary()

      const pdfBlob = await generatePDF(scene, modelsSummary, {
        quality: 'high',
        includeModelList: true,
        includeDate: true,
      })
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      downloadBlob(pdfBlob, `design-${timestamp}.pdf`)
      setToast({
        open: true,
        title: 'PDF Generated!',
        description: 'Your design specification has been downloaded.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error generating PDF:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Failed to generate PDF. Please try again.',
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportImage = async (quality: 'standard' | 'high' | 'ultra' = 'high') => {
    const scene = sceneRef.current
    if (!scene) {
      console.error('No scene available for screenshot')
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Scene not ready. Please wait and try again.',
        type: 'error',
      })
      return
    }

    setIsExporting(true)
    try {
      // Use quality-based dimensions
      const qualityDimensions = {
        standard: { width: 1920, height: 1080 },
        high: { width: 3840, height: 2160 },
        ultra: { width: 7680, height: 4320 },
      }
      const { width, height } = qualityDimensions[quality]

      console.log('Starting screenshot export...', { quality, width, height })
      const imageBlob = await generateHighResImage(scene, width, height)
      console.log('Screenshot generated, blob size:', imageBlob.size)
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      downloadBlob(imageBlob, `design-${quality}-${timestamp}.png`)
      setToast({
        open: true,
        title: 'Image Exported!',
        description: `${quality.charAt(0).toUpperCase() + quality.slice(1)} resolution image (${width}x${height}) downloaded.`,
        type: 'success',
      })
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error'
      console.error('Error exporting image:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: `Failed to export image: ${errorMessage}`,
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportSTL = async () => {
    const scene = sceneRef.current
    if (!scene) return

    if (placedModelsRef.current.length === 0) {
      setToast({
        open: true,
        title: 'No Models',
        description: 'Please add some models before exporting.',
        type: 'info',
      })
      return
    }

    setIsExporting(true)
    try {
      const stlBlob = await exportSTL(scene)
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      downloadBlob(stlBlob, `design-${timestamp}.stl`)

      // Calculate file size for user feedback
      const fileSizeKB = Math.round(stlBlob.size / 1024)
      const fileSizeStr =
        fileSizeKB > 1024 ? `${(fileSizeKB / 1024).toFixed(1)} MB` : `${fileSizeKB} KB`

      setToast({
        open: true,
        title: '3D Model Exported!',
        description: `STL file (${fileSizeStr}) downloaded successfully. Open in any CAD software.`,
        type: 'success',
      })
    } catch (error) {
      console.error('Error exporting STL:', error)
      setToast({
        open: true,
        title: 'Export Failed',
        description: 'Failed to export 3D model. Please try again.',
        type: 'error',
      })
    } finally {
      setIsExporting(false)
    }
  }

  const handleSendEmail = async (
    email: string,
    message: string,
    options?: {
      includePdf: boolean
      includeImage: boolean
      imageQuality: 'standard' | 'high' | 'ultra'
    }
  ) => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not ready')

    const { includePdf = true, includeImage = true, imageQuality = 'high' } = options || {}

    try {
      const attachments: Array<{ filename: string; content: string }> = []
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)

      // Generate PDF if requested (always use standard resolution to keep size down)
      if (includePdf) {
        const modelsSummary = buildExportModelsSummary()

        const pdfBlob = await generatePDF(scene, modelsSummary, {
          quality: 'standard',
          includeModelList: true,
          includeDate: true,
        })
        const pdfBase64 = await blobToBase64(pdfBlob)
        attachments.push({
          filename: `design-specification-${timestamp}.pdf`,
          content: pdfBase64.split(',')[1],
        })
      }

      // Generate image if requested
      if (includeImage) {
        const qualityDimensions = {
          standard: { width: 1920, height: 1080 },
          high: { width: 3840, height: 2160 },
          ultra: { width: 7680, height: 4320 },
        }
        const { width, height } = qualityDimensions[imageQuality]
        let imageBlob = await generateHighResImage(scene, width, height)

        // Optimize for email by compressing high/ultra quality to JPEG
        const { optimizeImageForEmail } = await import('@/lib/exportUtils')
        imageBlob = await optimizeImageForEmail(imageBlob, imageQuality)

        const imageBase64 = await blobToBase64(imageBlob)
        const extension = imageQuality === 'standard' ? 'png' : 'jpg'
        attachments.push({
          filename: `design-${imageQuality}-${timestamp}.${extension}`,
          content: imageBase64.split(',')[1],
        })
      }

      // Send email
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: email,
          subject: '3D Design Specification - Shared with you',
          message: message || 'Please find your 3D design specification attached.',
          attachments,
        }),
      })

      if (!response.ok) {
        // Try to parse as JSON, but handle non-JSON responses gracefully
        let errorMessage = 'Failed to send email'
        try {
          const contentType = response.headers.get('content-type')
          if (contentType && contentType.includes('application/json')) {
            const errorData = await response.json()
            errorMessage = errorData.details || errorData.error || errorMessage
          } else {
            // Non-JSON response (might be HTML error page)
            const textResponse = await response.text()
            console.error('Non-JSON error response:', textResponse)
            if (response.status === 500) {
              errorMessage = 'Email service not configured. Please contact administrator.'
            } else if (response.status === 401 || response.status === 403) {
              errorMessage = 'Email service authentication failed.'
            } else {
              errorMessage = `Server error (${response.status}): Please try again later.`
            }
          }
        } catch (parseError) {
          console.error('Error parsing response:', parseError)
          errorMessage = 'Email service unavailable. Please try again later.'
        }
        throw new Error(errorMessage)
      }

      setToast({
        open: true,
        title: 'Email Sent!',
        description: 'Your design has been shared successfully.',
        type: 'success',
      })
    } catch (error) {
      console.error('Error sending email:', error)
      setToast({
        open: true,
        title: 'Send Failed',
        description: error instanceof Error ? error.message : 'Failed to send email',
        type: 'error',
      })
      throw error
    }
  }

  // Generate email preview with scene thumbnail
  const handleGenerateEmailPreview = async (): Promise<{
    image: string
    modelCount: number
    dimensions: string
  }> => {
    const scene = sceneRef.current
    if (!scene) throw new Error('Scene not ready')

    // Generate a preview image
    const imageBlob = await generateHighResImage(scene, 800, 450)
    const imageBase64 = await blobToBase64(imageBlob)

    // Count models
    const totalModels = Object.values(placedCounts).reduce((sum, count) => sum + count, 0)

    // Calculate approximate dimensions of the design
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity
    placedModelsRef.current.forEach(model => {
      const pos = model.rootNode.position
      minX = Math.min(minX, pos.x)
      maxX = Math.max(maxX, pos.x)
      minZ = Math.min(minZ, pos.z)
      maxZ = Math.max(maxZ, pos.z)
    })

    const widthM = totalModels > 0 ? ((maxX - minX) / 1000).toFixed(1) : '0'
    const depthM = totalModels > 0 ? ((maxZ - minZ) / 1000).toFixed(1) : '0'
    const dimensions = totalModels > 0 ? `${widthM}m × ${depthM}m` : 'No models placed'

    return {
      image: imageBase64,
      modelCount: totalModels,
      dimensions,
    }
  }

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  }

  // Generate shareable design link - encodes design data in URL for cross-device sharing
  const handleGenerateShare = async (): Promise<string> => {
    // Collect current design state (compact format)
    const compactModels = placedModelsRef.current.map(model => {
      // Get the fabric texture name for this model instance
      const fabricName = modelMaterials[model.id]
      return {
        m: model.modelId,
        p: [
          parseFloat(model.rootNode.position.x.toFixed(3)),
          parseFloat(model.rootNode.position.y.toFixed(3)),
          parseFloat(model.rootNode.position.z.toFixed(3)),
        ],
        r: [
          parseFloat(model.rootNode.rotation.x.toFixed(3)),
          parseFloat(model.rootNode.rotation.y.toFixed(3)),
          parseFloat(model.rootNode.rotation.z.toFixed(3)),
        ],
        ...(fabricName ? { f: fabricName } : {}),
      }
    })

    const designPayload = { v: 2, pl: productLine, d: compactModels }
    const payloadEncoded = toBase64Url(JSON.stringify(designPayload))

    // Also save to localStorage as backup
    const models: StoredPlacedModel[] = placedModelsRef.current.map(model => ({
      id: model.id,
      modelId: model.modelId,
      position: {
        x: model.rootNode.position.x,
        y: model.rootNode.position.y,
        z: model.rootNode.position.z,
      },
      rotation: {
        x: model.rootNode.rotation.x,
        y: model.rootNode.rotation.y,
        z: model.rootNode.rotation.z,
      },
      scale: {
        x: model.rootNode.scaling.x,
        y: model.rootNode.scaling.y,
        z: model.rootNode.scaling.z,
      },
    }))

    const designState = {
      models,
      fabricId: null,
      fabricScale: 1,
      fabricRotation: 0,
    }
    saveDesign(designState)

    try {
      // Save to server API and get a short ID back
      const res = await fetch('/api/designs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ design: designPayload }),
      })

      if (!res.ok) throw new Error('Server save failed')
      const { id } = await res.json()

      // Return query string with short ID + payload fallback.
      return `?design=${encodeURIComponent(id)}&payload=${encodeURIComponent(payloadEncoded)}`
    } catch (error) {
      // Fall back to payload-only share link so cross-device links still work.
      console.error('Error generating short share ID, using payload fallback:', error)
      return `?payload=${encodeURIComponent(payloadEncoded)}`
    }
  }

  // Load shared design from URL parameter
  useEffect(() => {
    const loadSharedDesign = async () => {
      const params = new URLSearchParams(window.location.search)
      const designParamRaw = params.get('design')
      const payloadParamRaw = params.get('payload')
      const designParam = designParamRaw?.trim() || ''
      const payloadParam = payloadParamRaw?.trim() || ''
      if (!designParam && !payloadParam) return

      // Prevent re-loading if already loaded
      if (sharedDesignLoadedRef.current) return

      // Wait for scene to be ready
      const scene = sceneRef.current
      if (!scene) {
        setTimeout(loadSharedDesign, 500)
        return
      }

      // Wait for catalog to be loaded (critical for model file paths)
      if (catalogProducts.length === 0 || allProductsRef.current.length === 0) {
        if (enableDebugLogging) {
          console.log('Waiting for catalog products to load before restoring design...')
        }
        return // Will re-run when catalogProducts changes
      }

      // Mark as loading to prevent duplicates
      sharedDesignLoadedRef.current = true

      try {
        let modelsToLoad: Array<{
          modelId: number
          position: { x: number; y: number; z: number }
          rotation: { x: number; y: number; z: number }
          scale?: { x: number; y: number; z: number }
          fabric?: string | null
        }> = []
        let designProductLine: 'product1' | 'product2' | null = null

        // First, try short ID from server API (new clean URLs).
        // Normalize candidates because scanner apps can alter casing/encoding.
        const decodedDesignParam = (() => {
          try {
            return decodeURIComponent(designParam)
          } catch {
            return designParam
          }
        })()

        const idCandidates = Array.from(
          new Set([
            designParam,
            decodedDesignParam,
            decodedDesignParam.toLowerCase(),
            decodedDesignParam.toLowerCase().replace(/[^a-z0-9]/g, ''),
          ])
        ).filter(id => /^[a-z0-9]{6,32}$/.test(id))

        for (const candidateId of idCandidates) {
          if (modelsToLoad.length > 0) break
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await fetch(`/api/designs/${encodeURIComponent(candidateId)}`)
              if (!res.ok) {
                // Blob propagation can lag slightly right after creation.
                if (res.status === 404 && attempt < 2) {
                  await new Promise(resolve => setTimeout(resolve, 350))
                  continue
                }
                break
              }

              const { design: parsed } = await res.json()
              if ((parsed.v === 1 || parsed.v === 2) && Array.isArray(parsed.d)) {
                modelsToLoad = parsed.d.map((m: any) => ({
                  modelId: m.m,
                  position: { x: m.p[0], y: m.p[1], z: m.p[2] },
                  rotation: { x: m.r[0], y: m.r[1], z: m.r[2] },
                  scale: { x: 1, y: 1, z: 1 },
                  fabric: m.f || null,
                }))
                if (parsed.v === 2 && parsed.pl) {
                  designProductLine = parsed.pl
                } else {
                  const hasProduct2Models = modelsToLoad.some(m => m.modelId >= 100)
                  designProductLine = hasProduct2Models ? 'product2' : 'product1'
                }
              }
              break
            } catch {
              if (attempt < 2) {
                await new Promise(resolve => setTimeout(resolve, 250))
              }
            }
          }
        }

        // Fallback: try base64 URL-encoded design data (legacy long URLs)
        if (modelsToLoad.length === 0) {
          try {
            const decodedData = decodeURIComponent(atob(designParam))
            const parsed = JSON.parse(decodedData)

            if ((parsed.v === 1 || parsed.v === 2) && Array.isArray(parsed.d)) {
              modelsToLoad = parsed.d.map((m: any) => ({
                modelId: m.m,
                position: { x: m.p[0], y: m.p[1], z: m.p[2] },
                rotation: { x: m.r[0], y: m.r[1], z: m.r[2] },
                scale: { x: 1, y: 1, z: 1 },
                fabric: m.f || null,
              }))

              if (parsed.v === 2 && parsed.pl) {
                designProductLine = parsed.pl
              } else {
                const hasProduct2Models = modelsToLoad.some(m => m.modelId >= 100)
                designProductLine = hasProduct2Models ? 'product2' : 'product1'
              }
            }
          } catch {
            // Not base64 encoded, fall through
          }
        }

        // Fallback: try payload query param (base64url JSON)
        if (modelsToLoad.length === 0 && payloadParam) {
          try {
            const decodedPayload = fromBase64Url(payloadParam)
            const parsed = JSON.parse(decodedPayload)
            if ((parsed.v === 1 || parsed.v === 2) && Array.isArray(parsed.d)) {
              modelsToLoad = parsed.d.map((m: any) => ({
                modelId: m.m,
                position: { x: m.p[0], y: m.p[1], z: m.p[2] },
                rotation: { x: m.r[0], y: m.r[1], z: m.r[2] },
                scale: { x: 1, y: 1, z: 1 },
                fabric: m.f || null,
              }))
              if (parsed.v === 2 && parsed.pl) {
                designProductLine = parsed.pl
              } else {
                const hasProduct2Models = modelsToLoad.some(m => m.modelId >= 100)
                designProductLine = hasProduct2Models ? 'product2' : 'product1'
              }
            }
          } catch {
            // Invalid payload, continue to remaining fallbacks
          }
        }

        // Fallback: try as localStorage design ID (legacy format)
        if (modelsToLoad.length === 0) {
          for (const candidateId of idCandidates.length > 0 ? idCandidates : [designParam]) {
            const designState = loadDesign(candidateId)
            if (designState) {
              modelsToLoad = designState.models.map(m => ({
                modelId: m.modelId,
                position: m.position,
                rotation: m.rotation,
                scale: m.scale,
              }))
              const hasProduct2Models = modelsToLoad.some(m => m.modelId >= 100)
              designProductLine = hasProduct2Models ? 'product2' : 'product1'
              break
            }
          }
        }

        if (modelsToLoad.length === 0) {
          setToast({
            open: true,
            title: 'Design Not Found',
            description: 'The shared design could not be loaded.',
            type: 'error',
          })
          sharedDesignLoadedRef.current = false
          return
        }

        // Switch product line if design is from a different line
        if (designProductLine && designProductLine !== productLine) {
          if (enableDebugLogging) {
            console.log(
              `Switching product line from ${productLine} to ${designProductLine} for shared design`
            )
          }
          // Update catalog to include models from the design's product line
          const designLineProducts = allProductsRef.current.filter(
            p => p.line === designProductLine
          )
          catalogProductsRef.current = designLineProducts
          setProductLine(designProductLine)
        }

        if (enableDebugLogging) {
          console.log(`Loading shared design with ${modelsToLoad.length} models...`)
        }

        // Clear existing models
        clearAll()

        // Load each model from the saved state
        for (let i = 0; i < modelsToLoad.length; i++) {
          const savedModel = modelsToLoad[i]
          if (enableDebugLogging) {
            console.log(`  Loading model ${savedModel.modelId} (${i + 1}/${modelsToLoad.length})`)
          }
          await addModel(savedModel.modelId)

          // Wait a bit for the model to be added
          await new Promise(resolve => setTimeout(resolve, 50))

          // Find the last added model and update its transform
          const placedModel = placedModelsRef.current[placedModelsRef.current.length - 1]
          if (placedModel) {
            placedModel.rootNode.position.set(
              savedModel.position.x,
              savedModel.position.y,
              savedModel.position.z
            )
            placedModel.rootNode.rotation.set(
              savedModel.rotation.x,
              savedModel.rotation.y,
              savedModel.rotation.z
            )
            if (savedModel.scale) {
              placedModel.rootNode.scaling.set(
                savedModel.scale.x,
                savedModel.scale.y,
                savedModel.scale.z
              )
            }

            // Update matrices and bounds after transform changes
            placedModel.rootNode.computeWorldMatrix(true)
            placedModel.meshes.forEach(m => m.computeWorldMatrix(true))
            updateBoundingBoxPosition(placedModel.rootNode, scene)
            updatePlacedModelBounds(placedModel.rootNode)

            // Re-apply fabric/colour if it was saved in the share link
            if (savedModel.fabric) {
              const texturePath = `${savedModel.fabric}_TILE.jpg`
              await applyMaterial(texturePath, { instanceId: placedModel.id, silent: true })
            }
          }
        }

        // Frame the camera to show loaded design
        frameCameraToFit()
        requestMeasurementUpdate()

        setToast({
          open: true,
          title: 'Design Loaded',
          description: `Shared design loaded successfully with ${modelsToLoad.length} items!`,
          type: 'success',
        })
      } catch (error) {
        console.error('Error loading shared design:', error)
        sharedDesignLoadedRef.current = false
        setToast({
          open: true,
          title: 'Load Failed',
          description: 'Failed to load the shared design.',
          type: 'error',
        })
      }
    }

    loadSharedDesign()
  }, [catalogProducts]) // Re-run when catalogProducts is loaded

  // Expose for testing
  useEffect(() => {
    ;(window as any).__page = {
      addModel: (id: number) => addModel(id),
      clearAll,
    }
  }, []) // Depend on nothing to avoid re-binding loop, or [addModel] if it's stable

  const isBootstrapping = !sceneReady || catalogLoading

  return (
    <SceneErrorBoundary>
      <ToastNotification
        open={toast.open}
        onOpenChange={open => setToast({ ...toast, open })}
        title={toast.title}
        description={toast.description}
        type={toast.type}
      />

      <DocsModal
        open={showDocs}
        onOpenChange={setShowDocs}
        onExportPDF={handleGeneratePDF}
        onExportImage={handleExportImage}
        onExportGLB={handleExportSTL}
      />

      <Box className="app-container" ref={appContainerRef}>
        {/* Logo in top-left corner */}
        <Box
          className="app-logo"
          style={{
            position: 'fixed',
            top: '20px',
            left: '20px',
            zIndex: 30,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          <img
            src="/Furniture Configurator Dots (1).png"
            alt="Logo"
            style={{
              height: '48px',
              width: 'auto',
              display: 'block',
            }}
          />
        </Box>

        {/* Selection Toolbar */}
        {selectedInstanceId &&
          (() => {
            const selectedModel = placedModelsRef.current.find(m => m.id === selectedInstanceId)
            if (!selectedModel) return null

            const groupIds = selectedModel.groupId ? getGroupModelIds(selectedModel.groupId) : []
            const groupSize = groupIds.length
            const isGrouped = groupSize > 1
            const multiSelectCount = selectedInstanceIds.length
            const canFreeRotate =
              !isGrouped &&
              multiSelectCount <= 1 &&
              modelSupportsFreeRotation(selectedModel.modelId)

            return (
              <Box className="selection-toolbar">
                {/* Group/Multi-selection indicator */}
                {(isGrouped || multiSelectCount > 1) && (
                  <>
                    <Box
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        backgroundColor: isGrouped ? '#ff9800' : '#4caf50',
                        color: 'white',
                        padding: '6px 12px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isGrouped ? <Group size={14} /> : <MousePointer2 size={14} />}
                      <span>
                        {isGrouped ? `Group (${groupSize})` : `${multiSelectCount} selected`}
                      </span>
                    </Box>
                    <Box
                      className="divider"
                      style={{
                        width: '1px',
                        height: '32px',
                        background: 'var(--gray-6)',
                        flexShrink: 0,
                      }}
                    />
                  </>
                )}
                <IconButton
                  onClick={() => {
                    if (selectedInstanceIds.length > 1) {
                      selectedInstanceIds.forEach(id => rotateModel(id, -45, false))
                    } else {
                      rotateModel(selectedInstanceId, -45)
                    }
                  }}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Rotate Left"
                >
                  <RotateCcw size={16} />
                </IconButton>
                <IconButton
                  onClick={() => {
                    if (selectedInstanceIds.length > 1) {
                      selectedInstanceIds.forEach(id => rotateModel(id, 45, false))
                    } else {
                      rotateModel(selectedInstanceId, 45)
                    }
                  }}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Rotate Right"
                >
                  <RotateCw size={16} />
                </IconButton>
                {canFreeRotate && (
                  <Button
                    className="free-rotate-toggle"
                    onClick={() => {
                      const newMode = !freeRotateModeRef.current
                      setFreeRotateMode(newMode)
                      freeRotateModeRef.current = newMode
                    }}
                    style={{
                      backgroundColor: freeRotateMode ? '#2563eb' : 'black',
                      color: 'white',
                      border: '1px solid white',
                      height: '44px',
                      minHeight: '44px',
                      padding: '0 14px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                    title={freeRotateMode ? 'Exit Free Rotate' : 'Free Rotate'}
                  >
                    <Rotate3d size={16} />
                    <Text size="2" weight="medium">
                      {freeRotateMode ? 'Free Rotate On' : 'Free Rotate'}
                    </Text>
                  </Button>
                )}
                <Box
                  className="divider"
                  style={{
                    width: '1px',
                    height: '32px',
                    background: 'var(--gray-6)',
                    flexShrink: 0,
                  }}
                />
                <IconButton
                  onClick={async () => {
                    // Combine selectedInstanceId with selectedInstanceIds to ensure all selected models are duplicated
                    const allSelectedIds = new Set(selectedInstanceIds)
                    const primarySelectedId = selectedInstanceId || selectedInstanceIds[0] || null
                    if (primarySelectedId) allSelectedIds.add(primarySelectedId)

                    // If the actively selected model belongs to a group,
                    // always duplicate that entire group.
                    if (primarySelectedId) {
                      const selectedModel = placedModelsRef.current.find(
                        m => m.id === primarySelectedId
                      )
                      const groupId = selectedModel?.groupId
                      if (groupId) {
                        const groupedCount = getGroupModelIds(groupId).length
                        if (groupedCount > 1) {
                          await duplicateModel(primarySelectedId, true)
                          return
                        }
                      }
                    }

                    if (allSelectedIds.size > 1) {
                      const idsToDuplicate = [...allSelectedIds]
                      for (const id of idsToDuplicate) {
                        await duplicateModel(id, false) // Don't duplicate as group, duplicate each individually
                      }
                      setToast({
                        open: true,
                        title: 'Duplicated',
                        description: `${idsToDuplicate.length} models duplicated.`,
                        type: 'success',
                      })
                    } else if (primarySelectedId) {
                      await duplicateModel(primarySelectedId)
                    }
                  }}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Duplicate"
                >
                  <Copy size={16} />
                </IconButton>
                <IconButton
                  onClick={() => {
                    // If multiple models are selected, remove all of them
                    const allSelectedIds = new Set(selectedInstanceIds)
                    if (selectedInstanceId) allSelectedIds.add(selectedInstanceId)

                    if (allSelectedIds.size > 1) {
                      const idsToRemove = [...allSelectedIds]
                      idsToRemove.forEach(id => removeModelByInstanceId(id, false))
                      setSelectedInstanceId(null)
                      setSelectedInstanceIds([])
                    } else if (selectedInstanceId) {
                      removeModelByInstanceId(selectedInstanceId)
                    }
                  }}
                  style={{
                    backgroundColor: '#d32f2f',
                    color: 'white',
                    border: '1px solid #d32f2f',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Delete"
                >
                  <Trash2 size={16} />
                </IconButton>
                <Box
                  className="divider"
                  style={{
                    width: '1px',
                    height: '32px',
                    background: 'var(--gray-6)',
                    flexShrink: 0,
                  }}
                />
                {/* Group/Ungroup buttons */}
                {isSelectionGrouped() ? (
                  <IconButton
                    onClick={() => ungroupModels()}
                    style={{
                      backgroundColor: '#ff9800',
                      color: 'white',
                      border: '1px solid #ff9800',
                      width: '44px',
                      height: '44px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      flexShrink: 0,
                    }}
                    title="Ungroup"
                  >
                    <Ungroup size={16} />
                  </IconButton>
                ) : (
                  <IconButton
                    onClick={() => groupSelectedModels()}
                    style={{
                      backgroundColor: selectedInstanceIds.length > 1 ? '#4caf50' : 'black',
                      color: 'white',
                      border:
                        selectedInstanceIds.length > 1 ? '1px solid #4caf50' : '1px solid white',
                      width: '44px',
                      height: '44px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      flexShrink: 0,
                      opacity: selectedInstanceIds.length > 1 ? 1 : 0.6,
                    }}
                    title={
                      selectedInstanceIds.length > 1
                        ? `Group ${selectedInstanceIds.length} models`
                        : 'Group (Shift+click to select multiple)'
                    }
                  >
                    <Group size={16} />
                  </IconButton>
                )}
                <Box
                  className="divider"
                  style={{
                    width: '1px',
                    height: '32px',
                    background: 'var(--gray-6)',
                    flexShrink: 0,
                  }}
                />
                <IconButton
                  onClick={() => {
                    setShowMaterialPicker(true)
                    // Warm the most common textures immediately for faster first click.
                    fabricTextures.slice(0, 8).forEach(texture => prewarmFabricTexture(texture))
                  }}
                  onMouseEnter={() => {
                    // Warm browser and Babylon caches when hovering the button.
                    fabricTextures.forEach((texture, index) => {
                      preloadTexture(`/textures/${texture}`)
                      setTimeout(() => prewarmFabricTexture(texture), index * 20)
                    })
                  }}
                  style={{
                    backgroundColor: 'black',
                    color: 'white',
                    border: '1px solid white',
                    width: '44px',
                    height: '44px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    flexShrink: 0,
                  }}
                  title="Materials"
                >
                  <Palette size={16} />
                </IconButton>
              </Box>
            )
          })()}

        {/* Controls Modal - Removed in favor of Mouse Menu */}

        {/* Material Picker Dialog */}
        <AnimatePresence>
          {showMaterialPicker && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="material-picker-overlay"
              onClick={() => setShowMaterialPicker(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="material-picker-content"
                onClick={e => e.stopPropagation()}
              >
                <Flex justify="between" align="center" mb="4">
                  <Text size="5" weight="bold">
                    Select Material
                  </Text>
                  <Button
                    variant="ghost"
                    onClick={() => setShowMaterialPicker(false)}
                    style={{ fontSize: '24px', lineHeight: 1, padding: '8px' }}
                  >
                    ✕
                  </Button>
                </Flex>
                <Box className="material-grid">
                  {fabricTextures.map(texture => (
                    <LazyMaterialCard
                      key={texture}
                      texture={texture}
                      onClick={() => {
                        // Apply material to all selected models if multi-selected
                        // Combine selectedInstanceId with selectedInstanceIds to ensure all selected models get the material
                        const allSelectedIds = new Set(selectedInstanceIds)
                        if (selectedInstanceId) allSelectedIds.add(selectedInstanceId)

                        if (allSelectedIds.size > 1) {
                          allSelectedIds.forEach(id => {
                            applyMaterial(texture, { instanceId: id, silent: true })
                          })
                          setShowMaterialPicker(false)
                          const fabricName = texture.replace('_TILE.jpg', '').replace('.jpg', '')
                          setToast({
                            open: true,
                            title: 'Fabric Applied',
                            description: `Applied ${fabricName} to ${allSelectedIds.size} models`,
                            type: 'success',
                          })
                        } else {
                          applyMaterial(texture)
                          setShowMaterialPicker(false)
                        }
                      }}
                    />
                  ))}
                </Box>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Controls Modal */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 50,
                background: 'rgba(0, 0, 0, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '24px',
              }}
              onClick={() => setShowControls(false)}
            >
              <motion.div
                initial={{ scale: 0.96, opacity: 0, y: 8 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.96, opacity: 0, y: 8 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                style={{
                  width: 'min(620px, 92vw)',
                  background: 'white',
                  borderRadius: '12px',
                  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.2)',
                  overflow: 'hidden',
                }}
                onClick={e => e.stopPropagation()}
              >
                <Box
                  style={{
                    background: 'black',
                    color: 'white',
                    padding: '18px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <Text size="5" weight="bold" style={{ letterSpacing: '0.12em' }}>
                    CONTROLS
                  </Text>
                  <IconButton
                    onClick={() => setShowControls(false)}
                    style={{
                      position: 'absolute',
                      right: 12,
                      top: 10,
                      width: 36,
                      height: 36,
                      background: 'transparent',
                      color: 'white',
                      border: '1px solid rgba(255, 255, 255, 0.3)',
                    }}
                    title="Close"
                  >
                    ✕
                  </IconButton>
                </Box>

                <Box style={{ padding: '24px 28px 28px' }}>
                  <Box
                    style={{
                      border: '1px solid #E5E7EB',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      marginBottom: '16px',
                      background: '#F9FAFB',
                    }}
                  >
                    <Text
                      size="2"
                      weight="medium"
                      style={{ marginBottom: '8px', display: 'block' }}
                    >
                      Mouse buttons
                    </Text>
                    <Flex gap="8" align="center" wrap="wrap">
                      {[
                        { label: 'Left', action: 'Rotate / Select' },
                        { label: 'Middle', action: 'Pan' },
                        { label: 'Right', action: 'Zoom' },
                      ].map(button => (
                        <Flex
                          key={button.label}
                          direction="column"
                          align="center"
                          style={{
                            padding: '8px 10px',
                            borderRadius: '8px',
                            border: '1px solid #E5E7EB',
                            minWidth: '90px',
                            background: 'white',
                          }}
                        >
                          <Text size="2" weight="bold">
                            {button.label}
                          </Text>
                          <Text size="1" color="gray" align="center">
                            {button.action}
                          </Text>
                        </Flex>
                      ))}
                    </Flex>
                  </Box>
                  <Flex direction="column" gap="4">
                    <Flex align="center" gap="3">
                      <MousePointer2 size={24} />
                      <Text size="3">Click an item to select it</Text>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Hand size={24} />
                      <Text size="3">Click and hold on an item, then drag to move it</Text>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Rotate3d size={24} />
                      <Text size="3">Use Free Rotate on eligible modules, then drag to rotate</Text>
                    </Flex>
                    <Flex align="center" gap="3">
                      <ZoomIn size={24} />
                      <Text size="3">Use mouse wheel to zoom</Text>
                    </Flex>
                    <Flex align="center" gap="3">
                      <Move size={24} />
                      <Text size="3">Hold right mouse button, then drag to pan</Text>
                    </Flex>
                  </Flex>
                </Box>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Left Sidebar - Action Buttons */}
        <Box className="left-sidebar">
          {/* Undo Button */}
          <IconButton
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
              opacity: undoStackLength > 0 ? 1 : 0.5,
            }}
            variant="solid"
            title="Undo"
            onClick={() => {
              const action = popUndo()
              if (!action) {
                setToast({ open: true, title: 'Nothing to undo', type: 'info' })
                return
              }
              if (action.type === 'add') {
                // Undo an add → remove that model (without pushing to undo stack)
                const scene = sceneRef.current
                if (!scene) return
                const model = placedModelsRef.current.find(m => m.id === action.instanceId)
                if (model) {
                  const bboxMesh = scene.getMeshByName(`${model.id}_bbox`)
                  if (bboxMesh) bboxMesh.dispose()
                  model.rootNode.dispose()
                  placedModelsRef.current = placedModelsRef.current.filter(
                    m => m.id !== action.instanceId
                  )
                  setPlacedCounts(prev => ({
                    ...prev,
                    [action.modelId]: Math.max(0, (prev[action.modelId] || 0) - 1),
                  }))
                  if (selectedInstanceId === action.instanceId) {
                    setSelectedInstanceId(null)
                    setSelectedInstanceIds([])
                  }
                  requestMeasurementUpdate()
                  setToast({ open: true, title: 'Undo: model removed', type: 'success' })
                } else {
                  setToast({
                    open: true,
                    title: 'Undo: model not found (already removed?)',
                    type: 'info',
                  })
                }
              } else if (action.type === 'rotate') {
                // Undo a rotation → restore previous rotation and position
                const model = placedModelsRef.current.find(m => m.id === action.instanceId)
                const scene = sceneRef.current
                if (model && scene && action.previousRotationY !== undefined) {
                  model.rootNode.rotation.y = action.previousRotationY
                  if (action.previousPositionX !== undefined)
                    model.rootNode.position.x = action.previousPositionX
                  if (action.previousPositionZ !== undefined)
                    model.rootNode.position.z = action.previousPositionZ
                  model.rootNode.computeWorldMatrix(true)
                  model.meshes.forEach(m => m.computeWorldMatrix(true))
                  updateBoundingBoxPosition(model.rootNode, scene)
                  updatePlacedModelBounds(model.rootNode)
                  requestMeasurementUpdate()
                  setToast({ open: true, title: 'Undo: rotation reverted', type: 'success' })
                }
              }
            }}
          >
            <RotateCcw size={16} />
          </IconButton>

          {/* Camera Button with Dropdown */}
          <Box style={{ position: 'relative' }}>
            <IconButton
              onClick={() => setShowCameraMenu(!showCameraMenu)}
              className="action-btn"
              style={{
                backgroundColor: 'black',
                color: 'white',
                border: '1px solid white',
              }}
              variant="solid"
              title="Camera Views"
            >
              <Camera size={16} />
            </IconButton>

            {/* Camera Dropdown Menu */}
            <AnimatePresence>
              {showCameraMenu && (
                <>
                  <Box
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 19,
                    }}
                    onClick={() => setShowCameraMenu(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -10 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="camera-dropdown"
                    style={{
                      position: 'absolute',
                      zIndex: 30,
                      background: 'white',
                      borderRadius: '8px',
                      border: '1px solid #e5e5e5',
                      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                      minWidth: '160px',
                      overflow: 'hidden',
                    }}
                  >
                    {[
                      { label: 'Front View', value: 'front' as const },
                      { label: 'Top View', value: 'top' as const },
                      { label: 'Left View', value: 'left' as const },
                      { label: 'Right View', value: 'right' as const },
                      { label: 'Center View', value: 'center' as const },
                      { label: 'divider', value: null },
                      { label: 'Download Image', value: 'download' as const },
                    ].map((option, idx) =>
                      option.label === 'divider' ? (
                        <Box
                          key={idx}
                          style={{ height: '1px', background: '#e5e5e5', margin: '4px 0' }}
                        />
                      ) : (
                        <Box
                          key={idx}
                          onClick={() => {
                            if (option.value === 'download') {
                              handleExportImage()
                            } else if (option.value) {
                              setCameraView(option.value)
                            }
                          }}
                          style={{
                            padding: '12px 16px',
                            cursor: 'pointer',
                            transition: 'background 0.2s',
                            fontSize: '14px',
                            color: '#333',
                          }}
                          onMouseEnter={e => {
                            e.currentTarget.style.background = '#f5f5f5'
                          }}
                          onMouseLeave={e => {
                            e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          {option.label}
                        </Box>
                      )
                    )}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </Box>

          {/* Fullscreen Button */}
          <IconButton
            onClick={toggleFullscreen}
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Fullscreen"
          >
            <Maximize size={16} />
          </IconButton>

          {/* Info Button */}
          <IconButton
            onClick={() => {
              console.log('Info button clicked')
              setShowDocs(true)
            }}
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Documentation"
          >
            <Info size={16} />
          </IconButton>

          {/* Controls Button */}
          <IconButton
            className="action-btn"
            style={{
              backgroundColor: 'black',
              color: 'white',
              border: '1px solid white',
            }}
            variant="solid"
            title="Controls"
            onClick={() => setShowControls(true)}
          >
            <MousePointer2 size={16} />
          </IconButton>
        </Box>

        {/* Main Content Area */}
        <Box className="main-canvas-area" style={{ order: 1 }}>
          <Box className="canvas-container" ref={viewerContainerRef}>
            <canvas
              ref={canvasRef}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                outline: 'none',
                touchAction: 'none', // Allow vertical pan for wheel zoom
              }}
              onWheel={e => {
                // Manual zoom handler with INERTIA for smoothness
                if (cameraRef.current) {
                  const camera = cameraRef.current

                  // Prevent default browser scrolling
                  // e.preventDefault(); // Optional, might block page scroll if needed

                  // Calculate delta using the same logic as Babylon's internal input
                  // deltaY is usually around 100 per tick on mouse.
                  // We normalize/scale it.
                  let delta = e.deltaY

                  // Basic scaling
                  // Higher = slower/more precise. Increase to add more zoom steps.
                  const wheelPrecision = 300

                  // Apply to inertial offset for smooth damping
                  // Note: wheelPrecision in native input divides the delta.
                  // We'll mimic this: delta / precision
                  const zoomAmount = delta / wheelPrecision

                  // Add to inertial offset (Babylon engine handles the smoothing)
                  // INVERTED: User requested inversion
                  camera.inertialRadiusOffset -= zoomAmount
                }
              }}
            />

            {isLoading && (
              <Box className="loading-overlay">
                <Text>Loading...</Text>
              </Box>
            )}

            {/* Drag hint - show when snap is disabled */}
            {!settings.snapItems && placedModelsRef.current.length > 0 && (
              <Box className="drag-hint">
                <Text size="1">💡 Drag models to reposition</Text>
              </Box>
            )}

            {/* Camera Controls Overlay - Removed in favor of Mouse Menu */}
          </Box>
        </Box>

        {/* Right Panel */}
        <Box
          ref={panelRef}
          className={`right-panel ${panelExpanded ? 'expanded' : ''}`}
          onClick={() => !panelExpanded && setPanelExpanded(true)}
          style={{ order: 2 }}
        >
          {/* Mobile drag handle */}
          <Box
            className="right-panel-handle"
            onTouchStart={handlePanelTouchStart}
            onTouchMove={handlePanelTouchMove}
            onTouchEnd={handlePanelTouchEnd}
            onClick={e => {
              e.stopPropagation()
              setPanelExpanded(!panelExpanded)
            }}
          />
          <Tabs.Root
            value={activeTab.toString()}
            onValueChange={value => setActiveTab(parseInt(value))}
            style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
          >
            <Tabs.List style={{ width: '100%', display: 'flex' }}>
              <Tabs.Trigger value="0" className="tab-trigger">
                DESIGN
              </Tabs.Trigger>
              <Tabs.Trigger value="1" className="tab-trigger">
                SUMMARY
              </Tabs.Trigger>
              <Tabs.Trigger value="2" className="tab-trigger">
                NEXT
              </Tabs.Trigger>
              <Tabs.Trigger value="3" className="tab-trigger" style={{ justifyContent: 'center' }}>
                <Settings size={16} />
              </Tabs.Trigger>
            </Tabs.List>

            <Box className="right-panel-tabs">
              <Tabs.Content value="0">
                <ProductCatalog
                  products={catalogProducts}
                  loading={catalogLoading}
                  selectedId={selectedModelId}
                  onSelect={handleCatalogSelect}
                />
              </Tabs.Content>

              <Tabs.Content value="1">
                <Box
                  p="5"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    overflowY: 'auto',
                  }}
                >
                  {/* Total Size of Design */}
                  <Box mb="5">
                    <Text size="5" weight="bold" mb="3" as="div" style={{ color: '#1a1a1a' }}>
                      Total size of design
                    </Text>
                    <Flex gap="4" style={{ marginBottom: '8px' }}>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Width
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const width = bounds.max.x - bounds.min.x
                            return `${(width * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Height
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const height = bounds.max.y - bounds.min.y
                            return `${(height * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                      <Box style={{ flex: 1 }}>
                        <Text
                          size="2"
                          weight="medium"
                          as="div"
                          style={{ color: '#666', marginBottom: '4px' }}
                        >
                          Depth
                        </Text>
                        <Text size="3" weight="bold" as="div" style={{ color: '#1a1a1a' }}>
                          {(() => {
                            const bounds = calculateSceneBounds()
                            if (!bounds) return '0 (mm)'
                            const depth = bounds.max.z - bounds.min.z
                            return `${(depth * 1000).toFixed(0)} (mm)`
                          })()}
                        </Text>
                      </Box>
                    </Flex>
                  </Box>

                  {/* Divider */}
                  <Box style={{ height: '1px', background: '#e5e5e5', marginBottom: '20px' }} />

                  {/* Modules Used */}
                  <Box mb="4">
                    <Text size="5" weight="bold" mb="3" as="div" style={{ color: '#1a1a1a' }}>
                      Modules used
                    </Text>

                    {Object.entries(placedCounts).filter(([, count]) => count > 0).length === 0 ? (
                      <Box style={{ padding: '40px 20px', textAlign: 'center' }}>
                        <Text size="2" style={{ color: '#999' }}>
                          No items in configuration.
                        </Text>
                        <Text
                          size="2"
                          style={{ color: '#999', display: 'block', marginTop: '8px' }}
                        >
                          Click here to add your first item!
                        </Text>
                      </Box>
                    ) : (
                      <Flex direction="column" gap="3">
                        {placedModelsRef.current.map(model => {
                          // Get material for this specific instance
                          const materialName = modelMaterials[model.id] || 'Default Material'
                          // Look up product info from catalog
                          const product = catalogProducts.find(p => p.id === model.modelId)
                          const modelName = product?.name || `Model ${model.modelId}`
                          const productCode =
                            product?.code ||
                            product?.name?.replace(/\s+/g, '-').toUpperCase() ||
                            `MODEL-${model.modelId}`
                          const productDimensions = product?.dimensions || ''

                          // Calculate dimensions from meshes (fallback if product dimensions not available)
                          const dims = calculateModelDimensions(model.rootNode, model.meshes)
                          const width = dims ? dims.width * 1000 : 0
                          const depth = dims ? dims.depth * 1000 : 0
                          const height = dims ? dims.height * 1000 : 0
                          const dimensionStr =
                            productDimensions ||
                            `w${width.toFixed(0)} d${depth.toFixed(0)} h${height.toFixed(0)} (mm)`

                          return (
                            <Box
                              key={model.id}
                              style={{
                                padding: '16px',
                                border: '1px solid #e5e5e5',
                                borderRadius: '8px',
                                backgroundColor: 'white',
                              }}
                            >
                              <Flex justify="between" align="start" mb="2">
                                <Text size="3" weight="bold" style={{ color: '#1a1a1a' }}>
                                  1 × {modelName}
                                </Text>
                              </Flex>

                              <Text
                                size="2"
                                style={{ color: '#666', display: 'block', marginBottom: '8px' }}
                              >
                                {productCode}
                              </Text>

                              <Text
                                size="2"
                                style={{ color: '#666', display: 'block', marginBottom: '12px' }}
                              >
                                {dimensionStr}
                              </Text>
                            </Box>
                          )
                        })}
                      </Flex>
                    )}
                  </Box>

                  {/* Action Buttons */}
                  <Box style={{ marginTop: 'auto', paddingTop: '20px' }}>
                    <Flex direction="column" gap="2">
                      <Button
                        onClick={clearAll}
                        variant="outline"
                        style={{
                          width: '100%',
                          height: '48px',
                          backgroundColor: 'black',
                          color: 'white',
                          border: 'none',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        <RotateCcw size={16} style={{ marginRight: 8 }} />
                        Reset
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          // Prompt for a design ID to load
                          const designId = window.prompt('Enter design ID to load:')
                          if (designId) {
                            const url = new URL(window.location.href)
                            url.searchParams.set('design', designId)
                            window.location.href = url.toString()
                          }
                        }}
                        style={{
                          width: '100%',
                          height: '48px',
                          backgroundColor: 'black',
                          color: 'white',
                          border: 'none',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          fontWeight: '500',
                        }}
                      >
                        <FolderOpen size={16} style={{ marginRight: 8 }} />
                        Load Configuration
                      </Button>
                    </Flex>
                  </Box>
                </Box>
              </Tabs.Content>

              <Tabs.Content value="2">
                <Box p="5" style={{ height: '100%' }}>
                  <Text size="5" weight="bold" mb="2" as="div">
                    Download
                  </Text>
                  <Text size="2" mb="5" as="div" style={{ color: 'var(--gray-11)' }}>
                    Export your design in various formats
                  </Text>

                  <Flex direction="column" gap="2">
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={handleGeneratePDF}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <FileText size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Generating...' : 'Generate PDF'}
                    </Button>
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={() => handleExportImage()}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <Image size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Exporting...' : 'High-res Image'}
                    </Button>
                    <Button
                      variant="outline"
                      style={{
                        width: '100%',
                        height: '48px',
                        backgroundColor: 'black',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500',
                        justifyContent: 'flex-start',
                        paddingLeft: '16px',
                      }}
                      onClick={handleExportSTL}
                      disabled={isExporting || placedModelsRef.current.length === 0}
                    >
                      <BoxIcon size={16} style={{ marginRight: 8 }} />
                      {isExporting ? 'Exporting...' : 'Export 3D STEP File'}
                    </Button>
                  </Flex>

                  <Text size="5" weight="bold" mt="6" mb="2" as="div">
                    Share
                  </Text>
                  <Text size="2" mb="3" as="div" style={{ color: 'var(--gray-11)' }}>
                    Copy a link to send from your own email or messages
                  </Text>
                  <Flex direction="column" gap="2">
                    <QRDialog onGenerateShare={handleGenerateShare} />
                  </Flex>
                </Box>
              </Tabs.Content>

              <Tabs.Content value="3">
                <Box p="5" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                  <Text size="5" weight="bold" mb="4" as="div">
                    Settings
                  </Text>

                  <Flex direction="column" gap="4">
                    {/* Snap Items */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Copy size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Snap items
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Easily align items to each other
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            S
                          </Box>
                          <Switch
                            checked={settings.snapItems}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, snapItems: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Camera Auto-Framing */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Camera size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Camera auto-framing
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Automatically center in viewport
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            C
                          </Box>
                          <Switch
                            checked={settings.cameraAutoFraming}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, cameraAutoFraming: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Show Measurements */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Ruler size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Show measurements
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Display measurement of your combined configuration
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            M
                          </Box>
                          <Switch
                            checked={settings.showMeasurements}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, showMeasurements: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Show Grid */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Grid3x3 size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Show grid
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Display grid on floor
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            G
                          </Box>
                          <Switch
                            checked={settings.showGrid}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, showGrid: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Use Imperial Units */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Ruler size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Use imperial units
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Show measurements in feet and inches
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            U
                          </Box>
                          <Switch
                            checked={settings.useImperialUnits}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, useImperialUnits: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>

                    {/* Lock for Edit */}
                    <Box>
                      <Flex align="center" justify="between" mb="2">
                        <Flex align="center" gap="3">
                          <Box
                            style={{
                              width: '32px',
                              height: '32px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: 'var(--gray-3)',
                              borderRadius: '6px',
                            }}
                          >
                            <Lock size={16} />
                          </Box>
                          <Box>
                            <Text size="3" weight="medium" as="div">
                              Lock for edit – 'view only' mode
                            </Text>
                            <Text size="1" style={{ color: 'var(--gray-11)' }}>
                              Prevent items from being unintentionally moved around
                            </Text>
                          </Box>
                        </Flex>
                        <Flex align="center" gap="2">
                          <Box
                            style={{
                              backgroundColor: 'var(--gray-12)',
                              color: 'white',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '11px',
                              fontWeight: '500',
                            }}
                          >
                            X
                          </Box>
                          <Switch
                            checked={settings.lockForEdit}
                            onCheckedChange={checked =>
                              setSettings(prev => ({ ...prev, lockForEdit: checked }))
                            }
                          />
                        </Flex>
                      </Flex>
                    </Box>
                  </Flex>
                </Box>
              </Tabs.Content>
            </Box>
          </Tabs.Root>
        </Box>

        {isBootstrapping && (
          <Box
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 40,
              background: 'transparent',
            }}
          >
            <AppSkeleton />
          </Box>
        )}
      </Box>
    </SceneErrorBoundary>
  )
}
