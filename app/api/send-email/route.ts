import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

interface Attachment {
  filename: string
  content: string
  encoding?: string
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

    // Create transporter - Configure with your email service
    // For production, use environment variables
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })

    // Prepare email options
    const mailOptions: nodemailer.SendMailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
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
