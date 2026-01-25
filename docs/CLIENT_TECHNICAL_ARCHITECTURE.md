# Technical Architecture

## System Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    NAUGHTONE Configurator                    │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │   Next.js   │  │  Babylon.js  │  │    Radix UI      │   │
│  │  Framework  │  │   3D Engine  │  │   Components     │   │
│  └──────┬──────┘  └──────┬───────┘  └────────┬─────────┘   │
│         │                │                    │             │
│         └────────────────┴────────────────────┘             │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────────────┐  │
│  │                    React Components                    │  │
│  ├────────────────────────────────────────────────────────┤  │
│  │  ProductCatalog │ MaterialPicker │ SettingsPanel      │  │
│  │  DocsModal      │ QRDialog       │ EmailDialog        │  │
│  └────────────────────────────────────────────────────────┘  │
│                          │                                   │
│  ┌───────────────────────┴───────────────────────────────┐  │
│  │                      API Layer                         │  │
│  ├────────────────────────────────────────────────────────┤  │
│  │  /api/models  │  /api/settings  │  /api/send-email    │  │
│  └────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## Directory Structure

```
NAUGHTONE/
├── app/                    # Next.js App Router
│   ├── api/               # API Routes
│   │   ├── models/        # Model listing API
│   │   ├── settings/      # Settings API
│   │   └── send-email/    # Email API
│   ├── admin/             # Admin panel
│   ├── page.tsx           # Main configurator
│   └── layout.tsx         # Root layout
├── components/            # React Components
│   ├── ui/               # UI primitives (Skeleton, Select)
│   ├── product-catalog.tsx
│   ├── fabric-selector.tsx
│   ├── qr-dialog.tsx
│   └── ...
├── lib/                   # Utility libraries
│   ├── exportUtils.ts    # PDF/Image/GLB export
│   ├── designStorage.ts  # Save/Load designs
│   └── utils.ts          # Helper functions
├── public/               # Static assets
│   ├── Models [ UK ]/    # GLB 3D models
│   ├── thumbnails/       # Model thumbnails
│   └── textures/         # Fabric textures
└── data/                 # JSON data files
    └── products.json     # Product definitions
```

---

## Key Components

### 1. Main Page (page.tsx)

- Babylon.js scene initialization
- Model loading and placement
- Drag-and-drop interactions
- Material application system

### 2. Product Catalog

- Lazy-loaded thumbnails
- Product line filtering
- Skeleton loading states

### 3. Material Picker

- Preloaded textures on hover
- Lazy image loading
- Memoized cards for performance

### 4. Export System

- PDF generation with layouts
- High-res image capture
- GLB file compilation

---

## API Endpoints

| Endpoint          | Method   | Description                  |
| ----------------- | -------- | ---------------------------- |
| `/api/models`     | GET      | List all available 3D models |
| `/api/settings`   | GET/POST | User preferences             |
| `/api/send-email` | POST     | Send design via email        |
| `/api/docs`       | GET      | Documentation content        |

---

## Performance Features

1. **Skeleton Loading** - Visual feedback during loads
2. **Lazy Loading** - Images load on scroll
3. **Preloading** - Textures cache on hover
4. **Memoization** - Prevent unnecessary re-renders
5. **Optimized Shadows** - Blur exponential shadow maps

---

_Technical documentation for development team_
