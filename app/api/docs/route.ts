import { NextResponse } from 'next/server'
import fs from 'fs'
import path from 'path'

export async function GET() {
    const docsDir = process.cwd()

    // List of files to serve in specific order
    const files = [
        { name: 'START_HERE.md', title: 'Start Here', icon: 'Rocket' },
        { name: 'FABRIC_QUICK_TEST.md', title: 'Quick Test Guide', icon: 'Zap' },
        { name: 'FABRIC_COMPLETE_GUIDE.md', title: 'Applying Fabrics', icon: 'Palette' },
        { name: 'EXPORT_FEATURES.md', title: 'Export & Share', icon: 'Share' },
        { name: 'SETUP_GUIDE.md', title: 'Setup Guide', icon: 'Settings' },
        { name: 'QUICK_REFERENCE.md', title: 'Quick Reference', icon: 'FileText' },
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
