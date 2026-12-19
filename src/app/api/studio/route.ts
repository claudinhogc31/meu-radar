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