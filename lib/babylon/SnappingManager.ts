import {
  Scene,
  AbstractMesh,
  Vector3,
  PointerDragBehavior,
  TransformNode,
} from "@babylonjs/core";

export class SnappingManager {
  private scene: Scene;
  private objects: TransformNode[] = [];
  private snapDistance: number = 2.0; // Distance threshold for snapping

  constructor(scene: Scene, snapDistance: number = 2.0) {
    this.scene = scene;
    this.snapDistance = snapDistance;
  }

  /**
   * Registers a node to be draggable and snappable
   */
  public makeDraggableAndSnappable(node: TransformNode, boundingMesh: AbstractMesh) {
    this.objects.push(node);

    // Create a drag behavior restricting movement to the XZ plane (ground)
    const dragBehavior = new PointerDragBehavior({
      dragPlaneNormal: new Vector3(0, 1, 0),
    });
    dragBehavior.useObjectOrientationForDragging = false;

    // Update position during drag
    dragBehavior.onDragObservable.add((event) => {
      node.position.addInPlace(event.delta);
      this.checkSnappingWhileDragging(node, boundingMesh);
    });

    // Finalize snap on release
    dragBehavior.onDragEndObservable.add(() => {
      this.finalizeSnap(node, boundingMesh);
    });

    node.addBehavior(dragBehavior);
  }

  /**
   * Checks for snapping against other objects while actively dragging.
   * This builds snapping "from 0" by comparing bounding box corners/edges.
   */
  private checkSnappingWhileDragging(draggedNode: TransformNode, draggedMesh: AbstractMesh) {
    // Ensure world matrices are up to date
    draggedMesh.computeWorldMatrix(true);
    let bestSnapParams = this.findBestSnap(draggedNode, draggedMesh);
    
    // Optional: Visual feedback during drag (e.g., highlight the target)
    if (bestSnapParams) {
      // Could show a ghostly indicator where it will snap
    }
  }

  /**
   * Snaps the dragged node to the closest valid position on drag end.
   */
  private finalizeSnap(draggedNode: TransformNode, draggedMesh: AbstractMesh) {
    draggedMesh.computeWorldMatrix(true);
    const bestSnapParams = this.findBestSnap(draggedNode, draggedMesh);

    if (bestSnapParams) {
      // Apply the snap translation
      draggedNode.position.addInPlace(bestSnapParams.translation);
    }
  }

  /**
   * The core snapping algorithm built from 0.
   * Compares the bounding box of the dragged mesh against all other registered meshes.
   */
  private findBestSnap(draggedNode: TransformNode, draggedMesh: AbstractMesh): { translation: Vector3 } | null {
    const draggedInfo = draggedMesh.getBoundingInfo();
    const draggedMinWorld = draggedInfo.boundingBox.minimumWorld;
    const draggedMaxWorld = draggedInfo.boundingBox.maximumWorld;

    let closestDist = this.snapDistance;
    let bestTranslation = Vector3.Zero();
    let foundSnap = false;

    // Define the key points of the dragged object (e.g., corners and edge midpoints on XZ plane)
    const draggedPoints = this.getSnapPoints(draggedMinWorld, draggedMaxWorld);

    for (const otherNode of this.objects) {
      if (otherNode === draggedNode) continue;

      // Assuming the target node has a child mesh we use for bounding info
      const otherMesh = otherNode.getChildMeshes()[0];
      if (!otherMesh) continue;

      otherMesh.computeWorldMatrix(true);
      const otherInfo = otherMesh.getBoundingInfo();
      const otherMinWorld = otherInfo.boundingBox.minimumWorld;
      const otherMaxWorld = otherInfo.boundingBox.maximumWorld;

      const otherPoints = this.getSnapPoints(otherMinWorld, otherMaxWorld);

      // Compare all dragged points to all other points
      for (const dPoint of draggedPoints) {
        for (const oPoint of otherPoints) {
          const dist = Vector3.Distance(dPoint, oPoint);
          if (dist < closestDist) {
            closestDist = dist;
            // The translation required to move dPoint exactly to oPoint
            bestTranslation = oPoint.subtract(dPoint);
            // Lock Y axis so it doesn't float up or down
            bestTranslation.y = 0;
            foundSnap = true;
          }
        }
      }
    }

    if (foundSnap) {
      return { translation: bestTranslation };
    }
    return null;
  }

  /**
   * Utility to extract corner and edge midpoint snap points from bounding box min/max.
   */
  private getSnapPoints(min: Vector3, max: Vector3): Vector3[] {
    return [
      // Corners
      new Vector3(min.x, 0, min.z),
      new Vector3(max.x, 0, min.z),
      new Vector3(max.x, 0, max.z),
      new Vector3(min.x, 0, max.z),
      // Edge midpoints
      new Vector3((min.x + max.x) / 2, 0, min.z),
      new Vector3((min.x + max.x) / 2, 0, max.z),
      new Vector3(min.x, 0, (min.z + max.z) / 2),
      new Vector3(max.x, 0, (min.z + max.z) / 2),
    ];
  }
}
