'use server'

import fs from 'fs'
import path from 'path'
import { revalidatePath } from 'next/cache'

const PRODUCTS_JSON_PATH = path.join(process.cwd(), 'data', 'products.json')
const SETTINGS_JSON_PATH = path.join(process.cwd(), 'data', 'settings.json')
const MODELS_DIR = path.join(process.cwd(), 'public', 'Models [ UK ]')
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

    // Read Product 1 models from main directory
    const files = fs.readdirSync(MODELS_DIR)
    const glbFiles = files.filter(
      file => file.endsWith('.glb') && !fs.statSync(path.join(MODELS_DIR, file)).isDirectory()
    )

    for (const file of glbFiles) {
      const id = parseInt(file.replace('Model_', '').replace('.glb', ''))
      const meta = productMetadata[id] || {
        name: `Model ${id}`,
        dimensions: '',
        line: 'product1',
      }

      let size = 0
      let date = new Date().toISOString()

      try {
        const stats = fs.statSync(path.join(MODELS_DIR, file))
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
        file: file,
        size: (size / (1024 * 1024)).toFixed(2) + ' MB',
        lastModified: date,
      })
    }

    // Read Product 2 models from Second Models subdirectory
    const secondModelsDir = path.join(MODELS_DIR, 'Second Models')
    if (fs.existsSync(secondModelsDir)) {
      const secondFiles = fs.readdirSync(secondModelsDir)
      const secondGlbFiles = secondFiles.filter(file => file.endsWith('.glb'))

      for (const file of secondGlbFiles) {
        const baseId = parseInt(file.replace('Model_', '').replace('.glb', ''))
        const id = 100 + baseId // Product 2 IDs are 101-112
        const meta = productMetadata[id] || {
          name: `Model ${baseId}`,
          dimensions: '',
          line: 'product2',
        }

        let size = 0
        let date = new Date().toISOString()

        try {
          const stats = fs.statSync(path.join(secondModelsDir, file))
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
          file: `Second Models/${file}`,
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
