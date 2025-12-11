# Quick Reference - Export & Share Features

## 🚀 Quick Access

All export features are in the **NEXT tab** (right panel)

---

## 📥 Download Features

### 📄 Generate PDF

**What:** Professional PDF with scene image and model summary  
**Click:** "Generate PDF" button  
**Result:** `design-[timestamp].pdf` downloads  
**Time:** 2-5 seconds

### 🖼️ High-res Image

**What:** 4K PNG image (3840x2160)  
**Click:** "High-res Image" button  
**Result:** `design-[timestamp].png` downloads  
**Time:** 1-3 seconds

### 📦 GLB 3D Model

**What:** Complete 3D scene as GLB file  
**Click:** "GLB 3D Model" button  
**Result:** `design-[timestamp].glb` downloads  
**Time:** 2-10 seconds  
**Opens in:** Blender, SketchUp, Unity, 3D viewers

---

## 📤 Share Features

### 📧 Share by Email

**What:** Send design via email with PDF and image attached  
**Click:** "Share by Email" button  
**Steps:**

1. Enter recipient email
2. Add optional message
3. Click "Send Email"

**⚠️ Requires Setup:**

- Create `.env.local` file
- Add SMTP credentials
- See `SETUP_GUIDE.md`

### 📱 Generate QR Code

**What:** QR code for sharing design  
**Click:** "Generate QR Code" button  
**Steps:**

1. QR code appears in dialog
2. Click "Download QR Code" to save
3. Share or print QR code

---

## ⚡ Keyboard Shortcuts

| Action         | Shortcut     |
| -------------- | ------------ |
| Open NEXT tab  | Click "NEXT" |
| Close dialog   | ESC          |
| Confirm action | ENTER        |

---

## 💡 Tips

### Before Exporting:

- ✅ Add models to canvas
- ✅ Arrange your design
- ✅ Frame camera view
- ✅ Check lighting

### Best Practices:

- 📸 Frame your design nicely before export
- 🎨 Use good lighting for better images
- 📦 Export GLB for sharing with 3D software
- 📄 Use PDF for presentations
- 🖼️ Use high-res image for printing

### File Sizes:

- PDF: 1-5 MB
- Image: 2-8 MB
- GLB: 1-20 MB (depends on models)
- QR Code: 50 KB

---

## 🔧 Troubleshooting

### Downloads Not Working?

- Check browser download settings
- Allow pop-ups for this site
- Check available disk space

### Email Not Sending?

- Verify `.env.local` exists
- Check SMTP credentials
- Restart server after config
- See `SETUP_GUIDE.md`

### Export Button Disabled?

- Add models to canvas first
- Wait for current export to finish

---

## 📱 Mobile Users

All features work on mobile:

- Tap buttons to export
- Files save to Downloads
- Email dialog is touch-friendly
- QR code can be saved to photos

---

## 🎯 Common Workflows

### For Presentations:

1. Arrange design
2. Generate PDF
3. Use in PowerPoint/Keynote

### For Clients:

1. Create design
2. Share by Email
3. Include personal message

### For 3D Work:

1. Design in app
2. Export GLB
3. Open in Blender/Unity

### For Social Media:

1. Frame design nicely
2. Export High-res Image
3. Post to Instagram/Twitter

### For Print:

1. Export High-res Image
2. Use 4K resolution
3. Print at high quality

---

## 📞 Need Help?

1. Check `SETUP_GUIDE.md` for setup
2. See `EXPORT_FEATURES.md` for details
3. Check browser console for errors
4. Verify all models are placed

---

## ✅ Checklist

Before exporting:

- [ ] Models placed on canvas
- [ ] Design looks good
- [ ] Camera framed nicely
- [ ] Lighting is good

For email (one-time setup):

- [ ] Created `.env.local`
- [ ] Added SMTP credentials
- [ ] Restarted server
- [ ] Tested with your email

---

## 🎉 You're Ready!

All features are working and ready to use.

**Start creating and sharing your 3D designs!**

---

_For detailed documentation, see:_

- _`SETUP_GUIDE.md` - Setup instructions_
- _`EXPORT_FEATURES.md` - Technical details_
- _`IMPLEMENTATION_SUMMARY.md` - Complete overview_
