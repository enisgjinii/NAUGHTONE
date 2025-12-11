# Applying Fabric Textures to Sofas - Implementation Guide

## Overview

You can now apply fabric textures from the `/public/textures/` directory to your sofa models. The system includes 23 fabric tile images that can be applied to upholstered furniture.

## How It Works

### 1. **Main 3D Canvas - Live Fabric Application**

- **Step 1:** Place a sofa model in the 3D scene using the DESIGN tab
- **Step 2:** Click the sofa model to select it
- **Step 3:** Click the **"Palette"** icon in the top toolbar (or use Material Picker)
- **Step 4:** Select a fabric texture from the Material Picker dialog
- **Step 5:** The fabric texture is immediately applied to all meshes of the selected sofa

### 2. **Available Fabrics**

All fabric textures are tiled for realistic detail:

- IF000 through IF276 (23 total fabric variations)
- Each texture is automatically applied with 2x2 tiling for better fabric pattern visibility

### 3. **Material Properties**

When a fabric texture is applied to a sofa, it gets these properties:

- **Metallic:** 0.0 (non-metallic, matte finish)
- **Roughness:** 0.8 (fabric is typically matte/rough)
- **Tiling:** 2.0x in both U and V directions
- **Lighting:** PBR-based with environment reflections

## Technical Implementation

### Components Modified

#### 1. `babylon-viewer.tsx`

- **New Prop:** `fabricTexture: string | null`
- **New Import:** `Texture` from `@babylonjs/core`
- **New Effect:** Monitors `fabricTexture` changes and applies textures to all visible meshes
- **Fabric Properties:** Automatically sets metallic=0, roughness=0.8 for fabric appearance

**Key Functions:**

```tsx
// Apply fabric texture when it changes
useEffect(() => {
  if (!fabricTexture) return
  // Creates PBR material with fabric properties
  // Applies to all sofa meshes
}, [fabricTexture])
```

#### 2. `fabric-selector.tsx` (NEW)

- Reusable component for fabric selection
- Shows thumbnail previews of all 23 fabric textures
- Grid-based layout with hover effects
- Can be integrated into future UIs

#### 3. `page.tsx`

- **Existing:** `applyMaterial()` function handles material application
- **Existing:** Material Picker dialog with fabric grid
- **Integration:** Click sofa → Palette icon → Select fabric

## Usage Examples

### Example 1: Apply Fabric to a Single Sofa

```
1. Click "DESIGN" tab
2. Select a sofa model from the catalog
3. Place it in the scene
4. Click on the sofa to select it
5. Click Palette icon (top toolbar)
6. Choose IF020 (or any other fabric)
7. ✅ Fabric is now applied!
```

### Example 2: Apply Different Fabrics to Multiple Sofas

```
1. Place first sofa, apply IF011 fabric
2. Place second sofa, apply IF059 fabric
3. Place third sofa, apply IF141 fabric
4. All sofas now show different fabric textures
```

### Example 3: Programmatic Fabric Application

```tsx
// In components that use BabylonViewer:
const [selectedFabric, setSelectedFabric] = useState<string | null>(null)

<BabylonViewer
  modelPath="/Models [ UK ]/Model_1.glb"
  fabricTexture={selectedFabric}
/>
```

## Available Fabrics (23 Total)

- IF000, IF011, IF019, IF020, IF027, IF033
- IF058, IF059, IF084, IF101, IF111, IF112
- IF116, IF141, IF142, IF147, IF149, IF231
- IF241, IF250, IF252, IF272, IF276

Each fabric is a JPEG tile pattern optimized for realistic textile appearance.

## Key Features

✅ **Real-time Application** - Fabric applies instantly without reload
✅ **PBR-Ready** - All materials use physically-based rendering
✅ **Tiling Support** - Automatic texture tiling for detail
✅ **Multi-mesh Support** - Applied to all meshes in sofa model
✅ **Clean Removal** - Clear button removes applied fabric
✅ **Preview Thumbnails** - Visual preview of each fabric before applying

## How Fabric Textures Are Applied

### Step-by-Step Process:

1. User selects fabric from Material Picker
2. `applyMaterial(texturePath)` is called with texture filename
3. For each mesh in selected sofa:
   - Get or create PBR material
   - Load fabric texture from `/textures/{texturePath}`
   - Set `uScale = 2, vScale = 2` for tiling
   - Apply as `albedoTexture` (color channel)
   - Set `roughness = 0.8, metallic = 0.0`
4. Scene re-renders with fabric applied

### Material Stack:

```
Fabric Image
   ↓
Babylon.js Texture object
   ↓
PBR Material (albedoTexture)
   ↓
Mesh rendering with PBR lighting
   ↓
3D sofa with realistic fabric appearance
```

## Future Enhancements

Potential improvements for fabric system:

- [ ] Save fabric selections with designs
- [ ] Create fabric pattern library UI
- [ ] Add fabric normal maps for extra detail
- [ ] Support custom user-uploaded fabrics
- [ ] Fabric material presets (leather, velvet, linen, etc.)
- [ ] Color variations on fabrics
- [ ] Fabric-specific roughness/metallic overrides

## Troubleshooting

| Issue                     | Solution                                 |
| ------------------------- | ---------------------------------------- |
| Fabric not showing        | Ensure sofa is selected before applying  |
| Fabric looks blurry       | Increase texture tiling (uScale/vScale)  |
| Fabric too bright         | Adjust scene lighting settings           |
| Multiple fabrics conflict | Each sofa has separate material per mesh |

## API Reference

### BabylonViewer Props

```tsx
interface BabylonViewerProps {
  modelPath: string
  fabricTexture?: string | null // Path to fabric texture image
  // ... other props
}
```

### applyMaterial Function

```tsx
const applyMaterial = async (texturePath: string) => {
  // texturePath: e.g. "IF020_TILE.jpg"
  // Applies to currently selected model instance
}
```

---

**Status:** ✅ Fully implemented and ready to use
**Last Updated:** December 4, 2025
