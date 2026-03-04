import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export const dynamic = 'force-dynamic'

const useBlob = !!process.env.VERCEL && !!process.env.BLOB_READ_WRITE_TOKEN

/**
 * GET /api/designs/[id]  – load a design by short ID
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const normalizedId = id?.trim().toLowerCase().replace(/[^a-z0-9]/g, '')

    if (!normalizedId || normalizedId.length < 4 || normalizedId.length > 32) {
      return NextResponse.json({ error: 'Invalid design ID' }, { status: 400 })
    }

    if (useBlob) {
      const { list } = await import('@vercel/blob')
      const { blobs } = await list({ prefix: `designs/${normalizedId}.json`, limit: 1 })
      if (blobs.length === 0) {
        return NextResponse.json({ error: 'Design not found' }, { status: 404 })
      }
      const res = await fetch(blobs[0].url)
      if (!res.ok) {
        return NextResponse.json({ error: 'Design not found' }, { status: 404 })
      }
      const design = await res.json()
      return NextResponse.json({ design })
    } else {
      // Local filesystem
      const filePath = path.join(process.cwd(), 'data', 'designs', `${normalizedId}.json`)
      if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: 'Design not found' }, { status: 404 })
      }
      const design = JSON.parse(fs.readFileSync(filePath, 'utf8'))
      return NextResponse.json({ design })
    }
  } catch (error) {
    console.error('Error loading design:', error)
    return NextResponse.json({ error: 'Failed to load design' }, { status: 500 })
  }
}
