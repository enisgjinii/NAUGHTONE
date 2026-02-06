# NaughtOne Admin Panel User Guide

## Getting Started

### Accessing the Admin Panel

1. Navigate to `https://your-domain.com/admin`
2. Enter the admin access key (provided separately)
3. Click **"Authenticate System"** to login

> **Note**: Your session will remain active for 24 hours. After that, you'll need to log in again.

---

## Dashboard Overview

The dashboard provides a real-time snapshot of your furniture catalog:

| Metric             | Description                              |
| ------------------ | ---------------------------------------- |
| **Total Models**   | Complete count of all furniture assets   |
| **Standard Line**  | Products in the main collection          |
| **Prototype Line** | Products in the new/prototype collection |
| **Storage Impact** | Total file storage used by 3D models     |

### Distribution Chart

A visual pie chart showing the breakdown between Standard and Prototype product lines.

### Quick Actions

- **Add New Product** - Opens the product creation form
- **Adjust Tolerances** - Jump to global settings

---

## Products Catalog

### Searching Products

Use the search bar to find products by:

- Product name
- Product ID number

### Filtering Products

Click the filter buttons to show:

- **All** - Display all products
- **Standard** - Only show Standard Line products
- **Prototype** - Only show Prototype Line products

### Product Table Columns

| Column         | Description                             |
| -------------- | --------------------------------------- |
| Asset          | Thumbnail preview of the 3D model       |
| Identification | Product name and ID number              |
| Classification | Product line badge (Standard/Prototype) |
| Specs          | Dimension metadata                      |
| File Stats     | File size and last modified date        |
| Controls       | Edit and Delete buttons                 |

### Managing Products

#### Creating a New Product

1. Click **"Create New"** button
2. Enter the Model ID (unique number)
3. Enter the Product Name
4. Select the Product Line (Standard or Prototype)
5. Enter Dimensions metadata
6. Upload the GLB file (3D model)
7. Upload a thumbnail image (PNG recommended)
8. Click **"Register Asset"**

#### Editing a Product

1. Click the **pencil icon** on any product row
2. Modify the product name, line, or dimensions
3. Optionally upload a new thumbnail
4. Click **"Commit Changes"**

#### Deleting a Product

1. Click the **trash icon** on any product row
2. Type **DELETE** in the confirmation field
3. Click **"Delete Permanently"**

> **⚠️ Warning**: Deletion is permanent and cannot be undone!

---

## Activity Log

The Activity Log tracks all administrative actions:

- System events (startup, refresh)
- Product additions and modifications
- Settings changes
- Data refresh operations

### Log Entry Details

Each entry shows:

- **Action name** - What happened
- **Details** - Additional context
- **Timestamp** - When it occurred
- **Latest badge** - Marks the most recent event

### System Info Card

At the bottom of the Activity Log, view:

- Environment status (Production)
- Security status (Protected)
- Total asset count
- Total storage used

---

## Global Settings

Configure the 3D configurator experience:

### Physics Engine

| Setting        | Description                                | Default |
| -------------- | ------------------------------------------ | ------- |
| Snap Tolerance | Distance at which models auto-connect (cm) | 5       |
| Grid Size      | Grid cell size for snapping (m)            | 1       |

### Visual Environment

| Setting            | Description                |
| ------------------ | -------------------------- |
| Lighting Intensity | Adjust scene brightness    |
| Show Measurements  | Display dimension overlays |
| Enable Shadows     | Toggle shadow rendering    |

Click **"Deploy Configuration"** to save changes.

### Email & Sharing (SMTP)

Use your own SMTP credentials to send share/export emails. Admin settings override `.env`; if you leave any field blank, the backend falls back to `.env` values for that field.

1) Gather SMTP details: host, port (587 or 465), username, password, from email, optional from name.
2) In the admin panel settings, fill:
	- **SMTP Host**
	- **SMTP Port** (use 465 for SSL, 587 for STARTTLS)
	- **SMTP User** (email/login)
	- **SMTP Pass** (app password where required)
	- **SMTP From** (sender address; defaults to user if blank)
	- **SMTP From Name** (optional display name)
3) Click **Deploy Configuration**.
4) Send a test share email to confirm delivery.

Notes
- Admin values replace `.env` per field; blanks fall back to `.env` so you keep control of credentials.
- Do not reuse developer credentials—enter an account owned by your organization.
- If email fails, verify the SMTP user/pass and that the port matches your provider’s TLS mode (465 secure, 587 STARTTLS).

---

## Keyboard Shortcuts

| Shortcut           | Action          |
| ------------------ | --------------- |
| Click sidebar item | Switch view     |
| Enter in search    | Filter products |
| Escape             | Close dialogs   |

---

## Troubleshooting

### Products not appearing

1. Check if the GLB file was uploaded successfully
2. Verify the product ID is unique
3. Try refreshing the product catalog

### Thumbnails not loading

1. Ensure the file is a valid PNG/JPG image
2. Check that the file is under 5MB
3. Re-upload the thumbnail via Edit

### Login issues

1. Verify you have the correct access key
2. Clear browser cookies and try again
3. Contact the system administrator

---

## Security Best Practices

1. **Never share your access key**
2. **Log out when finished** - Click the logout icon in the sidebar
3. **Use a secure network** - Avoid public WiFi
4. **Report suspicious activity** - Contact administrator immediately

---

## Support

For technical issues or feature requests, contact your development team.

---

_NaughtOne Admin Panel v2.0 | December 2024_
