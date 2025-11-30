import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
  try {
    const modelsDir = path.join(process.cwd(), 'public', 'Models [ UK ]')
    const files = fs.readdirSync(modelsDir)
    const glbFiles = files.filter(file => file.endsWith('.glb')).map(file => {
      const id = parseInt(file.replace('Model_', '').replace('.glb', ''))
      return {
        id,
        name: `Model ${id}`,
        file: file
      }
    }).sort((a, b) => a.id - b.id)

    return NextResponse.json(glbFiles)
  } catch (error) {
    console.error('Error reading models directory:', error)
    return NextResponse.json({ error: 'Failed to load models' }, { status: 500 })
  }
}