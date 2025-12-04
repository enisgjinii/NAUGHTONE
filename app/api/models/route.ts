import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const productNames: Record<number, { name: string; dimensions: string }> = {
  1: { name: 'Rhyme Single', dimensions: 'w1400 d1400 h1350 (mm)' },
  2: { name: 'Rhyme End A', dimensions: 'w1400 d1400 h1350 (mm)' },
  3: { name: 'Rhyme End B', dimensions: 'w1400 d1400 h1350 (mm)' },
  4: { name: 'Rhyme Middle', dimensions: 'w1400 d1400 h1350 (mm)' },
  5: { name: 'Rhyme Low Single', dimensions: 'w1400 d1400 h850 (mm)' },
  6: { name: 'Rhyme Low End A', dimensions: 'w1400 d1400 h850 (mm)' },
  7: { name: 'Rhyme Low End B', dimensions: 'w1400 d1400 h850 (mm)' },
  8: { name: 'Rhyme Low Middle', dimensions: 'w1400 d1400 h850 (mm)' },
  9: { name: 'Rhyme Single 9', dimensions: 'w1400 d1400 h1350 (mm)' },
  10: { name: 'Rhyme Single 10', dimensions: 'w1400 d1400 h1350 (mm)' },
  11: { name: 'Rhyme Single 11', dimensions: 'w1400 d1400 h1350 (mm)' },
  12: { name: 'Rhyme Single 12', dimensions: 'w1400 d1400 h1350 (mm)' },
  13: { name: 'Rhyme Single 13', dimensions: 'w1400 d1400 h1350 (mm)' },
}

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', 'Models [ UK ]')
    const files = fs.readdirSync(modelsDir)
    const glbFiles = files.filter(file => file.endsWith('.glb')).map(file => {
      const id = parseInt(file.replace('Model_', '').replace('.glb', ''))
      const productInfo = productNames[id] || { name: `Model ${id}`, dimensions: '' }
      return {
        id,
        name: productInfo.name,
        dimensions: productInfo.dimensions,
        file: file
      }
    }).sort((a, b) => a.id - b.id)

    return NextResponse.json(glbFiles)
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}