import fs from "node:fs";
import path from "node:path";

const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
const CHAT_ID = (process.env.TELEGRAM_CHAT_ID || "").trim();
const filePath = path.join(process.cwd(), "schedules.json");

if (!BOT_TOKEN || !CHAT_ID || !fs.existsSync(filePath)) {
  process.exit(0);
}

const schedules = JSON.parse(fs.readFileSync(filePath, "utf8"));
const now = Date.now();
let changed = false;

for (const item of schedules) {
  if (item.notified) continue;
  const scheduledAt = new Date(item.scheduledAt).getTime();
  if (Number.isNaN(scheduledAt)) continue;

  if (now >= scheduledAt - 5 * 60 * 1000) {
    const text =
      `⏰ <b>Lembrete MeuRadar (Shopee Video)</b>\n\n` +
      `📦 <b>Produto:</b> ${item.productName}\n` +
      (item.format ? `🎬 <b>Formato:</b> ${item.format}\n` : "") +
      (item.caption ? `📝 <b>Legenda:</b> ${item.caption}\n` : "") +
      (item.offerLink ? `🔗 <a href="${item.offerLink}">Abrir oferta</a>` : "");

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    if (res.ok) {
      item.notified = true;
      item.notifiedAt = new Date().toISOString();
      changed = true;
    }
  }
}

if (changed) {
  fs.writeFileSync(filePath, JSON.stringify(schedules, null, 2) + "\n", "utf8");
}