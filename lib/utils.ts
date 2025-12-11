import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import {
  ArcRotateCamera,
  AbstractMesh,
  Vector3,
  BoundingInfo,
  Color3,
  StandardMaterial,
  Mesh,
  TransformNode,
} from '@babylonjs/core'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Extracts all nodes from the model and returns their information
 * @param meshes All meshes in the scene
 * @returns Array of node information
 */
export function extractModelNodes(meshes: AbstractMesh[]) {
  return meshes.map((mesh, index) => ({
    id: mesh.id || `mesh-${index}`,
    name: mesh.name || `Unnamed Mesh ${index}`,
    className: mesh.getClassName(),
    isVisible: mesh.isVisible,
    position: {
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
    },
  }))
}

/**
 * Highlights specific Solid0{number} meshes by changing their color to red
 * @param meshes All meshes in the scene
 * @param scene The Babylon.js scene
 * @param numbers Array of numbers to highlight (e.g., [79, 77, 78, 80, 73, 75, 74])
 */
export function highlightSpecificSolidMeshes(
  meshes: AbstractMesh[],
  scene: any,
  numbers: number[]
) {
  // Create an array of mesh names to highlight based on the pattern "Solid0" + number
  const meshNamesToHighlight = numbers.map(num => `Solid0${num}`)

  // Find meshes with the specified names
  const meshesToHighlight = meshes.filter(mesh => meshNamesToHighlight.includes(mesh.name))

  // Create a red material
  const redMaterial = new StandardMaterial('highlightMaterial', scene)
  redMaterial.diffuseColor = new Color3(1, 0, 0) // Red color
  redMaterial.emissiveColor = new Color3(1, 0, 0) // Red emissive
  redMaterial.specularColor = new Color3(0.5, 0.5, 0.5) // Some specular

  // Apply red material to all matching meshes
  meshesToHighlight.forEach(mesh => {
    mesh.material = redMaterial
  })

  return meshesToHighlight
}
