'use server'

import fs from 'fs'
import path from 'path'
import { revalidatePath } from 'next/cache'
import summaryData from '@/data/models-summary.json'

const PRODUCTS_JSON_PATH = path.join(process.cwd(), 'data', 'products.json')
const SETTINGS_JSON_PATH = path.join(process.cwd(), 'data', 'settings.json')
const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'
const THUMBNAILS_DIR = path.join(process.cwd(), 'public', 'thumbnails')
const SUMMARY_JSON_PATH = path.join(process.cwd(), 'reports', 'models', 'summary.json')

type SummaryEntry = {
  output?: string
  model?: string
  compressedKB?: number
}

function getSummary(): SummaryEntry[] {
  try {
    if (fs.existsSync(SUMMARY_JSON_PATH)) {
      return JSON.parse(fs.readFileSync(SUMMARY_JSON_PATH, 'utf8'))
    }
  } catch (e) {
    console.warn('Could not read summary.json:', e)
  }
  return (Array.isArray(summaryData) ? summaryData : []) as SummaryEntry[]
}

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

    const summary = getSummary()
    const entries = summary
      .map(entry => entry.output || entry.model)
      .filter((value): value is string => Boolean(value))

    const p4Files = entries
      .filter(file => file.startsWith('P4/') && file.endsWith('.glb'))
      .sort((a, b) => a.localeCompare(b))

    const p3Files = entries
      .filter(file => file.startsWith('P3/') && file.endsWith('.glb'))
      .sort((a, b) => a.localeCompare(b))

    const sizeLookup = new Map<string, number>()
    summary.forEach(entry => {
      const file = entry.output || entry.model
      if (file && typeof entry.compressedKB === 'number') {
        sizeLookup.set(file, entry.compressedKB)
      }
    })

    for (let index = 0; index < p4Files.length; index++) {
      const file = p4Files[index]
      const filename = file.replace('P4/', '')
      const id = index + 1
      const meta = productMetadata[id] || {
        name: filename.replace('.glb', ''),
        dimensions: '',
        line: 'product1',
      }

      const sizeKb = sizeLookup.get(file) ?? 0

      allProducts.push({
        id,
        name: meta.name,
        dimensions: meta.dimensions,
        line: meta.line || 'product1',
        file: `${MODELS_BASE_DIR}/${file}`,
        size: sizeKb ? `${(sizeKb / 1024).toFixed(2)} MB` : 'N/A',
        lastModified: '',
      })
    }

    for (let index = 0; index < p3Files.length; index++) {
      const file = p3Files[index]
      const filename = file.replace('P3/', '')
      const id = 101 + index
      const meta = productMetadata[id] || {
        name: filename.replace('.glb', ''),
        dimensions: '',
        line: 'product2',
      }

      const sizeKb = sizeLookup.get(file) ?? 0

      allProducts.push({
        id,
        name: meta.name,
        dimensions: meta.dimensions,
        line: 'product2',
        file: `${MODELS_BASE_DIR}/${file}`,
        size: sizeKb ? `${(sizeKb / 1024).toFixed(2)} MB` : 'N/A',
        lastModified: '',
      })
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
    const modelsDir = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
    const filePath = path.join(modelsDir, `Model_${id}.glb`)

    if (!fs.existsSync(modelsDir)) fs.mkdirSync(modelsDir, { recursive: true })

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
    const modelsDir = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
    const filePath = path.join(modelsDir, `Model_${id}.glb`)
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
