import { Scene, Tools } from '@babylonjs/core'
import { GLTF2Export } from '@babylonjs/serializers'
import jsPDF from 'jspdf'
import QRCode from 'qrcode'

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
      Tools.CreateScreenshotUsingRenderTarget(
        scene.getEngine(),
        scene.activeCamera!,
        { width, height },
        data => {
          // Convert base64 to blob
          fetch(data)
            .then(res => res.blob())
            .then(blob => resolve(blob))
            .catch(reject)
        }
      )
    } catch (error) {
      reject(error)
    }
  })
}

/**
 * Generate PDF with scene screenshot and model information
 */
export async function generatePDF(
  scene: Scene,
  placedModels: Array<{ modelId: number; count: number }>
): Promise<Blob> {
  // Create PDF
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  })

  // Add title
  pdf.setFontSize(20)
  pdf.text('3D Design Export', 20, 20)

  // Add date
  pdf.setFontSize(10)
  pdf.text(`Generated: ${new Date().toLocaleString()}`, 20, 30)

  // Capture scene screenshot
  const imageBlob = await generateHighResImage(scene, 1920, 1080)
  const imageUrl = URL.createObjectURL(imageBlob)

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      // Add image to PDF (centered, scaled to fit)
      const imgWidth = 250
      const imgHeight = (img.height * imgWidth) / img.width
      pdf.addImage(img, 'PNG', 20, 40, imgWidth, imgHeight)

      // Add model summary
      let yPos = 40 + imgHeight + 15
      pdf.setFontSize(14)
      pdf.text('Model Summary', 20, yPos)

      yPos += 10
      pdf.setFontSize(10)

      if (placedModels.length === 0) {
        pdf.text('No models placed', 20, yPos)
      } else {
        placedModels.forEach((model, index) => {
          pdf.text(`Model ${model.modelId}: ${model.count} instance(s)`, 20, yPos)
          yPos += 7
        })
      }

      // Add total count
      const totalCount = placedModels.reduce((sum, m) => sum + m.count, 0)
      yPos += 5
      pdf.setFontSize(12)
      pdf.text(`Total Models: ${totalCount}`, 20, yPos)

      // Convert to blob
      const pdfBlob = pdf.output('blob')
      URL.revokeObjectURL(imageUrl)
      resolve(pdfBlob)
    }
    img.onerror = reject
    img.src = imageUrl
  })
}

/**
 * Export scene as GLB file
 */
export async function exportGLB(scene: Scene): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      // Get only visible meshes (exclude templates and helpers)
      const meshesToExport = scene.meshes.filter(mesh => {
        const name = mesh.name.toLowerCase()
        return (
          mesh.isVisible &&
          !name.includes('_bbox') &&
          !name.includes('ground') &&
          !name.includes('skybox') &&
          !name.includes('environment') &&
          !name.includes('snap') &&
          !name.includes('guide') &&
          !name.includes('totaldimensions') &&
          !name.includes('label') &&
          !name.includes('grid')
        )
      })

      if (meshesToExport.length === 0) {
        reject(new Error('No models to export'))
        return
      }

      GLTF2Export.GLBAsync(scene, 'design', {
        shouldExportNode: node => {
          // Exclude specific system nodes and helpers
          const name = node.name.toLowerCase()
          if (
            name.includes('camera') ||
            name.includes('light') ||
            name.includes('ground') ||
            name.includes('skybox') ||
            name.includes('environment') ||
            name.includes('_bbox') ||
            name.includes('snap') ||
            name.includes('guide') ||
            name.includes('totaldimensions') ||
            name.includes('label') ||
            name.includes('grid')
          ) {
            return false
          }

          // If it's a mesh, strictly check visibility
          // Note: We check 'isVisible' which handles the mesh's own visibility property.
          // We also explicitly check `isEnabled()` for the node hierarchy.
          if (!node.isEnabled()) return false;

          // @ts-ignore - Check if it's a mesh and hidden
          if (node.isVisible === false) return false;

          return true
        },
      })
        .then(glb => {
          const blob = new Blob([glb.glTFFiles['design.glb']], {
            type: 'model/gltf-binary',
          })
          resolve(blob)
        })
        .catch(reject)
    } catch (error) {
      reject(error)
    }
  })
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
