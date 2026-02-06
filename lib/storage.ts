/**
 * Vercel-compatible storage layer.
 *
 * On Vercel (production/preview) the filesystem is read-only, so we persist
 * JSON blobs (settings.json, products.json) to Vercel Blob Storage.
 *
 * Locally (dev) we fall back to the filesystem so everything still works
 * without a BLOB_READ_WRITE_TOKEN configured.
 *
 * Required env var on Vercel:
 *   BLOB_READ_WRITE_TOKEN  – created automatically when you link a Blob store.
 */

import fs from 'fs'
import path from 'path'

// ── helpers ────────────────────────────────────────────────────────

/** Use Vercel Blob only when we're on Vercel AND the token is present. */
const useBlob = !!process.env.VERCEL && !!process.env.BLOB_READ_WRITE_TOKEN

/** Canonical blob paths (used as Vercel Blob pathnames). */
const BLOB_PATHS = {
  settings: 'data/settings.json',
  products: 'data/products.json',
} as const

type BlobKey = keyof typeof BLOB_PATHS

/** Local filesystem equivalents. */
const localPath = (key: BlobKey) =>
  path.join(process.cwd(), BLOB_PATHS[key])

// ── read ───────────────────────────────────────────────────────────

export async function readJSON<T = Record<string, unknown>>(
  key: BlobKey,
  fallback: T = {} as T
): Promise<T> {
  if (useBlob) {
    try {
      const { list } = await import('@vercel/blob')
      const { blobs } = await list({ prefix: BLOB_PATHS[key], limit: 1 })
      if (blobs.length === 0) return fallback

      const res = await fetch(blobs[0].url)
      if (!res.ok) return fallback
      return (await res.json()) as T
    } catch (err) {
      console.error(`[storage] Failed to read blob ${key}:`, err)
      return readLocal(key, fallback)
    }
  }

  return readLocal(key, fallback)
}

function readLocal<T>(key: BlobKey, fallback: T): T {
  try {
    const p = localPath(key)
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf8')) as T
    }
  } catch (err) {
    console.warn(`[storage] Local read failed for ${key}:`, err)
  }
  return fallback
}

// ── write ──────────────────────────────────────────────────────────

export async function writeJSON(
  key: BlobKey,
  data: unknown
): Promise<{ success: boolean; error?: string }> {
  const json = JSON.stringify(data, null, 2)

  if (useBlob) {
    try {
      const { put, list, del } = await import('@vercel/blob')

      // Delete previous blob at this path
      try {
        const { blobs } = await list({ prefix: BLOB_PATHS[key], limit: 10 })
        if (blobs.length > 0) {
          await del(blobs.map(b => b.url))
        }
      } catch {
        // OK if nothing to delete
      }

      await put(BLOB_PATHS[key], json, {
        access: 'public',
        contentType: 'application/json',
        addRandomSuffix: false,
      })

      return { success: true }
    } catch (err) {
      console.error(`[storage] Failed to write blob ${key}:`, err)
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Blob write failed',
      }
    }
  }

  // Local filesystem
  try {
    const p = localPath(key)
    const dir = path.dirname(p)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(p, json)
    return { success: true }
  } catch (err) {
    console.error(`[storage] Local write failed for ${key}:`, err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Local write failed',
    }
  }
}
