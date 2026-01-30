# Feature Requests & Future Improvements

This document tracks feature requests and potential improvements for the 3D Furniture Configurator.

## 🔲 Requested Features

### 1. Group Selection & Movement (High Priority)
**Status:** Not Started  
**Requested:** January 2026

**Description:**
Users want the ability to select multiple models and move them together as a group. This would allow:
- Selecting multiple furniture pieces
- Moving the entire group while maintaining relative positions
- Rotating the group around a central point
- Copying/duplicating the entire group

**Technical Considerations:**
- Implement multi-selection with Shift+Click or drag selection box
- Create temporary group parent TransformNode
- Handle rotation pivot calculation
- Update collision detection to work with groups

**Implementation Notes:**
```tsx
// Potential approach:
// 1. Add selectedModels: string[] state for multi-selection
// 2. Create groupRoot TransformNode when moving multiple items
// 3. Parent all selected models to groupRoot during drag
// 4. On drop, unparent and update individual positions
```

---

## ✅ Recently Completed

### Summary Tab Product Information (January 2026)
- Fixed: Summary now shows actual product names, codes, and dimensions from catalog
- Previously showed generic "Model X" and placeholder "RYMS / NORHE200"

### QR Code Sharing (January 2026)  
- Fixed: Design data is now encoded directly in the URL
- Works across devices without needing shared localStorage

### Power Module Stacking (January 2026)
- Improved: Stacking detection is more forgiving (150mm tolerance)
- Power modules and accessories can now be placed on top of seats

### Angled Module Snapping (January 2026)
- Improved: Added OBB corner-to-corner snapping for rotated models
- Angled modules like QUL-SEAT-90DEG now snap together better

### Email Sharing Error Handling (January 2026)
- Fixed: Better error messages when email service is unavailable
- No longer shows cryptic JSON parse errors

### Load Configuration Button (January 2026)
- Fixed: Button now has correct icon and allows loading saved designs

---

## 💡 Future Ideas

### Model Grouping Presets
Allow saving common furniture arrangements as presets that can be quickly placed.

### Undo/Redo History
Full undo/redo support for all model operations.

### Measurement Tools
Click-to-measure distance between any two points.

### Room Boundaries
Add walls or room outlines to constrain furniture placement.

### Lighting Customization
Allow users to adjust lighting for better visualization.

---

## 🐛 Known Limitations

1. **Snap accuracy with complex rotations:** 45-degree rotations may not snap as precisely as 90-degree increments
2. **Large design URLs:** Designs with many models may create very long URLs
3. **Email service:** Requires SMTP configuration to be set up by administrator
