import fs from "node:fs";
import path from "node:path";

const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const CHAT_ID = (process.env.TELEGRAM_CHAT_ID || "").trim();
const filePath = path.join(process.cwd(), "schedules.json");

if (!BOT_TOKEN || !CHAT_ID) {
  console.error("Faltando TELEGRAM_BOT_TOKEN ou TELEGRAM_CHAT_ID nos Secrets do GitHub!");
  process.exit(1);
}

if (!fs.existsSync(filePath)) {
  console.log("schedules.json não encontrado:", filePath);
  process.exit(0);
}

const escapeHtml = (str = "") =>
  String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const schedules = JSON.parse(fs.readFileSync(filePath, "utf8"));
const now = Date.now();
let changed = false;

console.log(`Encontrados ${schedules.length} agendamento(s).`);

for (const item of schedules) {
  if (item.notified) {
    console.log(`Pulando ${item.id}: já notificado.`);
    continue;
  }

  const scheduledAt = new Date(item.scheduledAt).getTime();
  if (Number.isNaN(scheduledAt)) {
    console.log(`Data inválida em ${item.id}:`, item.scheduledAt);
    continue;
  }

  if (now >= scheduledAt - 5 * 60 * 1000) {
    const productName = item.productName || item.productTitle || "Produto Shopee";
    const offerLink = item.offerLink || item.affiliateUrl || "";
    const hashtags = item.hashtags || "#achadinhos #shopeevideo #achadinhosshopee";
    const fullCaption = item.caption ? `${item.caption}\n\n${hashtags}` : "";

    const lines = [
      `⏰ <b>Hora de postar • MeuRadar</b>`,
      ``,
      `📦 <b>Produto:</b> ${escapeHtml(productName)}`,
    ];

    if (item.format) {
      lines.push(`🎬 <b>Formato:</b> ${escapeHtml(item.format)}`);
    }

    if (item.commission) {
      lines.push(`💰 <b>Comissão est.:</b> R$ ${Number(item.commission).toFixed(2).replace(".", ",")}`);
    }

    if (fullCaption) {
      lines.push(``);
      lines.push(`📝 <b>Toque para copiar legenda + #:</b>`);
      lines.push(`<pre>${escapeHtml(fullCaption)}</pre>`);
    }

    const payload = {
      chat_id: CHAT_ID,
      text: lines.join("\n"),
      parse_mode: "HTML",
      disable_web_page_preview: true,
    };

    if (offerLink) {
      payload.reply_markup = {
        inline_keyboard: [[{ text: "🔗 Abrir oferta na Shopee", url: offerLink }]],
      };
    }

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      console.log(`Enviado com sucesso: ${item.id}`);
      item.notified = true;
      item.notifiedAt = new Date().toISOString();
      changed = true;
    } else {
      console.error(`Erro Telegram (${res.status}):`, await res.text());
    }
  } else {
    console.log(`Ainda não é hora de ${item.id}: ${item.scheduledAt}`);
  }
}

if (changed) {
  fs.writeFileSync(filePath, JSON.stringify(schedules, null, 2) + "\n", "utf8");
  console.log("schedules.json atualizado.");
}