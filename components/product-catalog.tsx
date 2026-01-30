'use client'

import { useState, useEffect } from 'react'
import { Box, Text, Flex } from '@radix-ui/themes'
import '@radix-ui/themes/styles.css'
import { ProductGridSkeleton } from '@/components/ui/skeleton'
import dynamic from 'next/dynamic'

// Dynamic import to avoid SSR issues with Babylon.js
const ModelThumbnail = dynamic(() => import('./model-thumbnail'), {
  ssr: false,
  loading: () => (
    <Box
      style={{
        width: '100%',
        aspectRatio: '1',
        backgroundColor: '#f8f8f8',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#bbb"
        strokeWidth="1.5"
      >
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    </Box>
  ),
})

interface Product {
  id: number
  name: string
  dimensions: string
  file: string
  line: 'product1' | 'product2'
  thumbnail?: string | null
}

export default function ProductCatalog({
  onSelect,
  selectedId,
  products = [],
  loading = false,
}: {
  onSelect?: (id: number) => void
  selectedId?: number | null
  products?: Product[]
  loading?: boolean
}) {
  const [mounted, setMounted] = useState(false)
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({})
  const [hqThumbnails, setHqThumbnails] = useState<Record<number, string>>({})
  const [bulkDownloading, setBulkDownloading] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleThumbnailReady = (productId: number, dataUrl: string) => {
    setThumbnails(prev => (prev[productId] === dataUrl ? prev : { ...prev, [productId]: dataUrl }))
  }

  const triggerDownload = (name: string, dataUrl: string) => {
    const link = document.createElement('a')
    const safeName = `${name || 'model'}.png`.replace(/\s+/g, '_')
    link.href = dataUrl
    link.download = safeName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const generateHighResThumbnail = async (product: Product, renderSize = 1024) => {
    const cacheHit = hqThumbnails[product.id]
    if (cacheHit) return cacheHit

    // Slightly higher quality render dedicated for exports
    const BABYLON = await import('@babylonjs/core')
    await import('@babylonjs/loaders/glTF')

    const canvas = document.createElement('canvas')
    canvas.width = renderSize
    canvas.height = renderSize
    canvas.style.display = 'none'
    document.body.appendChild(canvas)

    const engine = new BABYLON.Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true,
      alpha: true,
    })

    const scene = new BABYLON.Scene(engine)
    scene.clearColor = new BABYLON.Color4(0.96, 0.96, 0.97, 1)

    const camera = new BABYLON.ArcRotateCamera(
      'hq_camera',
      Math.PI / 5,
      Math.PI / 3.2,
      5,
      BABYLON.Vector3.Zero(),
      scene
    )
    camera.minZ = 0.01

    const keyLight = new BABYLON.DirectionalLight('hq_key', new BABYLON.Vector3(-0.5, -1, -0.5), scene)
    keyLight.intensity = 1.2
    keyLight.diffuse = new BABYLON.Color3(1, 0.98, 0.95)

    const fillLight = new BABYLON.HemisphericLight('hq_fill', new BABYLON.Vector3(0.5, 0.3, 0.5), scene)
    fillLight.intensity = 0.6
    fillLight.diffuse = new BABYLON.Color3(0.9, 0.92, 1)
    fillLight.groundColor = new BABYLON.Color3(0.4, 0.4, 0.45)

    const rimLight = new BABYLON.DirectionalLight('hq_rim', new BABYLON.Vector3(0.3, -0.2, 1), scene)
    rimLight.intensity = 0.4
    rimLight.diffuse = new BABYLON.Color3(1, 1, 1)

    let fullPath = product.file
    if (!product.file.startsWith('/') && !product.file.startsWith('http')) {
      fullPath = `/${product.file}`
    }

    const lastSlash = fullPath.lastIndexOf('/')
    const rootUrl = fullPath.substring(0, lastSlash + 1)
    const fileName = fullPath.substring(lastSlash + 1)

    const result = await BABYLON.SceneLoader.ImportMeshAsync('', rootUrl, fileName, scene)

    const meshes = result.meshes.filter(m => m.name !== '__root__')
    if (meshes.length > 0) {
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
      camera.radius = maxDim * 2.4
      camera.alpha = Math.PI / 5
      camera.beta = Math.PI / 3.2

      meshes.forEach((mesh, index) => {
        const mat = new BABYLON.StandardMaterial(`hq_mat_${mesh.name}`, scene)
        const baseGray = 0.62 + (index % 3) * 0.04
        mat.diffuseColor = new BABYLON.Color3(baseGray, baseGray, baseGray + 0.02)
        mat.specularColor = new BABYLON.Color3(0.35, 0.35, 0.38)
        mat.specularPower = 32
        mat.backFaceCulling = false
        mat.ambientColor = new BABYLON.Color3(0.15, 0.15, 0.16)
        mesh.material = mat
      })
    }

    await new Promise<void>(resolve => {
      scene.executeWhenReady(() => {
        for (let i = 0; i < 8; i++) {
          scene.render()
        }
        resolve()
      })
    })

    const dataUrl = canvas.toDataURL('image/png', 1.0)

    setHqThumbnails(prev => ({ ...prev, [product.id]: dataUrl }))

    scene.dispose()
    engine.dispose()
    if (canvas.parentNode) {
      canvas.parentNode.removeChild(canvas)
    }

    return dataUrl
  }

  const downloadImage = async (product: Product, highQuality = false) => {
    const dataUrl = highQuality ? await generateHighResThumbnail(product) : thumbnails[product.id]
    if (!dataUrl) return
    triggerDownload(product.name, dataUrl)
  }

  const downloadAllHighQuality = async () => {
    if (bulkDownloading || products.length === 0) return
    setBulkDownloading(true)

    try {
      for (const product of products) {
        const dataUrl = await generateHighResThumbnail(product)
        triggerDownload(product.name, dataUrl)
      }
    } finally {
      setBulkDownloading(false)
    }
  }

  return (
    <Box
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
        overflow: 'hidden',
        backgroundColor: '#fafafa',
      }}
    >
      {/* Filter Section */}
      <Box p="4" style={{ borderBottom: '1px solid #e0e0e0', background: '#fff', flexShrink: 0 }}>
        <Text
          size="2"
          weight="medium"
          mb="2"
          as="div"
          style={{
            fontSize: '13px',
            color: '#666',
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          Filter
        </Text>

        <Flex direction="column" gap="2" style={{ marginTop: 6 }}>
          <Text
            size="2"
            weight="medium"
            style={{ color: '#333', marginBottom: '4px', fontSize: '12px' }}
          >
            Category
          </Text>
          {mounted && (
            <select
              style={{
                width: '100%',
                borderRadius: 6,
                border: '1px solid #d0d0d0',
                padding: '10px 12px',
                fontSize: 14,
                backgroundColor: 'white',
                WebkitAppearance: 'none',
                appearance: 'none',
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 10 10'%3E%3Cpath fill='%23666' d='M5 7L1 3h8z'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 10px center',
                paddingRight: '32px',
                cursor: 'pointer',
              }}
            >
              <option>All</option>
            </select>
          )}
        </Flex>

        <Flex gap="2" style={{ marginTop: 12 }}>
          <button
            type="button"
            onClick={downloadAllHighQuality}
            disabled={bulkDownloading || loading || products.length === 0}
            style={{
              border: '1px solid #d0d0d0',
              borderRadius: 8,
              padding: '10px 12px',
              background: bulkDownloading ? '#f3f3f3' : '#fff',
              cursor: bulkDownloading || loading ? 'not-allowed' : 'pointer',
              fontSize: 13,
              color: '#222',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
              transition: 'transform 0.12s ease, box-shadow 0.12s ease',
            }}
            onMouseEnter={e => {
              if (!bulkDownloading && !loading) {
                e.currentTarget.style.transform = 'translateY(-1px)'
                e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.12)'
              }
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = 'none'
              e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.08)'
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#222"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3v12" />
              <path d="M6 9l6 6 6-6" />
              <path d="M5 19h14" />
            </svg>
            {bulkDownloading ? 'Preparing high‑quality images…' : 'Download all (HQ PNG)'}
          </button>
        </Flex>
      </Box>

      {/* Products Grid (2 columns for right sidebar) */}
      <Box
        className="product-grid-wrapper"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          minHeight: 0,
          backgroundColor: '#fafafa',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {loading ? (
          <ProductGridSkeleton count={6} />
        ) : (
          <Box className="product-grid">
            {products.map(product => (
              <Box
                key={product.id}
                className="product-card"
                style={{
                  position: 'relative',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  minWidth: 0,
                  overflow: 'hidden',
                  borderWidth: '2px',
                  borderStyle: 'solid',
                  borderColor: selectedId === product.id ? '#3b82f6' : '#e5e5e5',
                  borderRadius: '8px',
                  padding: 0,
                  backgroundColor: '#ffffff',
                  transition: 'all 0.2s ease',
                  boxShadow:
                    selectedId === product.id ? '0 2px 8px rgba(59, 130, 246, 0.15)' : 'none',
                }}
                onClick={() => {
                  if (onSelect) {
                    onSelect(product.id)
                  }
                }}
                onMouseEnter={e => {
                  if (selectedId !== product.id) {
                    e.currentTarget.style.borderColor = '#d0d0d0'
                  }
                }}
                onMouseLeave={e => {
                  if (selectedId !== product.id) {
                    e.currentTarget.style.borderColor = '#e5e5e5'
                  }
                }}
              >
                {/* 3D Model Thumbnail */}
                <ModelThumbnail
                  modelPath={product.file}
                  size={120}
                  selected={selectedId === product.id}
                  onThumbnailReady={(dataUrl) => handleThumbnailReady(product.id, dataUrl)}
                  fallbackIcon={
                    <svg
                      width="40"
                      height="40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={selectedId === product.id ? '#3b82f6' : '#bbb'}
                      strokeWidth="1.5"
                    >
                      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                      <line x1="12" y1="22.08" x2="12" y2="12" />
                    </svg>
                  }
                />

                  {/* Download still image */}
                  <button
                    type="button"
                    aria-label={`Download ${product.name} image`}
                    onClick={e => {
                      e.stopPropagation()
                      downloadImage(product, true)
                    }}
                    disabled={!thumbnails[product.id] && !hqThumbnails[product.id]}
                    style={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      border: 'none',
                      background: 'rgba(255,255,255,0.9)',
                      borderRadius: 8,
                      padding: '6px',
                      cursor: thumbnails[product.id] || hqThumbnails[product.id] ? 'pointer' : 'not-allowed',
                      boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                      transition: 'transform 0.15s ease, box-shadow 0.15s ease',
                      opacity: thumbnails[product.id] || hqThumbnails[product.id] ? 1 : 0.5,
                    }}
                    onMouseEnter={e => {
                      if (thumbnails[product.id] || hqThumbnails[product.id]) {
                        e.currentTarget.style.transform = 'translateY(-1px)'
                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.18)'
                      }
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.transform = 'none'
                      e.currentTarget.style.boxShadow = '0 1px 4px rgba(0,0,0,0.12)'
                    }}
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#333"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 3v12" />
                      <path d="M6 9l6 6 6-6" />
                      <path d="M5 19h14" />
                    </svg>
                  </button>
                <Box p="3" style={{ backgroundColor: 'white' }}>
                  <Text
                    size="2"
                    weight="medium"
                    as="div"
                    style={{
                      fontSize: '13px',
                      lineHeight: '1.3',
                      marginBottom: '2px',
                      color: '#1a1a1a',
                    }}
                  >
                    {product.name}
                  </Text>
                  {product.dimensions && (
                    <Text
                      size="1"
                      as="div"
                      style={{
                        color: '#888',
                        fontSize: '11px',
                        lineHeight: '1.3',
                      }}
                    >
                      {product.dimensions}
                    </Text>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Box>
  )
}
