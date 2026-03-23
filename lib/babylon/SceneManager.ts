import {
  Engine,
  Scene,
  ArcRotateCamera,
  Vector3,
  HemisphericLight,
  DirectionalLight,
  Color4,
  ShadowGenerator,
  DefaultRenderingPipeline,
  CubeTexture,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF";

export class SceneManager {
  public engine: Engine;
  public scene: Scene;
  public camera: ArcRotateCamera;
  public shadowGenerator: ShadowGenerator;

  constructor(canvas: HTMLCanvasElement) {
    // 1. Initialize Engine
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true,
    });

    // 2. Initialize Scene
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0.9, 0.9, 0.9, 1);

    // 3. Setup Camera
    this.camera = new ArcRotateCamera(
      "MainCamera",
      Math.PI / 2,
      Math.PI / 3,
      10,
      Vector3.Zero(),
      this.scene
    );
    this.camera.attachControl(canvas, true);
    this.camera.lowerRadiusLimit = 2;
    this.camera.upperRadiusLimit = 50;
    this.camera.wheelPrecision = 50;

    // 4. Setup Lighting
    const hemiLight = new HemisphericLight(
      "hemiLight",
      new Vector3(0, 1, 0),
      this.scene
    );
    hemiLight.intensity = 0.5;

    const dirLight = new DirectionalLight(
      "dirLight",
      new Vector3(-1, -2, -1),
      this.scene
    );
    dirLight.position = new Vector3(20, 40, 20);
    dirLight.intensity = 0.8;

    // 5. Setup Shadows
    this.shadowGenerator = new ShadowGenerator(1024, dirLight);
    this.shadowGenerator.useBlurExponentialShadowMap = true;
    this.shadowGenerator.blurKernel = 32;

    // 6. Setup Environment (PBR)
    const envTexture = CubeTexture.CreateFromPrefilteredData(
      "https://playground.babylonjs.com/textures/environment.dds",
      this.scene
    );
    this.scene.environmentTexture = envTexture;
    this.scene.environmentIntensity = 1.0;

    // 7. Post Processing
    const pipeline = new DefaultRenderingPipeline(
      "defaultPipeline",
      true,
      this.scene,
      [this.camera]
    );
    pipeline.samples = 4;
    pipeline.fxaaEnabled = true;

    // 8. Start Render Loop
    this.engine.runRenderLoop(() => {
      this.scene.render();
    });

    // Handle Resize
    window.addEventListener("resize", this.onResize);
  }

  private onResize = () => {
    this.engine.resize();
  };

  public dispose() {
    window.removeEventListener("resize", this.onResize);
    this.scene.dispose();
    this.engine.dispose();
  }
}
