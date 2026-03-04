'use server'

import fs from 'fs'
import path from 'path'
import { revalidatePath } from 'next/cache'
import summaryData from '@/data/models-summary.json'
import { readJSON, writeJSON } from '@/lib/storage'

const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'
const THUMBNAILS_DIR = path.join(process.cwd(), 'public', 'thumbnails')

type SummaryEntry = {
  output?: string
  model?: string
  compressedKB?: number
}

function getSummary(): SummaryEntry[] {
  try {
    const SUMMARY_JSON_PATH = path.join(process.cwd(), 'reports', 'models', 'summary.json')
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
    const productMetadata = await readJSON<
      Record<string, { name: string; dimensions: string; line: string; code?: string }>
    >('products', {})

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
    const productMetadata = await readJSON<
      Record<string, { name: string; dimensions: string; line: string; code?: string }>
    >('products', {})

    const existing = productMetadata[id]
    productMetadata[id] = {
      name,
      dimensions,
      line,
      ...(existing?.code ? { code: existing.code } : {}),
    }

    const result = await writeJSON('products', productMetadata)
    if (!result.success) {
      return { success: false, error: result.error || 'Failed to save metadata' }
    }

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to update product metadata:', err)
    return { success: false, error: 'Failed to save metadata' }
  }
}

export async function updateProductDimensionsBatch(updates: Record<string, string>) {
  try {
    const productMetadata = await readJSON<
      Record<string, { name: string; dimensions: string; line: string; code?: string }>
    >('products', {})

    let updatedCount = 0
    Object.keys(updates).forEach(id => {
      const dim = updates[id]
      if (productMetadata[id]) {
        productMetadata[id].dimensions = dim
        updatedCount++
      } else {
        productMetadata[id] = {
          name: `Model ${id}`,
          dimensions: dim,
          line: parseInt(id) > 100 ? 'product2' : 'product1',
        }
        updatedCount++
      }
    })

    const result = await writeJSON('products', productMetadata)
    if (!result.success) {
      return { success: false, error: result.error || 'Failed to save dimensions' }
    }

    revalidatePath('/api/models')
    return { success: true, count: updatedCount }
  } catch (err) {
    console.error('Failed to batch update dimensions:', err)
    return { success: false, error: 'Failed to save dimensions' }
  }
}

const useBlob = !!process.env.VERCEL && !!process.env.BLOB_READ_WRITE_TOKEN

export async function uploadModel(id: number, file: File) {
  try {
    if (useBlob) {
      const { put } = await import('@vercel/blob')
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      await put(`models/Model_${id}.glb`, buffer, {
        access: 'public',
        contentType: 'model/gltf-binary',
        addRandomSuffix: false,
      })
    } else {
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      const modelsDir = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
      const filePath = path.join(modelsDir, `Model_${id}.glb`)
      if (!fs.existsSync(modelsDir)) fs.mkdirSync(modelsDir, { recursive: true })
      fs.writeFileSync(filePath, buffer)
    }

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to upload model:', err)
    return { success: false, error: 'Failed to upload file' }
  }
}

export async function uploadThumbnail(id: number, file: File) {
  try {
    if (useBlob) {
      const { put } = await import('@vercel/blob')
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      await put(`thumbnails/MODEL_${id}.png`, buffer, {
        access: 'public',
        contentType: 'image/png',
        addRandomSuffix: false,
      })
    } else {
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)
      const filePath = path.join(THUMBNAILS_DIR, `MODEL_${id}.png`)
      if (!fs.existsSync(THUMBNAILS_DIR)) fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })
      fs.writeFileSync(filePath, buffer)
    }
    return { success: true }
  } catch (err) {
    console.error('Failed to upload thumbnail:', err)
    return { success: false, error: 'Failed to upload image' }
  }
}

export async function getSettings() {
  try {
    const settings = await readJSON<Record<string, unknown>>('settings', {})
    return { success: true as const, settings }
  } catch {
    return { success: false as const, error: 'Failed to read settings' }
  }
}

export async function updateSettings(settings: Record<string, unknown>) {
  try {
    const result = await writeJSON('settings', settings)
    if (!result.success) {
      return { success: false, error: result.error || 'Failed to save settings' }
    }
    revalidatePath('/')
    return { success: true }
  } catch (err) {
    console.error('Failed to save settings:', err)
    return { success: false, error: 'Failed to save settings' }
  }
}

export async function deleteModel(id: number) {
  try {
    if (useBlob) {
      try {
        const { list, del } = await import('@vercel/blob')
        const modelBlobs = await list({ prefix: `models/Model_${id}.glb`, limit: 10 })
        if (modelBlobs.blobs.length > 0) {
          await del(modelBlobs.blobs.map(b => b.url))
        }
        const thumbBlobs = await list({ prefix: `thumbnails/MODEL_${id}.png`, limit: 10 })
        if (thumbBlobs.blobs.length > 0) {
          await del(thumbBlobs.blobs.map(b => b.url))
        }
      } catch (e) {
        console.warn('Blob delete failed (may not exist):', e)
      }
    } else {
      const modelsDir = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
      const filePath = path.join(modelsDir, `Model_${id}.glb`)
      const thumbPath = path.join(THUMBNAILS_DIR, `MODEL_${id}.png`)
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath)
    }

    // Remove from metadata
    const productMetadata = await readJSON<Record<string, { name: string; dimensions: string; line: string }>>('products', {})
    delete productMetadata[id]
    await writeJSON('products', productMetadata)

    revalidatePath('/api/models')
    return { success: true }
  } catch (err) {
    console.error('Failed to delete model:', err)
    return { success: false, error: 'Failed to delete file' }
  }
}
