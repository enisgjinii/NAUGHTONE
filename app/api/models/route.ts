import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const productNames: Record<number, { name: string; dimensions: string }> = {
  1: { name: 'Model 1', dimensions: 'w1400 d1400 h1350 (mm)' },
  2: { name: 'Model 2', dimensions: 'w1400 d1400 h1350 (mm)' },
  3: { name: 'Model 3', dimensions: 'w1400 d1400 h1350 (mm)' },
  4: { name: 'Model 4', dimensions: 'w1400 d1400 h1350 (mm)' },
  5: { name: 'Model 5', dimensions: 'w1400 d1400 h850 (mm)' },
  6: { name: 'Model 6', dimensions: 'w1400 d1400 h850 (mm)' },
  7: { name: 'Model 7', dimensions: 'w1400 d1400 h850 (mm)' },
  8: { name: 'Model 8', dimensions: 'w1400 d1400 h850 (mm)' },
  9: { name: 'Model 9', dimensions: 'w1400 d1400 h1350 (mm)' },
  10: { name: 'Model 10', dimensions: 'w1400 d1400 h1350 (mm)' },
  11: { name: 'Model 11', dimensions: 'w800 d800 h450 (mm)' },
  12: { name: 'Model 12', dimensions: 'w1800 d1400 h1350 (mm)' },
  13: { name: 'Model 13', dimensions: 'w1800 d1400 h1350 (mm)' },
}

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', 'Models [ UK ]')
    const files = fs.readdirSync(modelsDir)
    const glbFiles = files
      .filter(file => file.endsWith('.glb'))
      .map(file => {
        const id = parseInt(file.replace('Model_', '').replace('.glb', ''))
        const productInfo = productNames[id] || { name: `Model ${id}`, dimensions: '' }
        return {
          id,
          name: productInfo.name,
          dimensions: productInfo.dimensions,
          file: file,
        }
      })
      .sort((a, b) => a.id - b.id)

    return NextResponse.json(glbFiles)
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}
