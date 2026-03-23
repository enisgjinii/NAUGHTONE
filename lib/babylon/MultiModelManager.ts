/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  Scene,
  AbstractMesh,
  Vector3,
  TransformNode,
  MeshBuilder,
  Color3,
  SceneLoader,
} from "@babylonjs/core";
import "@babylonjs/loaders";

export interface PlacedModel {
  id: string;
  modelId: number;
  rootNode: TransformNode;
  meshes: AbstractMesh[];
  boundingBoxMesh: AbstractMesh;
  boundingBox: {
    min: Vector3;
    max: Vector3;
  };
}

export interface PreviewModel {
  modelId: number;
  rootNode: TransformNode;
  boundingBoxMesh: AbstractMesh;
}

export class MultiModelManager {
  private scene: Scene;
  private modelTemplates: Map<number, AbstractMesh[]> = new Map();
  public placedModels: PlacedModel[] = [];
  public currentPreview: PreviewModel | null = null;
  public modelCounts: Record<number, number> = {};
  private modelsBase: string;

  constructor(scene: Scene, modelsBase: string = "models-compressed") {
    this.scene = scene;
    this.modelsBase = modelsBase;
  }

  /**
   * Load model template from GLB file and cache it.
   */
  async loadModelTemplate(modelId: number): Promise<AbstractMesh[]> {
    if (this.modelTemplates.has(modelId)) {
      return this.modelTemplates.get(modelId)!;
    }

    const modelPath = `/${this.modelsBase}/Model_${modelId}.glb`;
    const fullPath = `${window.location.origin}${modelPath}`;

    const response = await fetch(fullPath, { method: "HEAD" });
    if (!response.ok) {
      throw new Error(`Model file not found: ${modelPath}`);
    }

    SceneLoader.ShowLoadingScreen = false;
    const result = await SceneLoader.ImportMeshAsync("", fullPath, "", this.scene);
    const meshes = result.meshes.filter((m) => m.name !== "__root__");

    meshes.forEach((mesh) => {
      mesh.isVisible = false;
      mesh.isPickable = false;
      (mesh as any).metadata = {
        ...((mesh as any).metadata || {}),
        isTemplate: true,
        templateModelId: modelId,
      };
    });

    this.modelTemplates.set(modelId, meshes);
    return meshes;
  }

  private calculateBoundingBox(meshes: AbstractMesh[]): {
    min: Vector3;
    max: Vector3;
    center: Vector3;
  } {
    if (meshes.length === 0) {
      throw new Error("Cannot calculate bounding box: no meshes provided");
    }

    let min = meshes[0].getBoundingInfo().boundingBox.minimumWorld.clone();
    let max = meshes[0].getBoundingInfo().boundingBox.maximumWorld.clone();

    for (let i = 1; i < meshes.length; i++) {
      const bb = meshes[i].getBoundingInfo().boundingBox;
      min = Vector3.Minimize(min, bb.minimumWorld);
      max = Vector3.Maximize(max, bb.maximumWorld);
    }

    const center = Vector3.Center(min, max);
    return { min, max, center };
  }

  private createBoundingBoxMesh(
    min: Vector3,
    max: Vector3,
    center: Vector3,
    meshName: string,
    color: Color3,
    parent?: TransformNode
  ): AbstractMesh {
    const lines: Vector3[][] = [
      // Bottom face
      [new Vector3(min.x, min.y, min.z), new Vector3(max.x, min.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, min.y, max.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(min.x, min.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, min.y, min.z)],
      // Top face
      [new Vector3(min.x, max.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, max.y, min.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(max.x, max.y, max.z), new Vector3(min.x, max.y, max.z)],
      [new Vector3(min.x, max.y, max.z), new Vector3(min.x, max.y, min.z)],
      // Vertical edges
      [new Vector3(min.x, min.y, min.z), new Vector3(min.x, max.y, min.z)],
      [new Vector3(max.x, min.y, min.z), new Vector3(max.x, max.y, min.z)],
      [new Vector3(max.x, min.y, max.z), new Vector3(max.x, max.y, max.z)],
      [new Vector3(min.x, min.y, max.z), new Vector3(min.x, max.y, max.z)],
    ];

    const offsetLines = lines.map((line) => line.map((v) => v.subtract(center)));

    const bboxMesh = MeshBuilder.CreateLineSystem(
      meshName,
      { lines: offsetLines },
      this.scene
    );
    (bboxMesh as any).color = color;
    bboxMesh.isPickable = false;

    if (parent) {
      bboxMesh.parent = parent;
    }

    return bboxMesh;
  }

  async previewModel(modelId: number): Promise<PreviewModel> {
    this.clearPreview();

    const templateMeshes = await this.loadModelTemplate(modelId);
    const { min, max, center } = this.calculateBoundingBox(templateMeshes);

    const previewRoot = new TransformNode(`preview_${modelId}`, this.scene);

    const totalModels = this.placedModels.length + 1;
    const radius = Math.max(5, totalModels * 0.8);
    const angleStep = (2 * Math.PI) / Math.max(totalModels, 8);
    const currentIndex = this.placedModels.length;
    const angle = currentIndex * angleStep - Math.PI / 2;

    previewRoot.position.x = Math.cos(angle) * radius;
    previewRoot.position.z = Math.sin(angle) * radius;
    previewRoot.rotation.y = angle + Math.PI / 2;
    previewRoot.position.y = center.y;

    const bboxMesh = this.createBoundingBoxMesh(
      min,
      max,
      center,
      `previewBBox_${modelId}`,
      new Color3(0.2, 0.6, 1), // Blue
      previewRoot
    );

    this.currentPreview = {
      modelId,
      rootNode: previewRoot,
      boundingBoxMesh: bboxMesh,
    };

    return this.currentPreview;
  }

  clearPreview() {
    if (this.currentPreview) {
      this.currentPreview.rootNode.dispose();
      this.currentPreview.boundingBoxMesh.dispose();
      this.currentPreview = null;
    }
  }

  async addModelToScene(modelId: number): Promise<PlacedModel> {
    const templateMeshes = await this.loadModelTemplate(modelId);
    const { center } = this.calculateBoundingBox(templateMeshes);

    const instanceCount = (this.modelCounts[modelId] || 0) + 1;
    const instanceId = `placedModel_${modelId}_${instanceCount}`;
    const instanceRoot = new TransformNode(instanceId, this.scene);

    const totalModels = this.placedModels.length + 1;
    const radius = Math.max(5, totalModels * 0.8);
    const angleStep = (2 * Math.PI) / Math.max(totalModels, 8);
    const currentIndex = this.placedModels.length;
    const angle = currentIndex * angleStep - Math.PI / 2;

    instanceRoot.position.x = Math.cos(angle) * radius;
    instanceRoot.position.z = Math.sin(angle) * radius;
    instanceRoot.rotation.y = angle + Math.PI / 2;

    const clonedMeshes: AbstractMesh[] = [];
    templateMeshes.forEach((templateMesh, index) => {
      const clone = templateMesh.clone(
        `${instanceId}_mesh_${index}`,
        instanceRoot
      );
      if (clone) {
        const offset = templateMesh.getAbsolutePosition().subtract(center);
        clone.position = offset;
        clone.isVisible = true;
        clone.isPickable = true;
        (clone as any).metadata = {
          instanceId,
          modelId,
          isPlaced: true,
        };
        clonedMeshes.push(clone);
      }
    });

    clonedMeshes.forEach((m) => m.computeWorldMatrix(true));
    const {
      min: newMin,
      max: newMax,
      center: newCenter,
    } = this.calculateBoundingBox(clonedMeshes);

    const bboxMesh = this.createBoundingBoxMesh(
      newMin,
      newMax,
      newCenter,
      `${instanceId}_bbox`,
      new Color3(0.2, 0.8, 0.2) // Green
    );

    const placedModel: PlacedModel = {
      id: instanceId,
      modelId,
      rootNode: instanceRoot,
      meshes: clonedMeshes,
      boundingBoxMesh: bboxMesh,
      boundingBox: { min: newMin, max: newMax },
    };

    this.placedModels.push(placedModel);
    this.modelCounts[modelId] = instanceCount;

    this.clearPreview();

    return placedModel;
  }

  removeLastModelInstance(modelId: number) {
    const instances = this.placedModels.filter((m) => m.modelId === modelId);
    if (instances.length === 0) return;

    const lastInstance = instances[instances.length - 1];
    lastInstance.rootNode.dispose();
    lastInstance.boundingBoxMesh.dispose();

    this.placedModels = this.placedModels.filter(
      (m) => m.id !== lastInstance.id
    );
    this.modelCounts[modelId] = Math.max(0, (this.modelCounts[modelId] || 0) - 1);
  }

  public calculateSceneBounds() {
    const visibleMeshes = this.scene.meshes.filter(
      (m) => m.isVisible && (m as any).metadata?.isPlaced && m.getClassName() !== "LinesMesh"
    );

    if (visibleMeshes.length === 0) return null;

    let min = visibleMeshes[0].getBoundingInfo().boundingBox.minimumWorld.clone();
    let max = visibleMeshes[0].getBoundingInfo().boundingBox.maximumWorld.clone();

    for (let i = 1; i < visibleMeshes.length; i++) {
        const bb = visibleMeshes[i].getBoundingInfo().boundingBox;
        min = Vector3.Minimize(min, bb.minimumWorld);
        max = Vector3.Maximize(max, bb.maximumWorld);
    }
    return { min, max };
  }
}
