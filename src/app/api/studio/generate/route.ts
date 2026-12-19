import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY não configurada no ambiente (verifique .env e Vercel Production)." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const productName = typeof body.productName === "string" ? body.productName.trim() : "";
    const price = Number(body.price || 0);
    const rating = Number(body.rating || 0);
    const sales = Number(body.sales || 0);
    const format = typeof body.format === "string" ? body.format : "POV";

    if (!productName) {
      return NextResponse.json({ error: "Produto não informado." }, { status: 400 });
    }

    const prompt = `
Você é um especialista em vídeos curtos virais (Shopee Vídeo e Instagram Reels) para afiliados no Brasil.
Crie um pacote criativo pronto para o seguinte produto:
- Produto: ${productName}
- Preço: R$ ${price.toFixed(2)}
- Avaliação: ${rating.toFixed(1)} estrelas
- Vendas: ${sales}
- Formato desejado: ${format}

Entregue em português do Brasil, de forma direta e pronta para copiar, seguindo exatamente esta estrutura:

1. GANCHO (primeiros 2 segundos):
2. ROTEIRO 1 — ${format} (8 a 12s):
3. ROTEIRO 2 — CURIOSIDADE / PROBLEMA-SOLUÇÃO (8 a 12s):
4. ROTEIRO 3 — PROVA SOCIAL (8 a 12s):
5. PROMPT PARA GERAR VÍDEO/IMAGEM COM IA (9:16 realista):
6. LEGENDA + CTA + HASHTAGS:
`.trim();

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.8 },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      }
    );

    const rawText = await response.text();
    let data: Record<string, unknown> = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { rawText };
    }

    if (!response.ok) {
      const apiError =
        (data?.error as { message?: string } | undefined)?.message ||
        `Gemini retornou HTTP ${response.status}`;
      return NextResponse.json(
        { error: `Falha no Gemini: ${apiError}`, status: response.status },
        { status: 502 }
      );
    }

    const candidates = data?.candidates as
      | Array<{ content?: { parts?: Array<{ text?: string }> } }>
      | undefined;
    const text = candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!text) {
      return NextResponse.json(
        { error: "Gemini respondeu sem texto (possível bloqueio de segurança ou filtro)." },
        { status: 502 }
      );
    }

    return NextResponse.json({ result: text });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return NextResponse.json(
      {
        error: isTimeout
          ? "Tempo esgotado ao aguardar o Gemini (20s). Tente novamente."
          : `Erro ao chamar a IA: ${err instanceof Error ? err.message : String(err)}`,
      },
      { status: 504 }
    );
  }
}