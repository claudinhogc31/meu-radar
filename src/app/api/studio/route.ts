import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const body = await request.json();
  const { productName, price, commissionRate, format = "POV", duration = "15s" } = body || {};

  if (!productName) {
    return NextResponse.json({ error: "Produto obrigatório." }, { status: 400 });
  }

  const fallback = {
    hook: `Você não vai acreditar que esse ${productName} custa só R$ ${Number(price || 0).toFixed(2)}.`,
    script: `Formato ${format} (${duration}): mostre o produto em uso logo nos 2 primeiros segundos, destaque o benefício principal e feche com chamada para o link da bio/Shopee Video.`,
    videoPrompt: `Vertical 9:16 UGC video, ${format} style, natural lighting, crisp product shots of ${productName}, fast cuts, realistic smartphone camera feel, no text overlays.`,
    caption: `${productName} com ótimo custo-benefício na Shopee. #achadinhosshopee #shopeebrasil #ugc`,
    compliance: {
      status: "approved" as "approved" | "warning" | "blocked",
      score: 92,
      alerts: [] as string[],
      suggestion: "Se for peça de vestuário (bermuda, short, moda praia), mostre o produto em superfície plana ou com enquadramento amplo nos 3 primeiros segundos para evitar falso positivo.",
    },
  };
  
  if (!apiKey) {
    return NextResponse.json({ ...fallback, source: "template" });
  }

  try {
    const prompt = `Crie um roteiro curto de Shopee Video em português do Brasil para o produto:
- Nome: ${productName}
- Preço: R$ ${Number(price || 0).toFixed(2)}
- Comissão: ${Number(commissionRate || 0).toFixed(1)}%
- Formato: ${format}
- Duração: ${duration}
Além do roteiro, atue como um Verificador de Conformidade do Shopee Vídeos para evitar banimentos e falsos positivos:
1. Roupas/bermudas/shorts/moda praia: alerte se houver risco de falso positivo de nudez/excesso de pele no enquadramento.
2. Links externos/redes sociais: proibido citar WhatsApp, Instagram, Telegram, site externo ou "chama no direct".
3. Promessas/alegações: evite "garantido", "milagroso", "cura", "emagrece rápido" ou preço enganoso.
4. Marcas/direitos autorais: evite afirmar falsamente que é original de grife sem comprovação.
5. Spam: não exagere nas hashtags (máximo 5 hashtags relevantes).

Responda APENAS com um JSON válido neste formato exato:
{
  "hook": "gancho curto de até 2 frases",
  "script": "roteiro objetivo para gravar",
  "videoPrompt": "prompt em inglês para vídeo vertical 9:16",
  "caption": "legenda curta com até 5 hashtags",
  "compliance": {
    "status": "approved" | "warning" | "blocked",
    "score": 0 a 100,
    "alerts": ["lista curta de alertas se houver, ou array vazio"],
    "suggestion": "dica prática para deixar o vídeo 100% seguro nas diretrizes"
  }
}

Responda APENAS em JSON válido com as chaves: hook, script, videoPrompt, caption.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json({ ...fallback, source: "template" });
    }

    const parsed = JSON.parse(rawText);
    return NextResponse.json({
      hook: parsed.hook || fallback.hook,
      script: parsed.script || fallback.script,
      videoPrompt: parsed.videoPrompt || fallback.videoPrompt,
      caption: parsed.caption || fallback.caption,
      source: "gemini",
    });
  } catch {
    return NextResponse.json({ ...fallback, source: "template" });
  }
}