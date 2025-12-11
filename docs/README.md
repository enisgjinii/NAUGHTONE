# MUI component recreation

_Automatically synced with your [v0.app](https://v0.app) deployments_

[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-black?style=for-the-badge&logo=vercel)](https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation)
[![Built with v0](https://img.shields.io/badge/Built%20with-v0.app-black?style=for-the-badge)](https://v0.app/chat/uqBE4av4R6d)

## Overview

This repository will stay in sync with your deployed chats on [v0.app](https://v0.app).
Any changes you make to your deployed app will be automatically pushed to this repository from [v0.app](https://v0.app).

## Deployment

Your project is live at:

**[https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation](https://vercel.com/enisenisnisis-projects/v0-mui-component-recreation)**

## Build your app

Continue building your app on:

**[https://v0.app/chat/uqBE4av4R6d](https://v0.app/chat/uqBE4av4R6d)**

## How It Works

1. Create and modify your project using [v0.app](https://v0.app)
2. Deploy your chats from the v0 interface
3. Changes are automatically pushed to this repository
4. Vercel deploys the latest version from this repository

## Features

### 3D Design & Modeling

- **Interactive 3D Canvas** - Powered by Babylon.js for high-quality rendering
- **Model Placement** - Add and arrange 3D furniture models
- **Drag & Snap** - Furniture-style dragging with automatic edge-to-edge snapping
- **Camera Controls** - Orbit, pan, and zoom with auto-framing
- **Real-time Preview** - See changes instantly in the 3D viewport

### Export & Share ✨ NEW

Complete export functionality for sharing and downloading your 3D designs:

#### Download Options

- **📄 Generate PDF** - Professional PDF with scene image and model summary
- **🖼️ High-res Image** - Export 4K PNG images (3840x2160)
- **📦 GLB 3D Model** - Export complete scene as GLB file (compatible with Blender, Unity, etc.)

#### Share Options

- **📧 Share by Email** - Send designs via email with PDF and image attachments
- **📱 Generate QR Code** - Create scannable QR codes for easy sharing

### User Interface

- **Responsive Design** - Works on desktop, tablet, and mobile
- **Product Catalog** - Browse and select from available models
- **Settings Panel** - Customize snap behavior, grid, camera, and more
- **Toast Notifications** - User-friendly feedback for all actions

## Quick Start

### Installation

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build
```

### Using Export Features

1. **Add models** to the canvas from the DESIGN tab
2. **Arrange your design** using drag & snap
3. **Go to NEXT tab** in the right panel
4. **Click any export button** to download or share

For detailed instructions, see:

- 📖 [Setup Guide](SETUP_GUIDE.md) - Complete setup instructions
- 📚 [Export Features](EXPORT_FEATURES.md) - Technical documentation
- 🎯 [Quick Reference](QUICK_REFERENCE.md) - Quick tips and shortcuts
- 📍 [Feature Locations](FEATURE_LOCATIONS.md) - Visual guide

### Email Configuration (Optional)

To enable email sharing:

1. Copy `.env.example` to `.env.local`
2. Add your SMTP credentials
3. Restart the development server

See [Setup Guide](SETUP_GUIDE.md) for detailed instructions.

## Drag & Snap (Babylon viewer)

The built-in Babylon viewer (`components/babylon-viewer.tsx`) supports furniture-style dragging and snapping of module instances.

- Drag an instance on the canvas by pointer down + move.
- When an instance is moved within the snap threshold of another instance's opposite anchor (left/right/front/back), it will automatically snap into place on pointer up.
- The snapping threshold is derived from the `snapStep` prop (default: 100), or can be treated as grid units by the viewer.

You can add a new instance by sending a signal into the viewer (via the `addSignal` + `addModelId` props) and then drag/snap instances in the scene.

## Documentation

- 📖 [SETUP_GUIDE.md](SETUP_GUIDE.md) - Step-by-step setup instructions
- 📚 [EXPORT_FEATURES.md](EXPORT_FEATURES.md) - Detailed feature documentation
- 📋 [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) - Complete implementation overview
- 🎯 [QUICK_REFERENCE.md](QUICK_REFERENCE.md) - Quick reference card
- 📍 [FEATURE_LOCATIONS.md](FEATURE_LOCATIONS.md) - Visual guide to features

## Tech Stack

- **Framework:** Next.js 16 (React 19)
- **3D Engine:** Babylon.js 8.39
- **UI Library:** Radix UI Themes
- **Styling:** Tailwind CSS
- **Language:** TypeScript
- **Export:** jsPDF, QRCode, GLTF Serializers
- **Email:** Nodemailer

## Browser Support

- ✅ Chrome/Edge (Recommended)
- ✅ Firefox
- ✅ Safari
- ✅ Mobile browsers (iOS Safari, Chrome Mobile)
