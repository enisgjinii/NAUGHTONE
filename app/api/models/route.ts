import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import summaryData from '@/data/models-summary.json'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'

const getThumbnailPath = (file: string): string | undefined => {
  if (!file) return undefined
  const parts = file.split('/')
  if (parts.length < 2) return undefined
  const folder = parts[parts.length - 2]
  const filename = parts[parts.length - 1]
  const stem = filename.replace(/\.glb$/i, '').replace(/-/g, '_').toUpperCase()
  return `/thumbnails/${folder}/${stem}.png`
}

type SummaryEntry = {
  output?: string
  model?: string
  compressedKB?: number
}

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', MODELS_BASE_DIR)
    const summary = (Array.isArray(summaryData) ? summaryData : []) as SummaryEntry[]
    const entries = summary
      .map(entry => entry.output || entry.model)
      .filter((value): value is string => Boolean(value))
    let existingEntries = entries
    try {
      existingEntries = entries.filter(file => fs.existsSync(path.join(modelsDir, file)))
    } catch (error) {
      console.warn('FS check failed for models; falling back to summary list.', error)
      existingEntries = entries
    }

    const p4Files = existingEntries
      .filter(file => file.startsWith('P4/') && file.endsWith('.glb'))
      .sort((a, b) => a.localeCompare(b))

    const p3Files = existingEntries
      .filter(file => file.startsWith('P3/') && file.endsWith('.glb'))
      .sort((a, b) => a.localeCompare(b))

    const product1Files = p4Files.map((file, index) => {
      const filename = file.replace('P4/', '')
      return {
        id: index + 1,
        name: filename.replace('.glb', '').replace(/-/g, ' '),
        dimensions: '',
        line: 'product1',
        file: `${MODELS_BASE_DIR}/${file}`,
        thumbnail: getThumbnailPath(`${MODELS_BASE_DIR}/${file}`),
      }
    })

    const product2Files = p3Files.map((file, index) => {
      const filename = file.replace('P3/', '')
      return {
        id: 101 + index,
        name: filename.replace('.glb', '').replace(/-/g, ' '),
        dimensions: '',
        line: 'product2',
        file: `${MODELS_BASE_DIR}/${file}`,
        thumbnail: getThumbnailPath(`${MODELS_BASE_DIR}/${file}`),
      }
    })

    return NextResponse.json([...product1Files, ...product2Files])
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}
