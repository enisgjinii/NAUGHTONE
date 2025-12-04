# 🏗️ Fabric Texture System Architecture

## System Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERACTION                          │
│  1. Place sofa → 2. Select → 3. Click Palette → 4. Pick fabric  │
└─────────────────────────────────────┬───────────────────────────┘
                                      ↓
┌─────────────────────────────────────────────────────────────────┐
│                      REACT COMPONENTS                            │
│                                                                   │
│  page.tsx (Main App)                                             │
│  ├─ Manages scene state                                          │
│  ├─ Handles sofa placement                                       │
│  ├─ Material Picker UI                                           │
│  └─ applyMaterial() function                                     │
│                                                                   │
│  fabric-selector.tsx (NEW)                                       │
│  ├─ Displays fabric grid                                         │
│  ├─ Shows thumbnails                                             │
│  └─ Returns selected fabric path                                 │
│                                                                   │
│  product-catalog.tsx                                             │
│  ├─ Shows available sofas                                        │
│  └─ Uses BabylonViewer for thumbnails                            │
└─────────────────────────────────────┬───────────────────────────┘
                                      ↓
┌─────────────────────────────────────────────────────────────────┐
│                    BABYLON.JS 3D ENGINE                          │
│                                                                   │
│  babylon-viewer.tsx (Enhanced)                                   │
│  ├─ Receives fabricTexture prop                                  │
│  ├─ Creates Scene with lighting                                  │
│  ├─ Loads sofa GLB model                                         │
│  │                                                                │
│  ├─ Material Processing:                                         │
│  │  ├─ Convert Standard → PBR Material                           │
│  │  ├─ Set base properties                                       │
│  │  └─ Apply fabric texture if provided                          │
│  │                                                                │
│  └─ useEffect Hooks:                                             │
│     ├─ Load model on mount                                       │
│     ├─ Apply fabric on texture change                            │
│     ├─ Handle mesh cloning                                       │
│     └─ Update camera framing                                     │
└─────────────────────────────────────┬───────────────────────────┘
                                      ↓
┌─────────────────────────────────────────────────────────────────┐
│                      MATERIAL SYSTEM                             │
│                                                                   │
│  PBR Material Properties:                                        │
│  ├─ albedoTexture ← Fabric image                                 │
│  ├─ metallic = 0.0 (non-reflective)                              │
│  ├─ roughness = 0.8 (matte)                                      │
│  ├─ environmentIntensity = 1.0 (lighting)                        │
│  └─ Applied to ALL sofa meshes                                   │
│                                                                   │
│  Texture Processing:                                             │
│  ├─ Load from /public/textures/IF*_TILE.jpg                      │
│  ├─ Apply uScale = 2.0, vScale = 2.0 (tiling)                    │
│  └─ Bind to mesh material                                        │
└─────────────────────────────────────┬───────────────────────────┘
                                      ↓
┌─────────────────────────────────────────────────────────────────┐
│                    CANVAS RENDERING                              │
│                                                                   │
│  ✅ 3D Sofa with fabric texture appears                          │
│  ✅ Realistic lighting with shadows                              │
│  ✅ Matte fabric appearance                                      │
│  ✅ Pattern tiling visible                                       │
│                                                                   │
│  User sees beautiful fabric-textured sofa! 🎨                    │
└─────────────────────────────────────────────────────────────────┘
```

---

## File Dependency Graph

```
app/page.tsx (Main)
├─ imports: BabylonViewer
├─ imports: ProductCatalog
├─ imports: fabric-selector (optional future)
├─ state: selectedFabric
├─ function: applyMaterial()
└─ renders: Material Picker UI
    └─ displays: 23 fabric thumbnails
        └─ on click: calls applyMaterial(texture)
            └─ updates: sofa mesh materials

components/babylon-viewer.tsx (3D Engine)
├─ imports: @babylonjs/core (Babylon.js)
├─ props: fabricTexture (NEW!)
├─ creates: Scene, Camera, Lights
├─ loads: GLB model (sofa)
├─ applies: PBR materials
├─ effect: watchFabricTexture (NEW!)
│   └─ when fabricTexture changes
│       └─ loads texture image
│           └─ applies to all meshes
└─ renders: 3D canvas

components/fabric-selector.tsx (NEW!)
├─ props: onSelectFabric, selectedFabric
├─ state: fabrics[], loading
├─ renders: Grid of fabric options
├─ on click: calls onSelectFabric()
└─ displays: Thumbnail + name for each fabric

public/textures/ (Fabric Images)
├─ IF000_TILE.jpg
├─ IF011_TILE.jpg
├─ ... 21 more fabrics
└─ IF276_TILE.jpg
    └─ Each loaded on demand
        └─ Applied as Babylon.js Texture
            └─ Used as PBR albedoTexture
```

---

## Data Flow: User Applies Fabric

```
START: User clicks fabric thumbnail
       │
       ├─ Material Picker gets texture name
       │  (e.g., "IF020_TILE.jpg")
       │
       ├─ Calls: applyMaterial("IF020_TILE.jpg")
       │
       ├─ Gets selected sofa from state
       │
       ├─ For EACH mesh in sofa:
       │  │
       │  ├─ Load texture from /textures/IF020_TILE.jpg
       │  │
       │  ├─ Create PBRMaterial (if not exists)
       │  │
       │  ├─ Set properties:
       │  │  ├─ albedoTexture = loaded image
       │  │  ├─ metallic = 0.0
       │  │  ├─ roughness = 0.8
       │  │  └─ environmentIntensity = 1.0
       │  │
       │  ├─ Set texture tiling:
       │  │  ├─ uScale = 2.0
       │  │  └─ vScale = 2.0
       │  │
       │  └─ Apply material to mesh
       │
       ├─ Close Material Picker dialog
       │
       ├─ Scene re-renders
       │
       └─ END: Sofa now shows fabric! ✅
```

---

## Component Interaction Diagram

```
                    ┌──────────────┐
                    │  app/page.tsx │
                    │  (Main App)   │
                    └──────┬───────┘
                           │
                ┌──────────┼──────────┐
                │          │          │
                ↓          ↓          ↓
        ┌───────────────┐  │   ┌──────────────┐
        │ ProductCatalog│  │   │Material Picker
        └───────┬───────┘  │   │  Dialog (UI) │
                │          │   └──────┬───────┘
                ↓          │          │
        ┌─────────────┐    │   ┌──────────────────┐
        │babylonViewer│    │   │Fabric Grid (23)  │
        │(Thumbnails) │    │   └──────┬───────────┘
        └─────────────┘    │          │
                           │    User clicks fabric
                           │          │
                           │   ┌──────v──────┐
                           │   │applyMaterial│
                           │   │ (texture)   │
                           │   └──────┬──────┘
                           │          │
                           └──────┬───┘
                                  │
                    ┌─────────────v────────────┐
                    │  babylon-viewer.tsx      │
                    │  (Main 3D Scene)         │
                    │                          │
                    ├─ Receives selected sofa  │
                    ├─ Updates material        │
                    ├─ Applies texture        │
                    ├─ Re-renders             │
                    └─ Shows result ✅ Fabric!
```

---

## Fabric Texture Application Sequence

```
┌─────────────────────────────────────────────────────────────┐
│                    SEQUENCE DIAGRAM                         │
└─────────────────────────────────────────────────────────────┘

User                Material Picker    applyMaterial    Babylon.js
  │                      │                  │                │
  ├─ Click sofa ─────────>                  │                │
  │                      │                  │                │
  ├─ Click Palette ────>│ Show grid         │                │
  │                      │  (23 fabrics)    │                │
  │                      │                  │                │
  ├─ Click IF020 ───────>│                  │                │
  │                      ├─ Get texture ──>│                │
  │                      │                  ├─ Load image ──>│
  │                      │                  │<─ Texture obj──┤
  │                      │                  ├─ Create PBR ──>│
  │                      │                  ├─ Set props ───>│
  │                      │                  ├─ Apply mat ───>│
  │                      │                  ├─ Render ──────>│
  │                      │<─ Complete ──────┤                │
  │                      │ Close dialog     │<─ Canvas ──────┤
  │<─ See fabric ────────┤                  │   updated      │
  │   on sofa!          │                  │                │

✅ Fabric successfully applied!
```

---

## Fabric Texture Loading Pipeline

```
Texture File (JPEG)
       │
       ├─ Located at: /public/textures/IF020_TILE.jpg
       │
       ├─ Loaded by: new Texture(path, scene)
       │
       ├─ Size reduced if needed
       │
       ├─ Converted to WebGL format
       │
       ├─ Stored in GPU memory
       │
       ├─ Applied to mesh: pbrMat.albedoTexture = texture
       │
       ├─ Tiled using UV coordinates:
       │  ├─ uScale = 2.0 (repeat 2x horizontally)
       │  └─ vScale = 2.0 (repeat 2x vertically)
       │
       ├─ Combined with PBR material properties
       │  ├─ metallic = 0.0
       │  ├─ roughness = 0.8
       │  └─ normal/ambient/spec options available
       │
       ├─ Rendered with scene lighting
       │  ├─ Directional light
       │  ├─ Hemispheric light
       │  ├─ Environment texture
       │  └─ Shadows
       │
       └─ Displayed on canvas ✅
          Realistic fabric texture visible!
```

---

## State Management: Fabric Selection

```
BEFORE:
┌─────────────────────────┐
│     page.tsx State      │
├─────────────────────────┤
│ selectedModelId: 1      │
│ selectedInstanceId: ... │
│ placedModels: [...]     │
│ showMaterialPicker: false
│ (no fabricState)        │
└─────────────────────────┘

AFTER (with fabric):
┌─────────────────────────┐
│     page.tsx State      │
├─────────────────────────┤
│ selectedModelId: 1      │
│ selectedInstanceId: ... │
│ placedModels: [...]     │
│ showMaterialPicker: true│
│ selectedFabric: null    │ ← NEW!
└─────────────────────────┘
                ↓
         (User picks fabric)
                ↓
┌─────────────────────────┐
│ selectedFabric:         │
│ "/textures/IF020_.jpg"  │ ← UPDATED!
└─────────────────────────┘
                ↓
         (Applied to meshes)
                ↓
           Canvas re-renders
                ↓
         ✅ Fabric shows!
```

---

## Props Flow: fabricTexture

```
User selects fabric
       │
       └─> applyMaterial("IF020_TILE.jpg")
           │
           └─> Updates component state
               │
               ├─> For existing BabylonViewer instances:
               │   │
               │   └─> Pass as prop:
               │       <BabylonViewer
               │         fabricTexture="/textures/IF020_TILE.jpg"
               │       />
               │
               └─> BabylonViewer receives prop change
                   │
                   ├─> useEffect watches fabricTexture
                   │
                   └─> Applies texture to scene meshes
                       │
                       └─> ✅ Fabric appears!
```

---

## Rendering Pipeline

```
3D Model (GLB)
    ↓ SceneLoader.AppendAsync()
Babylon.js Scene with meshes
    ↓ For each mesh:
Standard Material (from model)
    ↓ Converted to:
PBR Material
    ├─ albedoColor (default)
    ├─ albedoTexture (if available)
    ├─ metallic = 0.0
    └─ roughness = 0.5
         ↓ IF fabricTexture provided:
    Fabric Texture loaded
         ↓
    albedoTexture = Fabric image
    roughness = 0.8 (changed)
         ↓
    Material + Lighting
    ├─ Directional light (key light)
    ├─ Hemispheric light (fill)
    ├─ Environment reflections
    ├─ Shadow maps
    └─ Tone mapping
         ↓
    PBR Renderer
    ├─ Calculates pixel color
    ├─ Applies all textures
    ├─ Simulates light interaction
    └─ Renders to canvas
         ↓
    WebGL Canvas Output
         ↓
    🎨 Visible sofa with fabric!
```

---

## Integration Points

```
┌────────────────────────────────────────────────────┐
│              FUTURE INTEGRATION IDEAS              │
└────────────────────────────────────────────────────┘

1. Fabric presets in catalog:
   ProductCatalog → Pre-select fabric for sofa type

2. Save to design:
   Design object → { model, fabricTexture, position }

3. Share via URL:
   design.serialize() → includes fabric choice

4. Email/PDF export:
   exportPDF() → captures fabric in screenshot

5. 3D download (GLB):
   exportGLB() → preserves fabric material

6. Search by fabric:
   Search("IF020") → shows all sofas with that fabric

7. Fabric library manager:
   Admin panel to manage fabric inventory

8. Custom fabrics:
   Upload → Store → Use like built-in fabrics

9. Color tinting:
   Apply color overlay to fabric

10. Multiple materials:
    Different fabric on different sofa parts
```

---

## Performance Considerations

```
OPTIMIZATION STRATEGIES:

✅ Lazy Loading:
   Textures loaded only when used
   Not preloaded for all 23 fabrics

✅ GPU Caching:
   Babylon.js caches textures in GPU memory
   Switching between fabrics is fast

✅ Material Reuse:
   Same fabric material applied to multiple meshes
   No duplicate GPU memory

✅ LOD (Level of Detail):
   Could implement for thumbnails vs. main view

✅ Texture Compression:
   JPEG compression reduces file size
   Still maintains quality for tiling

✅ Canvas Size:
   Responsive canvas adapts to screen
   Doesn't allocate more than needed

CURRENT STATUS: ✅ Optimized for web use
```

---

## Architecture Summary

```
LAYERS:
┌──────────────────────────────────────┐
│  UI Layer                            │
│  Material Picker → Fabric Grid       │
└────────────────┬─────────────────────┘
                 │
┌────────────────v─────────────────────┐
│  Application Layer                   │
│  page.tsx → applyMaterial()          │
└────────────────┬─────────────────────┘
                 │
┌────────────────v─────────────────────┐
│  Component Layer                     │
│  BabylonViewer → Receives prop       │
└────────────────┬─────────────────────┘
                 │
┌────────────────v─────────────────────┐
│  3D Engine Layer                     │
│  Babylon.js → PBR Rendering          │
└────────────────┬─────────────────────┘
                 │
┌────────────────v─────────────────────┐
│  Rendering Layer                     │
│  GPU → WebGL → Canvas                │
└──────────────────────────────────────┘

Result: ✅ Beautiful fabric-textured sofa!
```

---

**Architecture Diagram Created: December 4, 2025**
**Status: ✅ Complete System**
