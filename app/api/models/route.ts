import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import summaryData from '@/data/models-summary.json'

const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'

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

    const existingEntries = entries.filter(file => fs.existsSync(path.join(modelsDir, file)))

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
      }
    })

    return NextResponse.json([...product1Files, ...product2Files])
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}
