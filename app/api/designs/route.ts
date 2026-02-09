import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export const dynamic = 'force-dynamic'

/** Generate a short, URL-friendly design ID (8 chars). */
function shortId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
  const ts = Date.now().toString(36).slice(-4)
  let rand = ''
  for (let i = 0; i < 4; i++) rand += chars[Math.floor(Math.random() * chars.length)]
  return ts + rand
}

const useBlob = !!process.env.VERCEL && !!process.env.BLOB_READ_WRITE_TOKEN

/**
 * POST /api/designs  – save a design, return a short ID
 * Body: { design: object }   →  { id: string }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json()
    const design = body.design
    if (!design) {
      return NextResponse.json({ error: 'Missing design data' }, { status: 400 })
    }

    const id = shortId()
    const json = JSON.stringify(design)

    if (useBlob) {
      const { put } = await import('@vercel/blob')
      await put(`designs/${id}.json`, json, {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
      })
    } else {
      // Local filesystem
      const dir = path.join(process.cwd(), 'data', 'designs')
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, `${id}.json`), json)
    }

    return NextResponse.json({ id })
  } catch (error) {
    console.error('Error saving design:', error)
    return NextResponse.json({ error: 'Failed to save design' }, { status: 500 })
  }
}
