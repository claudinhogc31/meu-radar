import crypto from "crypto";
import fs from "fs";

const APP_ID = process.env.SHOPEE_APP_ID?.trim();
const SECRET = process.env.SHOPEE_SECRET?.trim();
const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN?.trim();
const TG_CHAT_ID = process.env.TELEGRAM_CHAT_ID?.trim();

const STATE_FILE = ".shopee-last-orders.json";

if (!APP_ID || !SECRET || !TG_TOKEN || !TG_CHAT_ID) {
  console.error("Faltam variáveis de ambiente (SHOPEE_APP_ID, SHOPEE_SECRET, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID).");
  process.exit(1);
}

function loadSeenIds() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return new Set(JSON.parse(fs.readFileSync(STATE_FILE, "utf8")));
    }
  } catch {}
  return new Set();
}

function saveSeenIds(idsSet) {
  const recent = Array.from(idsSet).slice(-500);
  fs.writeFileSync(STATE_FILE, JSON.stringify(recent, null, 2));
}

async function sendTelegram(text) {
  const url = `https://api.telegram.org/bot${TG_TOKEN}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: TG_CHAT_ID,
      text,
      parse_mode: "HTML",
    }),
  });
  if (!res.ok) {
    console.error("Erro ao enviar Telegram:", await res.text());
  }
}

async function fetchRecentConversions() {
  const now = Math.floor(Date.now() / 1000);
  const oneDayAgo = now - 86400;

  const query = `
    {
      conversionReport(
        purchaseTimeStart: ${oneDayAgo}
        purchaseTimeEnd: ${now}
        limit: 50
      ) {
        nodes {
          conversionId
         conversionStatus
          totalCommission
          orders {
            orderId
            items {
              itemName
              itemPrice
              itemTotalCommission
            }
          }
        }
      }
    }
  `;

  const payload = JSON.stringify({ query });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHash("sha256")
    .update(`${APP_ID}${timestamp}${payload}${SECRET}`)
    .digest("hex");

  const res = await fetch("https://open-api.affiliate.shopee.com.br/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `SHA256 Credential=${APP_ID}, Timestamp=${timestamp}, Signature=${signature}`,
    },
    body: payload,
  });

  const data = await res.json();
  if (data.errors) {
    throw new Error(JSON.stringify(data.errors));
  }
  return data?.data?.conversionReport?.nodes || [];
}

async function main() {
  const seen = loadSeenIds();
  const conversions = await fetchRecentConversions();
  let newCount = 0;

  for (const conv of conversions) {
    const id = String(conv.conversionId || "");
    if (!id || seen.has(id)) continue;

    seen.add(id);
    newCount++;

    const firstOrder = conv.orders?.[0];
    const firstItem = firstOrder?.items?.[0];
    const itemName = firstItem?.itemName || "Produto Shopee";
    const price = Number(firstItem?.itemPrice || 0).toFixed(2);
    const comm = Number(conv.totalCommission || firstItem?.itemTotalCommission || 0).toFixed(2);

    const msg = [
      "🛒 <b>Nova venda na Shopee!</b>",
      "",
      `<b>Produto:</b> ${itemName}`,
      `<b>Valor:</b> R$ ${price}`,
      `<b>Comissão est.:</b> R$ ${comm}`,
      `<b>Status:</b> ${conv.conversionStatus || "Pendente"}`,
    ].join("\n");

    await sendTelegram(msg);
  }

  saveSeenIds(seen);
  console.log(`Verificação concluída. Novas vendas notificadas: ${newCount}`);
}

main().catch((err) => {
  console.error("Erro no monitor Shopee:", err);
  process.exit(1);
});
