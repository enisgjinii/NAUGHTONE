import { Scene, Tools, Vector3, ArcRotateCamera, AbstractMesh, VertexBuffer, Matrix } from '@babylonjs/core'
import '@babylonjs/core/Misc/screenshotTools'
import { GLTF2Export } from '@babylonjs/serializers'
import jsPDF from 'jspdf'
import QRCode from 'qrcode'

// Image quality presets
export type ImageQuality = 'standard' | 'high' | 'ultra' | 'print'

export interface ImageExportOptions {
  quality: ImageQuality
  transparent?: boolean
  padding?: number
}

export interface PDFExportOptions {
  includeModelList?: boolean
  includeDimensions?: boolean
  includeDate?: boolean
  orientation?: 'portrait' | 'landscape'
  paperSize?: 'a4' | 'a3' | 'letter'
  quality?: ImageQuality
  companyLogo?: string
  notes?: string
  watermarkText?: string
}

export interface GLBExportOptions {
  includeTextures?: boolean
  optimizeMeshes?: boolean
}

// Quality presets for image export
const qualityPresets = {
  standard: { width: 1920, height: 1080 },
  high: { width: 3840, height: 2160 },
  ultra: { width: 7680, height: 4320 },
  print: { width: 4961, height: 3508 }, // A3 at 300 DPI
}

/**
 * Generate a high-resolution screenshot from the Babylon scene
 */
export async function generateHighResImage(
  scene: Scene,
  width: number = 3840,
  height: number = 2160
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const engine = scene.getEngine()
      const camera = scene.activeCamera
      
      if (!engine) {
        reject(new Error('No engine available'))
        return
      }
      
      if (!camera) {
        reject(new Error('No active camera available'))
        return
      }

      // Force a render before taking screenshot to ensure scene is up to date
      scene.render()

      Tools.CreateScreenshotUsingRenderTarget(
        engine,
        camera,
        { width, height },
        (data: string) => {
          if (!data) {
            reject(new Error('Screenshot returned empty data'))
            return
          }
          // Convert base64 to blob
          fetch(data)
            .then(res => res.blob())
            .then(blob => {
              if (blob.size === 0) {
                reject(new Error('Screenshot blob is empty'))
                return
              }
              resolve(blob)
            })
            .catch(err => reject(new Error(`Failed to convert screenshot: ${err.message}`)))
        },
        'image/png',
        1,
        true // antialiasing
      )
    } catch (error) {
      reject(error)
    }
  })
}

/**
 * Generate image with quality options
 */
export async function generateImageWithQuality(
  scene: Scene,
  options: ImageExportOptions = { quality: 'high' }
): Promise<Blob> {
  const { width, height } = qualityPresets[options.quality]
  return generateHighResImage(scene, width, height)
}

/**
 * Generate multiple viewport images for PDF
 */
export async function generateMultiViewImages(
  scene: Scene,
  quality: ImageQuality = 'high'
): Promise<{ main: Blob; top?: Blob; front?: Blob }> {
  const camera = scene.activeCamera as ArcRotateCamera
  if (!camera) throw new Error('No camera found')

  const originalAlpha = camera.alpha
  const originalBeta = camera.beta
  const originalRadius = camera.radius
  const originalTarget = camera.target.clone()

  const { width, height } = qualityPresets[quality]

  // Main view (perspective)
  const main = await generateHighResImage(scene, width, height)

  // Restore camera
  camera.alpha = originalAlpha
  camera.beta = originalBeta
  camera.radius = originalRadius
  camera.target = originalTarget

  return { main }
}

/**
 * Generate PDF with scene screenshot and model information
 */
export async function generatePDF(
  scene: Scene,
  placedModels: Array<{ modelId: number; count: number; name?: string; code?: string }>,
  options: PDFExportOptions = {}
): Promise<Blob> {
  const {
    includeModelList = true,
    includeDimensions = true,
    includeDate = true,
    orientation = 'landscape',
    paperSize = 'a4',
    quality = 'high',
    notes = '',
    watermarkText = '',
  } = options

  // Create PDF
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: paperSize,
  })

  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const headerHeight = 25
  const footerHeight = 12
  const contentTop = 32
  const contentBottom = pageHeight - footerHeight - 4

  const drawHeader = (isFirstPage: boolean) => {
    pdf.setFillColor(30, 30, 30)
    pdf.rect(0, 0, pageWidth, headerHeight, 'F')
    pdf.setTextColor(255, 255, 255)
    pdf.setFontSize(18)
    pdf.setFont('helvetica', 'bold')
    pdf.text('3D DESIGN SPECIFICATION', margin, 16)

    if (includeDate && isFirstPage) {
      pdf.setFontSize(9)
      pdf.setFont('helvetica', 'normal')
      const dateStr = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      pdf.text(dateStr, pageWidth - margin - pdf.getTextWidth(dateStr), 16)
    }

    pdf.setTextColor(0, 0, 0)
  }

  const drawFooter = (pageNumber: number, totalPages: number) => {
    pdf.setFillColor(245, 245, 245)
    pdf.rect(0, pageHeight - footerHeight, pageWidth, footerHeight, 'F')
    pdf.setFontSize(8)
    pdf.setTextColor(100, 100, 100)
    pdf.text('Generated by 3D Furniture Configurator', margin, pageHeight - 5)
    const pageLabel = `Page ${pageNumber} of ${totalPages}`
    pdf.text(pageLabel, pageWidth - margin - pdf.getTextWidth(pageLabel), pageHeight - 5)
  }

  const drawWatermark = () => {
    if (!watermarkText.trim()) return
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(34)
    pdf.setTextColor(180, 25, 25)
    pdf.text(watermarkText, pageWidth / 2, pageHeight / 2 - 8, { align: 'center', angle: -24 })
    pdf.text(watermarkText, pageWidth / 2, pageHeight / 2 + 24, { align: 'center', angle: -24 })
  }

  drawHeader(true)

  // Capture scene screenshot - use print-optimized resolution (2K for good print quality)
  // Using 2560x1440 gives excellent print quality while keeping PDF size manageable (~3-8MB)
  const pdfImageWidth = Math.min(qualityPresets[quality].width, 2560)
  const pdfImageHeight = Math.min(qualityPresets[quality].height, 1440)
  const rawImageBlob = await generateHighResImage(scene, pdfImageWidth, pdfImageHeight)
  
  // Compress to JPEG for dramatically smaller PDF (PNG ~30MB -> JPEG ~2-5MB)
  const compressedBlob = await compressImageToJpeg(rawImageBlob, 0.85, 2560, 1440)
  const imageUrl = URL.createObjectURL(compressedBlob)

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        // Calculate image dimensions (fill most of the width)
        const availableWidth = pageWidth - (margin * 2)
        const maxImgHeight = orientation === 'landscape' ? 110 : 150
        let imgWidth = availableWidth
        let imgHeight = (img.height * imgWidth) / img.width
        
        if (imgHeight > maxImgHeight) {
          imgHeight = maxImgHeight
          imgWidth = (img.width * imgHeight) / img.height
        }

        // Center the image
        const imgX = (pageWidth - imgWidth) / 2
        const imgY = contentTop

        // Add shadow effect (gray rectangle behind image)
        pdf.setFillColor(220, 220, 220)
        pdf.roundedRect(imgX + 2, imgY + 2, imgWidth, imgHeight, 2, 2, 'F')
        
        // Add image with border - use JPEG format for smaller file size
        pdf.addImage(img, 'JPEG', imgX, imgY, imgWidth, imgHeight, undefined, 'MEDIUM')
        pdf.setDrawColor(200, 200, 200)
        pdf.setLineWidth(0.5)
        pdf.roundedRect(imgX, imgY, imgWidth, imgHeight, 2, 2, 'S')

        let yPos = imgY + imgHeight + 15
        const rowHeight = 6

        const resetTableBodyStyle = () => {
          pdf.setTextColor(0, 0, 0)
          pdf.setFont('helvetica', 'normal')
          pdf.setFontSize(9)
        }

        const drawModelSectionHeader = (continued = false) => {
          pdf.setFillColor(245, 245, 245)
          pdf.rect(margin, yPos - 5, pageWidth - (margin * 2), 8, 'F')
          pdf.setFontSize(11)
          pdf.setFont('helvetica', 'bold')
          const headerLabel = continued ? 'CONFIGURATION DETAILS (CONT.)' : 'CONFIGURATION DETAILS'
          pdf.text(headerLabel, margin + 3, yPos)
          yPos += 10

          pdf.setFillColor(30, 30, 30)
          pdf.rect(margin, yPos, pageWidth - (margin * 2), 7, 'F')
          pdf.setTextColor(255, 255, 255)
          pdf.setFontSize(9)
          pdf.setFont('helvetica', 'bold')
          pdf.text('Model Name', margin + 3, yPos + 5)
          pdf.text('Code', margin + 100, yPos + 5)
          pdf.text('Qty', pageWidth - margin - 15, yPos + 5)
          yPos += 10
          resetTableBodyStyle()
        }

        const addPage = (withModelHeader = false) => {
          pdf.addPage()
          drawHeader(false)
          yPos = contentTop
          if (withModelHeader) drawModelSectionHeader(true)
        }

        // Model Summary Section
        if (includeModelList && placedModels.length > 0) {
          if (yPos + 18 > contentBottom) addPage()
          drawModelSectionHeader()

          let alternate = false
          placedModels.forEach(model => {
            if (yPos + rowHeight > contentBottom) {
              addPage(true)
              alternate = false
            }

            if (alternate) {
              pdf.setFillColor(250, 250, 250)
              pdf.rect(margin, yPos - 4, pageWidth - (margin * 2), 6, 'F')
            }
            const modelName = model.name || `Model ${model.modelId}`
            const modelCode = model.code || '-'
            pdf.text(modelName.substring(0, 50), margin + 3, yPos)
            pdf.text(modelCode, margin + 100, yPos)
            pdf.text(String(model.count), pageWidth - margin - 10, yPos)
            yPos += rowHeight
            alternate = !alternate
          })

          // Total
          if (yPos + 10 > contentBottom) addPage(true)
          const totalCount = placedModels.reduce((sum, m) => sum + m.count, 0)
          yPos += 3
          pdf.setDrawColor(30, 30, 30)
          pdf.setLineWidth(0.3)
          pdf.line(margin, yPos - 2, pageWidth - margin, yPos - 2)
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(10)
          pdf.text('Total Items:', margin + 3, yPos + 3)
          pdf.text(String(totalCount), pageWidth - margin - 10, yPos + 3)
          yPos += 12
        }

        // Notes section
        if (notes) {
          const splitNotes = pdf.splitTextToSize(notes, pageWidth - (margin * 2) - 6)
          const notesHeight = Math.max(20, 10 + splitNotes.length * 4)
          if (yPos + notesHeight + 2 > contentBottom) {
            addPage()
          }

          pdf.setFillColor(255, 250, 230)
          pdf.rect(margin, yPos, pageWidth - (margin * 2), notesHeight, 'F')
          pdf.setFontSize(9)
          pdf.setFont('helvetica', 'bold')
          pdf.text('Notes:', margin + 3, yPos + 5)
          pdf.setFont('helvetica', 'normal')
          pdf.text(splitNotes, margin + 3, yPos + 10)
        }

        const totalPages = pdf.getNumberOfPages()
        for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
          pdf.setPage(pageNumber)
          drawFooter(pageNumber, totalPages)
          drawWatermark()
        }

        // Convert to blob
        const pdfBlob = pdf.output('blob')
        resolve(pdfBlob)
      } catch (error) {
        reject(error)
      } finally {
        URL.revokeObjectURL(imageUrl)
      }
    }
    img.onerror = (error) => {
      URL.revokeObjectURL(imageUrl)
      reject(error)
    }
    img.src = imageUrl
  })
}

/**
 * Export scene as binary STL file
 * STL is a simple triangle mesh format widely supported by CAD software
 */
export async function exportSTL(scene: Scene): Promise<Blob> {
  // Filter visible meshes (exclude system/helper objects)
  const meshesToExport = scene.meshes.filter(mesh => {
    const name = mesh.name.toLowerCase()
    return (
      mesh.isVisible &&
      mesh.isEnabled() &&
      mesh.getTotalVertices() > 0 &&
      !name.includes('_bbox') &&
      !name.includes('ground') &&
      !name.includes('skybox') &&
      !name.includes('environment') &&
      !name.includes('snap') &&
      !name.includes('guide') &&
      !name.includes('totaldimensions') &&
      !name.includes('label') &&
      !name.includes('grid') &&
      !name.includes('camera') &&
      !name.includes('light')
    )
  })

  if (meshesToExport.length === 0) {
    throw new Error('No models to export')
  }

  // Pre-collect mesh data so counting and writing use the exact same data
  const meshData: Array<{
    positions: Float32Array | number[]
    normals: Float32Array | number[] | null
    indices: number[] | Int32Array | Uint32Array | Uint16Array
    worldMatrix: Matrix
  }> = []

  let totalTriangles = 0
  for (const mesh of meshesToExport) {
    const positions = mesh.getVerticesData(VertexBuffer.PositionKind)
    const indices = mesh.getIndices()
    if (!positions || !indices || indices.length === 0) continue

    const normals = mesh.getVerticesData(VertexBuffer.NormalKind)
    const worldMatrix = mesh.computeWorldMatrix(true)
    totalTriangles += Math.floor(indices.length / 3)
    meshData.push({ positions, normals, indices, worldMatrix })
  }

  if (totalTriangles === 0) {
    throw new Error('No geometry data to export')
  }

  // Binary STL format:
  // 80 bytes header + 4 bytes triangle count + (50 bytes per triangle)
  const bufferSize = 80 + 4 + totalTriangles * 50
  const buffer = new ArrayBuffer(bufferSize)
  const dataView = new DataView(buffer)

  // Write 80-byte header
  const header = 'STL exported from 3D Furniture Configurator'
  for (let i = 0; i < 80; i++) {
    dataView.setUint8(i, i < header.length ? header.charCodeAt(i) : 0)
  }

  // Write triangle count
  dataView.setUint32(80, totalTriangles, true) // little-endian

  let offset = 84

  for (const { positions, normals, indices, worldMatrix } of meshData) {
    for (let i = 0; i + 2 < indices.length; i += 3) {
      const i0 = indices[i]
      const i1 = indices[i + 1]
      const i2 = indices[i + 2]

      // Bounds check vertex indices against positions array
      const maxIdx = Math.max(i0, i1, i2)
      if (maxIdx * 3 + 2 >= positions.length) continue

      // Get vertices in local space
      const v0 = new Vector3(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2])
      const v1 = new Vector3(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2])
      const v2 = new Vector3(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2])

      // Transform to world space
      const wv0 = Vector3.TransformCoordinates(v0, worldMatrix)
      const wv1 = Vector3.TransformCoordinates(v1, worldMatrix)
      const wv2 = Vector3.TransformCoordinates(v2, worldMatrix)

      // Compute face normal
      let normal: Vector3
      if (normals && maxIdx * 3 + 2 < normals.length) {
        const n0 = new Vector3(normals[i0 * 3], normals[i0 * 3 + 1], normals[i0 * 3 + 2])
        normal = Vector3.TransformNormal(n0, worldMatrix).normalize()
      } else {
        const edge1 = wv1.subtract(wv0)
        const edge2 = wv2.subtract(wv0)
        normal = Vector3.Cross(edge1, edge2).normalize()
      }

      // Ensure we don't write past the buffer
      if (offset + 50 > bufferSize) break

      // Write normal (3 floats)
      dataView.setFloat32(offset, normal.x, true); offset += 4
      dataView.setFloat32(offset, normal.y, true); offset += 4
      dataView.setFloat32(offset, normal.z, true); offset += 4

      // Write vertex 0
      dataView.setFloat32(offset, wv0.x, true); offset += 4
      dataView.setFloat32(offset, wv0.y, true); offset += 4
      dataView.setFloat32(offset, wv0.z, true); offset += 4

      // Write vertex 1
      dataView.setFloat32(offset, wv1.x, true); offset += 4
      dataView.setFloat32(offset, wv1.y, true); offset += 4
      dataView.setFloat32(offset, wv1.z, true); offset += 4

      // Write vertex 2
      dataView.setFloat32(offset, wv2.x, true); offset += 4
      dataView.setFloat32(offset, wv2.y, true); offset += 4
      dataView.setFloat32(offset, wv2.z, true); offset += 4

      // Attribute byte count (unused, set to 0)
      dataView.setUint16(offset, 0, true); offset += 2
    }
  }

  // Return only the bytes actually written (in case some triangles were skipped)
  return new Blob([buffer.slice(0, offset)], { type: 'application/sla' })
}

/**
 * Get GLB file size estimate
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

/**
 * Generate QR code for sharing URL
 */
export async function generateQRCode(url: string): Promise<string> {
  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
    return qrDataUrl
  } catch (error) {
    console.error('Error generating QR code:', error)
    throw error
  }
}

/**
 * Download a blob as a file
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Download data URL as file
 */
export function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
/**
 * Compress a PNG image to JPEG with configurable quality
 * Optionally resize to reduce file size while maintaining sharpness
 */
export async function compressImageToJpeg(
  imageBlob: Blob,
  quality: number = 0.8,
  maxWidth?: number,
  maxHeight?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        let targetWidth = img.width
        let targetHeight = img.height

        // Resize if max dimensions are provided
        if (maxWidth && maxHeight) {
          const aspectRatio = img.width / img.height
          if (img.width > maxWidth || img.height > maxHeight) {
            if (aspectRatio > maxWidth / maxHeight) {
              targetWidth = maxWidth
              targetHeight = Math.round(maxWidth / aspectRatio)
            } else {
              targetHeight = maxHeight
              targetWidth = Math.round(maxHeight * aspectRatio)
            }
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = targetWidth
        canvas.height = targetHeight
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Failed to get canvas context'))
          return
        }
        
        // Use high-quality image scaling
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight)
        
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob)
            } else {
              reject(new Error('Failed to create JPEG blob'))
            }
          },
          'image/jpeg',
          quality
        )
      }
      img.onerror = () => reject(new Error('Failed to load image'))
      img.src = event.target?.result as string
    }
    reader.onerror = () => reject(new Error('Failed to read image blob'))
    reader.readAsDataURL(imageBlob)
  })
}

/**
 * Optimize image for email based on quality level
 * Balances visual quality with file size for email delivery
 */
export async function optimizeImageForEmail(
  imageBlob: Blob,
  quality: 'standard' | 'high' | 'ultra'
): Promise<Blob> {
  // Standard quality: high JPEG quality, keeps original 1920x1080
  if (quality === 'standard') {
    return compressImageToJpeg(imageBlob, 0.92)
  }

  // High quality: slightly reduced JPEG quality, resize to 2560x1440 (2.5K)
  if (quality === 'high') {
    return compressImageToJpeg(imageBlob, 0.88, 2560, 1440)
  }

  // Ultra quality: resize to 3840x2160 (4K) with good compression
  return compressImageToJpeg(imageBlob, 0.85, 3840, 2160)
}
