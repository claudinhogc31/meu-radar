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