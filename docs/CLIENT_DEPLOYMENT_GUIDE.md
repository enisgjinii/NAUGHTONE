# Deployment & Maintenance Guide

## Prerequisites

- Node.js 18+
- pnpm package manager
- Git

---

## Installation

```bash
# Clone repository
git clone <repository-url>
cd NAUGHTONE

# Install dependencies
pnpm install

# Start development server
pnpm run dev
```

---

## Environment Variables

Create a `.env` file with:

```env
# Email configuration (for sharing)
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_USER=your-email@example.com
EMAIL_PASS=your-password

# Optional: Analytics
NEXT_PUBLIC_GA_ID=UA-XXXXXXXXX
```

---

## Build Commands

| Command           | Description              |
| ----------------- | ------------------------ |
| `pnpm run dev`    | Start development server |
| `pnpm run build`  | Create production build  |
| `pnpm run start`  | Start production server  |
| `pnpm run lint`   | Run ESLint checks        |
| `pnpm run format` | Format with Prettier     |

---

## Deployment (Vercel)

1. Push code to GitHub repository
2. Connect repository to Vercel
3. Configure environment variables
4. Deploy automatically on push

### Build Settings

- Framework: Next.js
- Build Command: `pnpm run build`
- Output Directory: `.next`
- Install Command: `pnpm install`

---

## Adding New Models

### Step 1: Prepare Files

- GLB file (3D model)
- PNG thumbnail (preview image)

### Step 2: Place Files

```
Product 1:
- Model: /public/Models [ UK ]/Model_X.glb
- Thumbnail: /public/thumbnails/MODEL_X.png

Product 2:
- Model: /public/Models [ UK ]/Second Models/Model_XX.glb
- Thumbnail: /public/thumbnails/Second Models/Model_XX.png
```

### Step 3: Update products.json

```json
{
  "12": {
    "name": "New Model Name",
    "dimensions": "w1400 d1400 h850 (mm)",
    "line": "product1"
  }
}
```

---

## Adding New Textures

1. Add texture file to `/public/textures/`
2. Update `fabricTextures` array in `page.tsx`
3. Update `fabric-selector.tsx` fabric list

---

## Maintenance Tasks

### Weekly

- Check error logs
- Monitor performance metrics
- Review user feedback

### Monthly

- Update dependencies
- Security patches
- Backup data files

### As Needed

- Add new models
- Add new textures
- Update documentation

---

## Troubleshooting

### Models not loading

- Check file paths (case-sensitive)
- Verify GLB file format
- Check browser console for errors

### Textures not displaying

- Ensure texture files exist
- Check file permissions
- Verify image format (JPG)

### Build failures

- Run `pnpm install`
- Check TypeScript errors
- Verify environment variables

---

## Support Contacts

For technical issues, contact the development team.

---

_Deployment and maintenance documentation_
