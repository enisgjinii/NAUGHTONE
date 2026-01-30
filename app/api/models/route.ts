import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'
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
  return []
}

export async function GET() {
  try {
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
