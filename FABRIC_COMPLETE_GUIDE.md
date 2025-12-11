# 🎨 Applying Fabrics to Sofas - Complete Workflow

## 🎯 The Goal

Turn your 3D sofa models into realistic furniture by applying fabric textures from your collection of 23 professional textile patterns.

---

## 📦 What You Have

### 3D Models

- Location: `/public/Models [ UK ]/`
- Format: GLB (3D models)
- Content: Various sofa configurations and styles
- Ready for: Fabric application

### Fabric Textures

- Location: `/public/textures/`
- Count: 23 high-quality fabric patterns
- Format: JPEG tile images
- Names: IF000_TILE.jpg through IF276_TILE.jpg
- Purpose: Applied as upholstery to sofas

### Application UI

- Location: `page.tsx` (main app)
- Feature: Material Picker dialog
- Shows: Thumbnail grid of all 23 fabrics
- Triggered by: Palette icon 🎨 in toolbar

---

## 🚀 How to Apply Fabrics

### Method 1: Using the Material Picker (Easiest)

#### Step-by-Step:

```
1. OPEN APP
   └─ Navigate to NAUGHTONE application

2. DESIGN TAB (Right Panel)
   └─ Click "DESIGN" tab if not already active

3. PLACE SOFA
   ├─ Scroll through Product Catalog
   ├─ Find a sofa model
   └─ Click "+ Add" button to place it

4. SELECT SOFA
   ├─ Move mouse over the sofa in the 3D canvas
   ├─ Click on the sofa to select it
   └─ (Optional: You should see it highlighted)

5. OPEN MATERIAL PICKER
   ├─ Look at top toolbar (left side)
   ├─ Find the Palette icon 🎨
   └─ Click it

6. CHOOSE FABRIC
   ├─ Material Picker dialog appears
   ├─ See grid of 23 fabric thumbnails
   ├─ Hover to preview each one
   └─ Click your chosen fabric

7. FABRIC APPLIED
   ├─ Dialog closes automatically
   ├─ Your sofa now shows the fabric texture
   └─ Pattern tiles across the sofa surface

✅ SUCCESS! Your sofa now has realistic fabric.
```

### Method 2: Programming/Component Integration

If you want to use the `FabricSelector` component:

```tsx
import FabricSelector from '@/components/fabric-selector'

export default function MyDesignTool() {
  const [selectedFabric, setSelectedFabric] = useState<string | null>(null)

  return (
    <div>
      <FabricSelector onSelectFabric={setSelectedFabric} selectedFabric={selectedFabric} />
      {/* Use selectedFabric to apply to models */}
    </div>
  )
}
```

### Method 3: Direct BabylonViewer Usage

Pass the fabric texture directly to BabylonViewer:

```tsx
import BabylonViewer from '@/components/babylon-viewer'

;<BabylonViewer
  modelPath="/Models [ UK ]/Model_1.glb"
  fabricTexture="/textures/IF020_TILE.jpg"
  width="100%"
  height="100%"
/>
```

---

## 🎨 Understanding the Fabrics

### What Are These IF### Codes?

- **IF** = Fabric identifier prefix
- **000-276** = Unique fabric index
- **\_TILE** = Repeating pattern
- **.jpg** = Image file format

### Fabric Categories by Appearance

#### 🟦 Subtle/Solid (Minimalist)

Good for: Clean, modern designs

```
IF000 - Neutral tone, minimal pattern
IF011 - Light weave, subtle texture
IF027 - Fine, barely visible weave
IF033 - Soft, understated pattern
```

#### 🟩 Textured/Woven (Classic)

Good for: Traditional, comfortable aesthetic

```
IF019 - Classic woven pattern
IF020 - Medium weave, very visible
IF058 - Textured surface effect
IF084 - Complex weave pattern
IF101 - Subtle texture variations
```

#### 🟪 Bold/Patterned (Designer)

Good for: Feature pieces, contemporary design

```
IF059 - Striking pattern detail
IF111 - Bold geometric pattern
IF112 - Contemporary design
IF116 - Modern aesthetic
IF141 - Artistic pattern
IF142 - Complex fabric design
IF147 - Unique texture
IF149 - Statement pattern
```

#### 🟨 Premium/Upscale (Luxury)

Good for: High-end designs, elegant spaces

```
IF231 - Fine luxury weave
IF241 - Premium appearance
IF250 - Elegant pattern
IF252 - Sophisticated design
IF272 - Refined texture
IF276 - Luxurious finish
```

---

## 🔬 What Happens When You Apply a Fabric

### Behind the Scenes:

```
User clicks fabric
    ↓
Browser loads texture image from /textures/
    ↓
Babylon.js creates Texture object
    ↓
Sets tiling: 2.0 × 2.0 (for detail)
    ↓
Creates/Updates PBR Material
    ↓
Applies texture as "albedoTexture" (color map)
    ↓
Sets material properties:
  ├─ metallic = 0.0 (not shiny)
  ├─ roughness = 0.8 (matte finish)
  └─ environmentIntensity = 1.0 (use lighting)
    ↓
Applies material to all sofa meshes
    ↓
Scene re-renders with realistic lighting
    ↓
✅ Fabric now visible on 3D sofa
```

### PBR Material Properties Explained:

| Property             | Value        | Why                             |
| -------------------- | ------------ | ------------------------------- |
| metallic             | 0.0          | Fabric is NOT metallic/shiny    |
| roughness            | 0.8          | Fabric is matte and diffuse     |
| albedoTexture        | Fabric image | The actual fabric pattern       |
| environmentIntensity | 1.0          | Uses scene lighting for realism |

---

## 💾 Preserving Your Designs

### When You Export:

✅ PDF Export - Includes fabric texture preview
✅ Image Export - Shows fabric on sofa (PNG/JPG)
✅ GLB Export - Includes fabric materials and textures
✅ Email Share - Sends design with fabrics applied

The fabric choice is **permanent** for that design file, making it easy to recreate and share designs exactly as you envision them.

---

## 🛠️ Troubleshooting

### Fabric Isn't Showing?

```
✗ Problem: I applied a fabric but don't see it
✓ Solution:
  1. Make sure you SELECTED the sofa first
  2. Try zooming in/out to see better
  3. Check that scene lighting isn't too dark
  4. Try a different fabric (IF020 or IF059 show best)
```

### Fabric Looks Pixelated?

```
✗ Problem: Fabric pattern looks blocky or stretched
✓ Solution:
  1. This is normal for tiled textures
  2. Try zooming in - should see fabric details
  3. Different fabrics tile differently
  4. Try IF020, IF141, or IF250 for clarity
```

### Only Part of Sofa Has Fabric?

```
✗ Problem: Only one side/section shows texture
✓ Solution:
  1. This is actually normal for complex models
  2. All surfaces ARE textured
  3. Some angles might not show it clearly
  4. Rotate the view to see all sides
```

### Applied Fabric to Wrong Sofa?

```
✗ Problem: I applied fabric to the wrong model
✓ Solution:
  1. Click on the correct sofa to select it
  2. Click Palette icon again
  3. Select the fabric you want for this one
  4. The previous sofa keeps its texture
```

### Can't Find Palette Icon?

```
✗ Problem: Where is the Material Picker button?
✓ Solution:
  1. Look at TOP of screen, LEFT side
  2. Should be near other toolbar icons
  3. It looks like a palette 🎨
  4. Hover over icons to see tooltips
  5. Icon appears AFTER selecting a sofa
```

---

## 💡 Tips & Tricks

### 🎯 **Pro Tip 1: Fabric Mixing**

Mix different fabrics on different sofas to create visual interest:

```
Sofa 1 → IF020 (classic weave)
Sofa 2 → IF141 (bold pattern)
Sofa 3 → IF250 (elegant pattern)
Result: Professional, curated design
```

### 🎯 **Pro Tip 2: Lighting Impact**

Fabric appearance changes with lighting:

```
Bright lighting → Shows pattern detail better
Dim lighting → Fabrics appear darker/uniform
→ Adjust scene lighting for best preview
```

### 🎯 **Pro Tip 3: Test Different Fabrics**

Don't settle on the first choice:

```
1. Apply IF020 (classic)
2. Look at result, take a screenshot
3. Change to IF141 (bold)
4. Compare the two
5. Choose the one that fits your design
```

### 🎯 **Pro Tip 4: Export Often**

Save your designs with fabrics:

```
Each fabric choice makes your design unique
Export as PDF/Image before changing
Easy to recreate or present to clients
```

---

## 📊 Fabric Quick Reference

**All 23 Available Fabrics:**

| Code  | Type          | Best For        |
| ----- | ------------- | --------------- |
| IF000 | Solid         | Minimalist      |
| IF011 | Weave         | Classic         |
| IF019 | Woven         | Traditional     |
| IF020 | Weave         | Modern          |
| IF027 | Fine          | Subtle          |
| IF033 | Soft          | Quiet           |
| IF058 | Textured      | Detailed        |
| IF059 | Pattern       | Bold            |
| IF084 | Complex       | Artisan         |
| IF101 | Textured      | Sophisticated   |
| IF111 | Geometric     | Contemporary    |
| IF112 | Pattern       | Designer        |
| IF116 | Modern        | Trendy          |
| IF141 | Artistic      | Statement       |
| IF142 | Complex       | Fashion-forward |
| IF147 | Unique        | Exclusive       |
| IF149 | Statement     | Distinctive     |
| IF231 | Luxury        | Premium         |
| IF241 | Upscale       | Elegant         |
| IF250 | Fine          | Refined         |
| IF252 | Sophisticated | Classy          |
| IF272 | Refined       | Upmarket        |
| IF276 | Luxurious     | Luxury          |

**Recommended Starting Points:**
🌟 IF020 - Clean, professional
🌟 IF059 - Shows texture well
🌟 IF141 - Bold and interesting
🌟 IF250 - Elegant and sophisticated

---

## 🎓 Technical Notes

### Files Involved:

- **`babylon-viewer.tsx`** - Applies fabric textures to 3D models
- **`page.tsx`** - Contains Material Picker UI and application logic
- **`fabric-selector.tsx`** - Reusable fabric selection component (NEW)
- **`/public/textures/`** - Directory with all 23 fabric JPEGs

### How Textures are Applied:

1. User selects fabric from Material Picker
2. `applyMaterial()` function loads texture
3. PBR material created with fabric as albedoTexture
4. Material applied to all sofa meshes
5. Scene re-renders with fabric visible

### Why This Works:

- PBR (Physically Based Rendering) = Realistic lighting
- Fabric roughness (0.8) = Matte appearance
- Metallic (0.0) = Non-reflective
- Tiling (2.0×2.0) = Pattern detail

---

## 🚀 Next Steps

### You Can Now:

✅ Place sofa models in scenes
✅ Apply any of 23 professional fabrics
✅ Switch fabrics instantly
✅ Create realistic interior design visualizations
✅ Export designs with chosen fabrics
✅ Share designs with clients or team

### Future Possibilities:

- [ ] Save favorite fabric combinations
- [ ] Add custom color tinting
- [ ] Create fabric material presets
- [ ] Upload custom fabric images
- [ ] Add fabric detail maps for extra realism

---

## 📞 Quick Reference Card

```
TO APPLY FABRIC:
1. Place sofa (DESIGN tab → + Add)
2. Click sofa to select
3. Click Palette icon 🎨
4. Click desired fabric
5. ✅ Done!

TO CHANGE FABRIC:
1. Select sofa
2. Click Palette icon
3. Choose different fabric
4. ✅ Updated!

TO TRY DIFFERENT SOFA:
1. Click new sofa to select it
2. Click Palette icon
3. Choose fabric for this sofa
4. ✅ Each sofa keeps its fabric!
```

---

**Ready to create beautiful fabric-textured sofa designs? Start now! 🎨**

_Last updated: December 4, 2025_
