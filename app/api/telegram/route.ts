export const runtime = "nodejs";

type Update = {
  message?: {
    text?: string;
    chat?: { id: number };
  };
};

export async function GET() {
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  const token = process.env.BOT_TOKEN;
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!token || !appUrl) return Response.json({ ok: true });

  let update: Update;
  try {
    update = (await req.json()) as Update;
  } catch {
    return Response.json({ ok: true });
  }

  const text = update.message?.text ?? "";
  const chatId = update.message?.chat?.id;
  if (!chatId || (!text.startsWith("/start") && !text.startsWith("/app"))) {
    return Response.json({ ok: true });
  }

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: "UmTracker\nТренировка, прогресс и таймер — на одном экране.",
        reply_markup: {
          inline_keyboard: [[{ text: "Открыть трекер", web_app: { url: appUrl } }]],
        },
      }),
    });
  } catch {
    /* Telegram retries on non-200; a missed tap can be sent again with /start */
  }

  return Response.json({ ok: true });
}
