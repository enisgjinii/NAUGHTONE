# Application User Guide

Welcome to the 3D Product Design Configurator. This guide covers all available features and how to use them.

## 🎮 Navigation & Controls

### Mouse / Trackpad

- **Rotate Camera**: Click and drag on the background.
- **Move Camera**: Right-click and drag (or two-finger drag) on the background.
- **Zoom**: Scroll wheel or pinch gesture.
- **Select Item**: Click directly on a 3D model.
- **Move Item**: Click and drag a model to reposition it on the floor.

### Toolbar Buttons (Left Side)

- **undo** (↩️): Undo the last action.
- **Camera Views** (📷): Quickly switch between Front, Top, Left, Right, and Center views.
- **Fullscreen** (⛶): Toggle fullscreen mode for immersive editing.
- **Controls** (👆): View the quick help overlay.
- **Info** (ℹ️): Open this documentation.

---

## 🎨 Designing & Materials

### Applying Fabrics

1. Select a model by clicking on it.
2. Click the **Materials** (🎨) button in the selection toolbar (appears above the model).
3. Choose a fabric texture from the popup grid.
4. The material is instantly applied to the selected model.

### Managing Models

- **Duplicate**: Select a model and click the Copy icon to create a clone.
- **Rotate**: Use the Rotate Left/Right buttons to turn the model 90 degrees.
- **Delete**: Click the Trash icon to remove the selected model.

---

## 📤 Export & Sharing (Next Tab)

Navigate to the **NEXT** tab in the right panel to access powerful export tools.

### 1. Generate PDF

Creates a professional summary of your design.

- **Includes**: High-quality screenshot, model list, and quantities.
- **Best for**: Client presentations and order summaries.

[📄 Generate PDF Now](action:pdf)

### 2. High-res Image

Downloads a 4K (3840x2160) image of your scene.

- **Best for**: Marketing materials, high-quality prints.
- **Tip**: Frame your camera view nicely before clicking export.

[🖼️ Export 4K Image](action:image)

### 3. GLB 3D Model

Exports the actual 3D scene file.

- **Format**: .glb (standard binary glTF).
- **Compatible with**: Blender, Unity, Unreal Engine, Windows 3D Viewer.
- **Best for**: Sharing technical 3D data or importing into other software.

[📦 Export 3D Model](action:glb)

### 4. Share by Email

Send your design directly to a client or yourself.

- **Attachments**: Automatically includes the PDF summary and High-res image.
- **Note**: Requires SMTP configuration (see Setup Guide for admins).

### 5. Generate QR Code

Create a scannable code for your design.

- **Usage**: Download the QR code image to put on posters or share digitally.

---

## ⌨️ Keyboard Shortcuts

| Action          | Shortcut                |
| --------------- | ----------------------- |
| Delete Selected | `Delete` or `Backspace` |
| Close Dialogs   | `Esc`                   |
| Confirm         | `Enter`                 |

---

## ❓ Troubleshooting

**"Export feature is disabled"**

> Ensure you have placed at least one model in the scene. Empty scenes cannot be exported.

**"Email not sending"**

> Check with your administrator if email services are configured.

**"Models overlap"**

> Use the "Top View" camera and "Grid" mode (if available) to align items precisely.
