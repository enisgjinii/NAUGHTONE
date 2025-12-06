/**
 * Design Storage Utilities
 * Handles saving and loading design state for sharing
 */

export interface PlacedModel {
  id: string
  modelId: number
  position: { x: number; y: number; z: number }
  rotation: { x: number; y: number; z: number }
  scale: { x: number; y: number; z: number }
}

export interface DesignState {
  models: PlacedModel[]
  fabricId: number | null
  fabricScale: number
  fabricRotation: number
  createdAt: string
  version: string
}

const STORAGE_PREFIX = 'design_'
const CURRENT_VERSION = '1.0'

/**
 * Generate a unique design ID
 */
export function generateDesignId(): string {
  const timestamp = Date.now().toString(36)
  const randomStr = Math.random().toString(36).substring(2, 9)
  return `${timestamp}-${randomStr}`
}

/**
 * Save design state to localStorage
 */
export function saveDesign(designState: Omit<DesignState, 'createdAt' | 'version'>): string {
  const designId = generateDesignId()
  
  const fullState: DesignState = {
    ...designState,
    createdAt: new Date().toISOString(),
    version: CURRENT_VERSION
  }

  try {
    const key = `${STORAGE_PREFIX}${designId}`
    localStorage.setItem(key, JSON.stringify(fullState))
    
    // Also save to a list of all designs for potential future use
    const designList = getDesignList()
    designList.unshift({
      id: designId,
      createdAt: fullState.createdAt,
      modelCount: designState.models.length
    })
    
    // Keep only last 50 designs
    if (designList.length > 50) {
      const removed = designList.splice(50)
      // Clean up old designs from storage
      removed.forEach(d => {
        localStorage.removeItem(`${STORAGE_PREFIX}${d.id}`)
      })
    }
    
    localStorage.setItem('design_list', JSON.stringify(designList))
    
    return designId
  } catch (error) {
    console.error('Error saving design:', error)
    throw new Error('Failed to save design')
  }
}

/**
 * Load design state from localStorage
 */
export function loadDesign(designId: string): DesignState | null {
  try {
    const key = `${STORAGE_PREFIX}${designId}`
    const data = localStorage.getItem(key)
    
    if (!data) {
      return null
    }

    const state = JSON.parse(data) as DesignState
    
    // Validate version compatibility
    if (state.version !== CURRENT_VERSION) {
      console.warn('Design version mismatch, attempting to load anyway')
    }

    return state
  } catch (error) {
    console.error('Error loading design:', error)
    return null
  }
}

/**
 * Get list of all saved designs
 */
export function getDesignList(): Array<{ id: string; createdAt: string; modelCount: number }> {
  try {
    const data = localStorage.getItem('design_list')
    return data ? JSON.parse(data) : []
  } catch (error) {
    console.error('Error loading design list:', error)
    return []
  }
}

/**
 * Delete a design from storage
 */
export function deleteDesign(designId: string): boolean {
  try {
    const key = `${STORAGE_PREFIX}${designId}`
    localStorage.removeItem(key)
    
    // Update design list
    const designList = getDesignList()
    const filtered = designList.filter(d => d.id !== designId)
    localStorage.setItem('design_list', JSON.stringify(filtered))
    
    return true
  } catch (error) {
    console.error('Error deleting design:', error)
    return false
  }
}

/**
 * Check if localStorage is available
 */
export function isStorageAvailable(): boolean {
  try {
    const test = '__storage_test__'
    localStorage.setItem(test, test)
    localStorage.removeItem(test)
    return true
  } catch (error) {
    return false
  }
}
