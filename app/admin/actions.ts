'use server'

import fs from 'fs'
import path from 'path'
import { revalidatePath } from 'next/cache'

const PRODUCTS_JSON_PATH = path.join(process.cwd(), 'data', 'products.json')
const SETTINGS_JSON_PATH = path.join(process.cwd(), 'data', 'settings.json')
const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'
const MODELS_DIR = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
const THUMBNAILS_DIR = path.join(process.cwd(), 'public', 'thumbnails')

// Simple admin password (ideally in .env)
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'naughtone'

export async function verifyAdmin(password: string) {
  return password === ADMIN_PASSWORD
}

export async function getProducts() {
  try {
    let productMetadata: Record<string, { name: string; dimensions: string; line: string }> = {}
    if (fs.existsSync(PRODUCTS_JSON_PATH)) {
      productMetadata = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, 'utf8'))
    }

    const allProducts: {
      id: number
      name: string
      dimensions: string
      line: string
      file: string
      size: string
      lastModified: string
    }[] = []

    // Read Product 1 models from P4 directory (compressed set by MODELS_BASE_DIR)
    const p4Dir = path.join(MODELS_DIR, 'P4')
    if (fs.existsSync(p4Dir)) {
      const files = fs.readdirSync(p4Dir)
      const glbFiles = files.filter(file => file.endsWith('.glb')).sort()

      for (let index = 0; index < glbFiles.length; index++) {
        const file = glbFiles[index]
        const id = index + 1
        const meta = productMetadata[id] || {
          name: file.replace('.glb', ''),
          dimensions: '',
          line: 'product1',
        }

        let size = 0
        let date = new Date().toISOString()

        try {
          const stats = fs.statSync(path.join(p4Dir, file))
          size = stats.size
          date = stats.mtime.toISOString()
        } catch (e) {
          console.error('Error reading file stats', e)
        }

        allProducts.push({
          id,
          name: meta.name,
          dimensions: meta.dimensions,
          line: meta.line || 'product1',
          file: `${MODELS_BASE_DIR}/P4/${file}`,
          size: (size / (1024 * 1024)).toFixed(2) + ' MB',
          lastModified: date,
        })
      }
    }

    // Read Product 2 models from P3 directory
    const p3Dir = path.join(MODELS_DIR, 'P3')
    if (fs.existsSync(p3Dir)) {
      const files = fs.readdirSync(p3Dir)
      const glbFiles = files.filter(file => file.endsWith('.glb')).sort()

      for (let index = 0; index < glbFiles.length; index++) {
        const file = glbFiles[index]
        const id = 101 + index
        const meta = productMetadata[id] || {
          name: file.replace('.glb', ''),
          dimensions: '',
          line: 'product2',
        }

        let size = 0
        let date = new Date().toISOString()

        try {
          const stats = fs.statSync(path.join(p3Dir, file))
          size = stats.size
          date = stats.mtime.toISOString()
        } catch (e) {
          console.error('Error reading file stats', e)
        }

        allProducts.push({
          id,
          name: meta.name,
          dimensions: meta.dimensions,
          line: 'product2',
          file: `${MODELS_BASE_DIR}/P3/${file}`,
          size: (size / (1024 * 1024)).toFixed(2) + ' MB',
          lastModified: date,
        })
      }
    }

    // Sort by ID
    allProducts.sort((a, b) => a.id - b.id)

    return { success: true, products: allProducts }
  } catch (err) {
    console.error('Failed to get products:', err)
    return { success: false, error: 'Failed to read products' }
  }
}

export async function updateProductMetadata(
  id: number,
  name: string,
  dimensions: string,
  line: string = 'product1'
) {
  try {
    let productMetadata: Record<string, { name: string; dimensions: string; line: string }> = {}
    if (fs.existsSync(PRODUCTS_JSON_PATH)) {
      productMetadata = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, 'utf8'))
    }

    productMetadata[id] = { name, dimensions, line }
    fs.writeFileSync(PRODUCTS_JSON_PATH, JSON.stringify(productMetadata, null, 2))

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to update product metadata:', err)
    return { success: false, error: 'Failed to save metadata' }
  }
}

export async function updateProductDimensionsBatch(updates: Record<string, string>) {
  try {
    let productMetadata: Record<string, { name: string; dimensions: string; line: string }> = {}
    if (fs.existsSync(PRODUCTS_JSON_PATH)) {
      productMetadata = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, 'utf8'))
    }

    let updatedCount = 0
    // Update only dimensions for existing products
    Object.keys(updates).forEach(id => {
      const dim = updates[id]
      if (productMetadata[id]) {
        productMetadata[id].dimensions = dim
        updatedCount++
      } else {
        // If product doesn't exist in metadata (e.g. implicitly standard), create it
        // Default to product1 as fallback, or try to infer?
        // For safety, we only update existing or create minimal entries
        productMetadata[id] = {
          name: `Model ${id}`,
          dimensions: dim,
          line: parseInt(id) > 100 ? 'product2' : 'product1',
        }
        updatedCount++
      }
    })

    fs.writeFileSync(PRODUCTS_JSON_PATH, JSON.stringify(productMetadata, null, 2))
    revalidatePath('/api/models')
    return { success: true, count: updatedCount }
  } catch (err) {
    console.error('Failed to batch update dimensions:', err)
    return { success: false, error: 'Failed to save dimensions' }
  }
}

export async function uploadModel(id: number, file: File) {
  try {
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const filePath = path.join(MODELS_DIR, `Model_${id}.glb`)

    if (!fs.existsSync(MODELS_DIR)) fs.mkdirSync(MODELS_DIR, { recursive: true })

    fs.writeFileSync(filePath, buffer)

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to upload model:', err)
    return { success: false, error: 'Failed to upload file' }
  }
}

export async function uploadThumbnail(id: number, file: File) {
  try {
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const filePath = path.join(THUMBNAILS_DIR, `MODEL_${id}.png`)

    if (!fs.existsSync(THUMBNAILS_DIR)) fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })

    fs.writeFileSync(filePath, buffer)
    return { success: true }
  } catch (err) {
    console.error('Failed to upload thumbnail:', err)
    return { success: false, error: 'Failed to upload image' }
  }
}

export async function getSettings() {
  try {
    if (fs.existsSync(SETTINGS_JSON_PATH)) {
      const settings = JSON.parse(fs.readFileSync(SETTINGS_JSON_PATH, 'utf8'))
      return { success: true, settings }
    }
    return { success: true, settings: {} }
  } catch {
    return { success: false, error: 'Failed to read settings' }
  }
}

export async function updateSettings(settings: Record<string, unknown>) {
  try {
    fs.writeFileSync(SETTINGS_JSON_PATH, JSON.stringify(settings, null, 2))
    revalidatePath('/')
    return { success: true }
  } catch {
    return { success: false, error: 'Failed to save settings' }
  }
}

export async function deleteModel(id: number) {
  try {
    const filePath = path.join(MODELS_DIR, `Model_${id}.glb`)
    const thumbPath = path.join(THUMBNAILS_DIR, `MODEL_${id}.png`)

    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath)

    // Also remove from metadata
    if (fs.existsSync(PRODUCTS_JSON_PATH)) {
      const productMetadata = JSON.parse(fs.readFileSync(PRODUCTS_JSON_PATH, 'utf8'))
      delete productMetadata[id]
      fs.writeFileSync(PRODUCTS_JSON_PATH, JSON.stringify(productMetadata, null, 2))
    }

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to delete model:', err)
    return { success: false, error: 'Failed to delete file' }
  }
}
