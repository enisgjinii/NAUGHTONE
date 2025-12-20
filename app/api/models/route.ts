import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', 'Models [ UK ]')
    const secondModelsDir = path.join(modelsDir, 'Second Models')
    const productsPath = path.join(process.cwd(), 'data', 'products.json')

    let productNames: Record<string, { name: string; dimensions: string; line: string }> = {}
    if (fs.existsSync(productsPath)) {
      try {
        productNames = JSON.parse(fs.readFileSync(productsPath, 'utf8'))
      } catch (err) {
        console.error('Error parsing products.json:', err)
      }
    }

    // Read Product 1 models from main directory
    const files = fs.readdirSync(modelsDir)
    const product1Files = files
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

    // Read Product 2 models from Second Models subdirectory
    let product2Files: typeof product1Files = []
    if (fs.existsSync(secondModelsDir)) {
      const secondFiles = fs.readdirSync(secondModelsDir)
      product2Files = secondFiles
        .filter(file => file.endsWith('.glb'))
        .map(file => {
          // Model_01.glb -> 01 -> 101 (add 100 to avoid ID collision)
          const modelNum = parseInt(file.replace('Model_', '').replace('.glb', ''))
          const id = 100 + modelNum
          const productInfo = productNames[id] || {
            name: `Model ${modelNum}`,
            dimensions: '',
            line: 'product2',
          }
          return {
            id,
            name: productInfo.name,
            dimensions: productInfo.dimensions,
            line: 'product2',
            file: `Second Models/${file}`,
          }
        })
        .sort((a, b) => a.id - b.id)
    }

    return NextResponse.json([...product1Files, ...product2Files])
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}
