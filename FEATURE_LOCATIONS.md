# Feature Locations - Visual Guide

## 🎯 Where to Find Everything

### Main Interface Layout

```
┌─────────────────────────────────────────────────────────────┐
│                     3D Canvas Area                          │
│                                                             │
│  ┌──┐                                                       │
│  │🔄│  ← Left Sidebar (Action Buttons)                     │
│  │📐│     - Undo                                           │
│  │📷│     - Grid                                           │
│  │🖼️│     - Camera                                         │
│  │💾│     - Image                                          │
│  └──┘     - Download                                       │
│                                                             │
│                                                             │
│                    [Your 3D Design Here]                    │
│                                                             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                                                    ┌──────────┐
                                                    │  Right   │
                                                    │  Panel   │
                                                    │          │
                                                    │ ┌──────┐ │
                                                    │ │DESIGN│ │
                                                    │ │SUMRY │ │
                                                    │ │ NEXT │ ← Export Features Here!
                                                    │ │ ⚙️   │ │
                                                    │ └──────┘ │
                                                    └──────────┘
```

---

## 📍 Export Features Location

### Step 1: Open Right Panel

- **Desktop:** Panel is always visible on the right
- **Mobile:** Swipe up from bottom or tap the handle

### Step 2: Click "NEXT" Tab

```
┌─────────────────────────┐
│ DESIGN │SUMMARY│ NEXT │⚙️│  ← Click "NEXT"
└─────────────────────────┘
```

### Step 3: Find Your Feature

```
┌─────────────────────────────────┐
│         NEXT Tab                │
├─────────────────────────────────┤
│                                 │
│  Download                       │
│  ─────────────────────          │
│  Export your design in          │
│  various formats                │
│                                 │
│  ┌─────────────────────────┐   │
│  │ 📄 Generate PDF         │   │ ← Click to generate PDF
│  └─────────────────────────┘   │
│                                 │
│  ┌─────────────────────────┐   │
│  │ 🖼️ High-res Image       │   │ ← Click to export image
│  └─────────────────────────┘   │
│                                 │
│  ┌─────────────────────────┐   │
│  │ 📦 GLB 3D Model         │   │ ← Click to export 3D model
│  └─────────────────────────┘   │
│                                 │
│  Share                          │
│  ─────────────────────          │
│  Share your design with         │
│  others                         │
│                                 │
│  ┌─────────────────────────┐   │
│  │ 📧 Share by Email       │   │ ← Click to email design
│  └─────────────────────────┘   │
│                                 │
│  ┌─────────────────────────┐   │
│  │ 📱 Generate QR Code     │   │ ← Click for QR code
│  └─────────────────────────┘   │
│                                 │
└─────────────────────────────────┘
```

---

## 🎬 User Flow Examples

### Example 1: Generate PDF

```
1. Add models to canvas
   ↓
2. Click "NEXT" tab
   ↓
3. Click "📄 Generate PDF"
   ↓
4. Wait 2-5 seconds
   ↓
5. PDF downloads automatically ✅
```

### Example 2: Share by Email

```
1. Design your scene
   ↓
2. Click "NEXT" tab
   ↓
3. Click "📧 Share by Email"
   ↓
4. Dialog opens
   ↓
5. Enter recipient email
   ↓
6. Add optional message
   ↓
7. Click "Send Email"
   ↓
8. Email sent! ✅
```

### Example 3: Export 3D Model

```
1. Place models on canvas
   ↓
2. Click "NEXT" tab
   ↓
3. Click "📦 GLB 3D Model"
   ↓
4. Wait 2-10 seconds
   ↓
5. GLB file downloads ✅
   ↓
6. Open in Blender/Unity/etc.
```

---

## 📱 Mobile Interface

### Mobile Layout (Portrait)

```
┌─────────────────────────┐
│                         │
│    3D Canvas Area       │
│                         │
│   [Your 3D Design]      │
│                         │
│                         │
└─────────────────────────┘
┌─────────────────────────┐
│    ═══ (Drag Handle)    │ ← Swipe up to expand
├─────────────────────────┤
│ DESIGN│SUMRY│NEXT│⚙️   │
├─────────────────────────┤
│                         │
│  Export buttons here    │
│                         │
└─────────────────────────┘
```

### Mobile Steps:

1. **Swipe up** on the bottom panel
2. Panel expands to show full content
3. Tap **"NEXT"** tab
4. Tap any export button
5. File downloads to your device

---

## 🖱️ Button States

### Normal State

```
┌─────────────────────────┐
│ 📄 Generate PDF         │  ← Ready to click
└─────────────────────────┘
```

### Loading State

```
┌─────────────────────────┐
│ ⏳ Generating...        │  ← Processing (disabled)
└─────────────────────────┘
```

### Disabled State

```
┌─────────────────────────┐
│ 📄 Generate PDF         │  ← Grayed out (no models)
└─────────────────────────┘
```

---

## 💬 Dialogs

### Email Dialog

```
┌─────────────────────────────────┐
│  Share by Email            [×]  │
├─────────────────────────────────┤
│                                 │
│  Email Address                  │
│  ┌───────────────────────────┐ │
│  │ recipient@example.com     │ │
│  └───────────────────────────┘ │
│                                 │
│  Message (Optional)             │
│  ┌───────────────────────────┐ │
│  │ Check out my design!      │ │
│  │                           │ │
│  └───────────────────────────┘ │
│                                 │
│         [Cancel] [Send Email]   │
└─────────────────────────────────┘
```

### QR Code Dialog

```
┌─────────────────────────────────┐
│  QR Code                   [×]  │
├─────────────────────────────────┤
│                                 │
│         ┌─────────────┐         │
│         │ ▓▓░░▓▓░░▓▓ │         │
│         │ ░░▓▓░░▓▓░░ │         │
│         │ ▓▓░░▓▓░░▓▓ │         │
│         │ ░░▓▓░░▓▓░░ │         │
│         └─────────────┘         │
│                                 │
│    [💾 Download QR Code]        │
│                                 │
│              [Close]            │
└─────────────────────────────────┘
```

---

## 🔔 Notifications

### Success Notification

```
┌─────────────────────────────┐
│ ✅ PDF Generated!           │  ← Green background
│ Your design has been        │
│ downloaded.                 │
└─────────────────────────────┘
```

### Error Notification

```
┌─────────────────────────────┐
│ ❌ Export Failed            │  ← Red background
│ Failed to generate PDF.     │
│ Please try again.           │
└─────────────────────────────┘
```

### Info Notification

```
┌─────────────────────────────┐
│ ℹ️ No Models                │  ← Blue background
│ Please add some models      │
│ before exporting.           │
└─────────────────────────────┘
```

**Location:** Bottom-right corner
**Duration:** 3 seconds (auto-dismiss)

---

## 🎨 Visual Indicators

### Button Icons

- 📄 = PDF
- 🖼️ = Image
- 📦 = 3D Model
- 📧 = Email
- 📱 = QR Code

### Status Colors

- 🟢 Green = Success
- 🔴 Red = Error
- 🔵 Blue = Info
- ⚪ Gray = Disabled
- 🟡 Yellow = Loading

---

## 🗺️ Navigation Map

```
App Root
│
├── Left Sidebar
│   ├── Undo
│   ├── Grid Toggle
│   ├── Camera Frame
│   ├── Image
│   └── Download
│
├── Main Canvas
│   └── 3D Scene
│
└── Right Panel
    ├── DESIGN Tab
    │   └── Product Catalog
    │
    ├── SUMMARY Tab
    │   └── Placed Models List
    │
    ├── NEXT Tab ⭐ YOU ARE HERE
    │   ├── Download Section
    │   │   ├── Generate PDF
    │   │   ├── High-res Image
    │   │   └── GLB 3D Model
    │   │
    │   └── Share Section
    │       ├── Share by Email
    │       └── Generate QR Code
    │
    └── Settings Tab (⚙️)
        └── App Settings
```

---

## 📋 Quick Access Checklist

To use export features:

- [ ] Open the app
- [ ] Add models to canvas (DESIGN tab)
- [ ] Click **NEXT** tab
- [ ] Choose your export option
- [ ] Click the button
- [ ] Wait for download
- [ ] Done! ✅

---

## 🎯 Pro Tips

### Desktop Users:

- Right panel is always visible
- Click buttons directly
- Files download to Downloads folder

### Mobile Users:

- Swipe up to expand panel
- Tap buttons to export
- Files save to device storage

### Tablet Users:

- Panel appears on right (landscape)
- Panel appears at bottom (portrait)
- Touch-friendly buttons

---

## 🆘 Can't Find a Feature?

1. **Check you're in the NEXT tab**
   - Look for: DESIGN | SUMMARY | **NEXT** | ⚙️
   - NEXT should be highlighted

2. **Expand the panel (mobile)**
   - Swipe up from bottom
   - Or tap the drag handle

3. **Scroll down**
   - Share section is below Download section

4. **Check button state**
   - Grayed out = Add models first
   - Loading = Wait for current export

---

**All features are in the NEXT tab of the right panel! 🎉**

_For detailed instructions, see `SETUP_GUIDE.md`_
