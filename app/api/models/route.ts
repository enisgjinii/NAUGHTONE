import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

const MODELS_BASE_DIR = process.env.MODELS_BASE_DIR || 'models-compressed'
const MODELS_ROOT = path.join(process.cwd(), 'public', MODELS_BASE_DIR)

export async function GET() {
  try {
    // P4 folder for Product 1
    const p4Dir = path.join(MODELS_ROOT, 'P4')
    // P3 folder for Product 2
    const p3Dir = path.join(MODELS_ROOT, 'P3')

    // Read Product 1 models from P4 directory
    let product1Files: any[] = []
    if (fs.existsSync(p4Dir)) {
      const files = fs.readdirSync(p4Dir)
      product1Files = files
        .filter(file => file.endsWith('.glb'))
        .sort()
        .map((file, index) => {
          const id = index + 1
            return {
              id,
              name: file.replace('.glb', '').replace(/-/g, ' '),
              dimensions: '',
              line: 'product1',
              file: `${MODELS_BASE_DIR}/P4/${file}`,
            }
        })
    }

    // Read Product 2 models from P3 directory
    let product2Files: any[] = []
    if (fs.existsSync(p3Dir)) {
      const files = fs.readdirSync(p3Dir)
      product2Files = files
        .filter(file => file.endsWith('.glb'))
        .sort()
        .map((file, index) => {
          const id = 101 + index
            return {
              id,
              name: file.replace('.glb', '').replace(/-/g, ' '),
              dimensions: '',
              line: 'product2',
              file: `${MODELS_BASE_DIR}/P3/${file}`,
            }
        })
    }

    return NextResponse.json([...product1Files, ...product2Files])
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}
