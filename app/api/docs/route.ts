import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
    const docsDir = path.join(process.cwd(), 'docs')

    // List of files to serve in specific order
    const files = [
        { name: 'APP_USER_GUIDE.md', title: 'User Guide', icon: 'BookOpen' },
        { name: 'START_HERE.md', title: 'Start Here', icon: 'Rocket' },
        { name: 'FABRIC_QUICK_TEST.md', title: 'Quick Test Guide', icon: 'Zap' },
        { name: 'FABRIC_COMPLETE_GUIDE.md', title: 'Applying Fabrics', icon: 'Palette' },
        { name: 'EXPORT_FEATURES.md', title: 'Export & Share', icon: 'Share' },
        { name: 'SETUP_GUIDE.md', title: 'Setup Guide', icon: 'Settings' },
        { name: 'QUICK_REFERENCE.md', title: 'Quick Reference', icon: 'FileText' },
        { name: 'README.md', title: 'Readme', icon: 'FileText' },
        { name: 'COMPLETION_REPORT.md', title: 'Completion Report', icon: 'FileText' },
        { name: 'DOCUMENTATION_INDEX.md', title: 'Documentation Index', icon: 'BookOpen' },
        { name: 'FABRIC_ARCHITECTURE.md', title: 'Fabric Architecture', icon: 'Settings' },
        { name: 'FABRIC_IMPLEMENTATION.md', title: 'Fabric Implementation', icon: 'Settings' },
        { name: 'FABRIC_IMPLEMENTATION_SUMMARY.md', title: 'Implementation Summary', icon: 'FileText' },
        { name: 'FABRIC_TEXTURE_GUIDE.md', title: 'Texture Guide', icon: 'Palette' },
        { name: 'FEATURE_LOCATIONS.md', title: 'Feature Locations', icon: 'Map' },
        { name: 'IMPLEMENTATION_SUMMARY.md', title: 'General Implementation', icon: 'FileText' },
        { name: 'QR_SHARE_FEATURE.md', title: 'QR Share Feature', icon: 'Share' },
        { name: 'RESPONSIVE_IMPROVEMENTS.md', title: 'Responsive Improvements', icon: 'Zap' },
        { name: 'VERCEL_BUILD_FIX.md', title: 'Vercel Build Fix', icon: 'Settings' },
    ]

    const docs = files.map(file => {
        try {
            const filePath = path.join(docsDir, file.name)
            if (fs.existsSync(filePath)) {
                const content = fs.readFileSync(filePath, 'utf8')
                return {
                    ...file,
                    content,
                    found: true
                }
            }
        } catch (e) {
            console.error(`Error reading ${file.name}:`, e)
        }
        return {
            ...file,
            content: '# File not found',
            found: false
        }
    })

    return NextResponse.json({ docs })
}
