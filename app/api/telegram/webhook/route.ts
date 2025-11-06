import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const update = await request.json()

    console.log("[v0] Received Telegram webhook:", update)

    // Handle incoming messages from Telegram bot
    if (update.message) {
      const message = update.message
      const chatId = message.chat.id
      const text = message.text

      // Handle bot commands
      if (text === "/start") {
        // Send welcome message
        const welcomeMessage =
          "Salom! Bu Korean-Uzbek test botiga xush kelibsiz. Parolni tiklash uchun saytdan foydalaning."

        // TODO: Send response back to user
        console.log(`[v0] Sending welcome message to chat ${chatId}: ${welcomeMessage}`)
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[v0] Webhook error:", error)
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 })
  }
}

export async function GET() {
  return NextResponse.json({ message: "Telegram webhook endpoint" })
}
