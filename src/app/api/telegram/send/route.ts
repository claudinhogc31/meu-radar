import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!token || !chatId) {
      return NextResponse.json(
        { error: "TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID não configurados no .env / Vercel." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      productTitle = "Produto Shopee",
      affiliateUrl = "",
      commission = 0,
      caption = "",
      hashtags = "#achadinhos #shopeevideo #achadinhosshopee",
      scheduledAt = "19:00",
      complianceStatus = "approved",
    } = body || {};

    const badge =
      complianceStatus === "blocked"
        ? "🚨 RISCO ALTO"
        : complianceStatus === "warning"
        ? "⚠️ ATENÇÃO"
        : "✅ APROVADO";

    const message = [
      `📌 *MeuRadar — Post Agendado (${scheduledAt})*`,
      `Conformidade: ${badge}`,
      ``,
      `🛍 *Produto:* ${productTitle}`,
      commission ? `💰 *Comissão estimada:* R$ ${Number(commission).toFixed(2)}` : null,
      affiliateUrl ? `🔗 *Link:* ${affiliateUrl}` : null,
      ``,
      `📝 *Legenda:*`,
      caption,
      ``,
      hashtags,
    ]
      .filter((line) => line !== null)
      .join("\n");

    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "Markdown",
        disable_web_page_preview: true,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ error: `Erro do Telegram: ${errText}` }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao enviar para o Telegram." },
      { status: 500 }
    );
  }
}
