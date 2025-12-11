# Export & Share Features Documentation

This document describes the complete implementation of export and share features for the 3D Design Tool.

## Features Implemented

### 1. Generate PDF ✅

**Location:** NEXT tab → Download section

**Functionality:**

- Captures high-resolution screenshot of the current 3D scene
- Generates a professional PDF document with:
  - Design title and timestamp
  - High-quality scene image
  - Model summary table (showing each model and quantity)
  - Total model count
- Downloads automatically as `design-[timestamp].pdf`

**Technical Details:**

- Uses `jsPDF` library for PDF generation
- Babylon.js `CreateScreenshotUsingRenderTarget` for high-quality captures
- Resolution: 1920x1080 for PDF images
- Format: A4 landscape

**Usage:**

```typescript
const pdfBlob = await generatePDF(scene, modelsSummary)
downloadBlob(pdfBlob, 'design.pdf')
```

---

### 2. High-res Image Export ✅

**Location:** NEXT tab → Download section

**Functionality:**

- Exports ultra-high-resolution PNG image of the 3D scene
- Default resolution: 3840x2160 (4K)
- Maintains aspect ratio and quality
- Downloads automatically as `design-[timestamp].png`

**Technical Details:**

- Uses Babylon.js screenshot tools
- Preserves rendering quality and materials
- Supports custom resolutions
- Format: PNG with transparency support

**Usage:**

```typescript
const imageBlob = await generateHighResImage(scene, 3840, 2160)
downloadBlob(imageBlob, 'design.png')
```

---

### 3. GLB 3D Model Export ✅

**Location:** NEXT tab → Download section

**Functionality:**

- Exports the entire 3D scene as a GLB file
- Includes all placed models with their positions
- Preserves materials, textures, and transformations
- Compatible with all 3D viewers and software
- Downloads automatically as `design-[timestamp].glb`

**Technical Details:**

- Uses `@babylonjs/serializers` GLTF2Export
- Filters out helper objects (bounding boxes, grid, lights)
- Only exports visible meshes
- Format: GLB (binary GLTF)

**Usage:**

```typescript
const glbBlob = await exportGLB(scene)
downloadBlob(glbBlob, 'design.glb')
```

**Compatible Software:**

- Blender
- SketchUp
- 3ds Max
- Unity
- Unreal Engine
- Three.js viewers
- Windows 3D Viewer
- macOS Quick Look

---

### 4. Share by Email ✅

**Location:** NEXT tab → Share section

**Functionality:**

- Opens a dialog to enter recipient email and optional message
- Automatically generates and attaches:
  - PDF document with design summary
  - High-resolution PNG image
- Sends email via SMTP
- Shows success/error feedback

**Technical Details:**

- Uses `nodemailer` for email sending
- Backend API route: `/api/send-email`
- Supports multiple SMTP providers (Gmail, Outlook, SendGrid, etc.)
- Attachments sent as base64-encoded data
- Email validation included

**Setup Required:**

1. Copy `.env.example` to `.env.local`
2. Configure SMTP settings:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-app-password
   SMTP_FROM=your-email@gmail.com
   ```

**For Gmail:**

1. Enable 2-factor authentication
2. Generate App Password at https://myaccount.google.com/apppasswords
3. Use the app password as `SMTP_PASS`

**Usage:**

```typescript
await handleSendEmail('recipient@example.com', 'Check out my design!')
```

---

### 5. Generate QR Code ✅

**Location:** NEXT tab → Share section

**Functionality:**

- Generates a QR code for the current design
- Opens a dialog showing the QR code
- Allows downloading the QR code as PNG
- Can be scanned to view the design

**Technical Details:**

- Uses `qrcode` library
- Resolution: 512x512 pixels
- Format: PNG data URL
- Includes error correction
- Downloads as `design-qr-[timestamp].png`

**Usage:**

```typescript
const qrDataUrl = await generateQRCode(shareUrl)
downloadDataUrl(qrDataUrl, 'qr-code.png')
```

---

## File Structure

```
├── lib/
│   └── exportUtils.ts          # Core export utilities
├── components/
│   ├── email-dialog.tsx        # Email sharing dialog
│   └── qr-dialog.tsx           # QR code dialog
├── app/
│   ├── page.tsx                # Main page with export handlers
│   └── api/
│       └── send-email/
│           └── route.ts        # Email API endpoint
├── .env.example                # Environment variables template
└── EXPORT_FEATURES.md          # This documentation
```

---

## Dependencies Added

```json
{
  "jspdf": "^3.0.4",
  "qrcode": "^1.5.4",
  "@babylonjs/serializers": "^8.39.2",
  "nodemailer": "^7.0.11",
  "@types/qrcode": "^1.5.6",
  "@types/nodemailer": "^7.0.4"
}
```

---

## API Endpoints

### POST /api/send-email

Sends an email with attachments.

**Request Body:**

```json
{
  "to": "recipient@example.com",
  "subject": "3D Design - Shared with you",
  "message": "Optional message",
  "attachments": [
    {
      "filename": "design.pdf",
      "content": "base64-encoded-data"
    }
  ]
}
```

**Response:**

```json
{
  "success": true,
  "message": "Email sent successfully"
}
```

---

## Error Handling

All export functions include comprehensive error handling:

1. **Scene validation** - Checks if scene is ready
2. **Model validation** - Ensures models are placed before export
3. **User feedback** - Shows alerts for errors
4. **Loading states** - Disables buttons during export
5. **Try-catch blocks** - Catches and logs all errors

---

## User Experience

### Loading States

- Buttons show "Generating...", "Exporting...", or "Sending..." during operations
- Buttons are disabled during export to prevent multiple clicks
- Buttons are disabled when no models are placed (where applicable)

### Feedback

- Success: File downloads automatically
- Error: Alert dialog with error message
- Email: Success/error message in dialog

### Accessibility

- All buttons have proper labels
- Dialogs are keyboard accessible
- Form validation with error messages
- Loading states announced to screen readers

---

## Testing Checklist

- [x] PDF generation with models
- [x] PDF generation without models
- [x] High-res image export (4K)
- [x] GLB export with multiple models
- [x] GLB export with single model
- [x] Email sending (requires SMTP config)
- [x] Email validation
- [x] QR code generation
- [x] QR code download
- [x] Error handling for all features
- [x] Loading states
- [x] Button disabled states

---

## Future Enhancements

Potential improvements for future versions:

1. **Cloud Storage Integration**
   - Save designs to cloud (AWS S3, Google Cloud Storage)
   - Generate shareable links

2. **Design History**
   - Save multiple versions
   - Compare versions

3. **Collaboration**
   - Real-time collaboration
   - Comments and annotations

4. **Advanced Export Options**
   - Custom resolution selection
   - Multiple file formats (OBJ, FBX, STL)
   - Texture export options

5. **Social Sharing**
   - Direct share to social media
   - Embed codes for websites

6. **Print Optimization**
   - Print-ready PDF layouts
   - Multiple views in one PDF
   - Dimension annotations

---

## Troubleshooting

### Email not sending

1. Check SMTP credentials in `.env.local`
2. Verify 2FA and app password for Gmail
3. Check firewall/network settings
4. Review server logs for detailed errors

### PDF/Image quality issues

1. Ensure scene is fully loaded before export
2. Check camera position and framing
3. Verify lighting setup
4. Try different resolutions

### GLB export missing models

1. Ensure models are visible in scene
2. Check that models aren't marked as templates
3. Verify mesh names don't include excluded keywords

### QR code not working

1. Verify the URL is accessible
2. Test QR code with multiple scanners
3. Check QR code resolution

---

## Support

For issues or questions:

1. Check console logs for detailed error messages
2. Verify all dependencies are installed
3. Ensure environment variables are configured
4. Review this documentation

---

## License

This implementation uses the following open-source libraries:

- jsPDF (MIT License)
- qrcode (MIT License)
- nodemailer (MIT License)
- @babylonjs/serializers (Apache 2.0 License)
