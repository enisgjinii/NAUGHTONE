import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'
import fs from 'fs'
import path from 'path'

interface Attachment {
  filename: string
  content: string
  encoding?: string
}

// Load SMTP settings giving priority to admin-managed settings.json, with env fallback for any missing fields
function getSmtpConfig() {
  const envDefaults = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || process.env.SMTP_USER || '',
    fromName: process.env.SMTP_FROM_NAME || '',
  }

  try {
    const settingsPath = path.join(process.cwd(), 'data', 'settings.json')
    if (fs.existsSync(settingsPath)) {
      const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8'))
      // Merge: admin settings override env, env fills gaps
      return {
        host: settings.smtpHost || envDefaults.host,
        port: settings.smtpPort || envDefaults.port,
        user: settings.smtpUser || envDefaults.user,
        pass: settings.smtpPass || envDefaults.pass,
        from: settings.smtpFrom || settings.smtpUser || envDefaults.from,
        fromName: settings.smtpFromName || envDefaults.fromName,
      }
    }
  } catch (err) {
    console.error('Error reading SMTP settings from settings.json:', err)
  }

  return envDefaults
}

export async function POST(request: NextRequest) {
  try {
    const { to, subject, message, attachments } = (await request.json()) as {
      to: string
      subject: string
      message?: string
      attachments?: Attachment[]
    }

    // Validate input
    if (!to || !subject) {
      return NextResponse.json({ error: 'Email and subject are required' }, { status: 400 })
    }

    const smtpConfig = getSmtpConfig()

    if (!smtpConfig.user || !smtpConfig.pass) {
      return NextResponse.json(
        { error: 'Email not configured. Please set up SMTP settings in the admin panel.' },
        { status: 500 }
      )
    }

    // Create transporter using admin-configured or env settings
    const transporter = nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.port === 465, // auto-toggle TLS on standard secure port
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass,
      },
    })

    // Format the from address with optional display name
    const fromAddress = smtpConfig.fromName
      ? `"${smtpConfig.fromName}" <${smtpConfig.from}>`
      : smtpConfig.from

    // Prepare email options
    const mailOptions: nodemailer.SendMailOptions = {
      from: fromAddress,
      to,
      subject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">3D Design Shared</h2>
          <p>${message || 'Please find your 3D design attached.'}</p>
          <hr style="border: 1px solid #eee; margin: 20px 0;" />
          <p style="color: #666; font-size: 12px;">
            This email was sent from the 3D Design Tool.
          </p>
        </div>
      `,
    }

    // Add attachments if provided
    if (attachments && attachments.length > 0) {
      mailOptions.attachments = attachments.map(att => ({
        filename: att.filename,
        content: att.content,
        encoding: att.encoding ?? 'base64',
      }))
    }

    // Send email
    await transporter.sendMail(mailOptions)

    return NextResponse.json({
      success: true,
      message: 'Email sent successfully',
    })
  } catch (error) {
    console.error('Error sending email:', error)
    return NextResponse.json(
      {
        error: 'Failed to send email',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    )
  }
}
