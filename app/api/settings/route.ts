import { NextResponse } from 'next/server'
import { readJSON } from '@/lib/storage'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const settings = await readJSON('settings', {})
    return NextResponse.json({ settings })
  } catch (error) {
    console.error('Error reading settings:', error)
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 })
  }
}
