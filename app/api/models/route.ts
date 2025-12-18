import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', 'Models [ UK ]')
    const productsPath = path.join(process.cwd(), 'data', 'products.json')

    let productNames: Record<string, { name: string; dimensions: string; line: string }> = {}
    if (fs.existsSync(productsPath)) {
      try {
        productNames = JSON.parse(fs.readFileSync(productsPath, 'utf8'))
      } catch (err) {
        console.error('Error parsing products.json:', err)
      }
    }

    const files = fs.readdirSync(modelsDir)
    const glbFiles = files
      .filter(file => file.endsWith('.glb'))
      .map(file => {
        const id = parseInt(file.replace('Model_', '').replace('.glb', ''))
        const productInfo = productNames[id] || {
          name: `Model ${id}`,
          dimensions: '',
          line: 'product1',
        }
        return {
          id,
          name: productInfo.name,
          dimensions: productInfo.dimensions,
          line: productInfo.line || 'product1',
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
