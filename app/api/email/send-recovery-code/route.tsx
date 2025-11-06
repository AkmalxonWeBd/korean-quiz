import { type NextRequest, NextResponse } from "next/server"
import nodemailer from "nodemailer"

export async function POST(request: NextRequest) {
  try {
    const { email, recoveryCode } = await request.json()

    if (!email || !recoveryCode) {
      return NextResponse.json({ success: false, error: "Email va tiklash kodi talab qilinadi" }, { status: 400 })
    }

    // SMTP konfiguratsiyasini tekshirish
    const requiredEnvVars = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "SMTP_FROM"]
    const missingVars = requiredEnvVars.filter((varName) => !process.env[varName])

    if (missingVars.length > 0) {
      console.error("[v0] Missing SMTP environment variables:", missingVars)
      return NextResponse.json({
        success: false,
        fallback: true,
        code: recoveryCode,
        message: "Email konfiguratsiyasi to'liq emas",
      })
    }

    // Nodemailer transporter yaratish
    const transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: Number.parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    })

    // Email yuborish
    const mailOptions = {
      from: process.env.SMTP_FROM,
      to: email,
      subject: "Parolni tiklash kodi - Korean-Uzbek Test",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #2563eb; text-align: center;">Parolni tiklash</h2>
          <div style="background-color: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p style="font-size: 16px; margin-bottom: 10px;">Sizning tiklash kodingiz:</p>
            <div style="font-size: 32px; font-weight: bold; text-align: center; color: #1e40af; letter-spacing: 8px; background-color: white; padding: 15px; border-radius: 4px; border: 2px dashed #3b82f6;">
              ${recoveryCode}
            </div>
          </div>
          <p style="color: #64748b; font-size: 14px;">
            Bu kod 10 daqiqa davomida amal qiladi. Agar siz bu so'rovni yubormaganingiz bo'lsa, bu xabarni e'tiborsiz qoldiring.
          </p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
          <p style="color: #94a3b8; font-size: 12px; text-align: center;">
            Korean-Uzbek Test - Til o'rganish platformasi
          </p>
        </div>
      `,
      text: `
        Parolni tiklash kodi: ${recoveryCode}
        
        Bu kod 10 daqiqa davomida amal qiladi.
        Agar siz bu so'rovni yubormaganingiz bo'lsa, bu xabarni e'tiborsiz qoldiring.
        
        Korean-Uzbek Test - Til o'rganish platformasi
      `,
    }

    console.log("[v0] Attempting to send email to:", email)
    await transporter.sendMail(mailOptions)
    console.log("[v0] Email sent successfully to:", email)

    return NextResponse.json({
      success: true,
      message: "Tiklash kodi muvaffaqiyatli yuborildi",
    })
  } catch (error) {
    console.error("[v0] Email sending error:", error)

    // Fallback - kodini qaytarish
    const { recoveryCode } = await request.json().catch(() => ({}))

    return NextResponse.json({
      success: false,
      fallback: true,
      code: recoveryCode,
      message: "Email yuborishda xatolik yuz berdi",
    })
  }
}
