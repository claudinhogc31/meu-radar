import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Configure GEMINI_API_KEY no .env e nas variáveis de ambiente da Vercel." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const { productName, price, rating, sales, format } = body;

    if (!productName) {
      return NextResponse.json({ error: "Produto não informado." }, { status: 400 });
    }

    const prompt = `
Você é um especialista em vídeos curtos virais (Shopee Vídeo e Instagram Reels) para afiliados no Brasil.
Crie um pacote criativo pronto para o seguinte produto:
- Produto: ${productName}
- Preço: R$ ${Number(price || 0).toFixed(2)}
- Avaliação: ${Number(rating || 0).toFixed(1)} estrelas
- Vendas: ${Number(sales || 0)}
- Formato desejado: ${format || "POV"}

Entregue em português do Brasil, de forma direta e pronta para copiar, seguindo exatamente esta estrutura:

1. GANCHO (primeiros 2 segundos):
(uma frase forte para prender atenção)

2. ROTEIRO 1 — ${format || "POV"} (8 a 12s):
(cenas rápidas + fala natural)

3. ROTEIRO 2 — CURIOSIDADE / PROBLEMA-SOLUÇÃO (8 a 12s):
(cenas rápidas + fala natural)

4. ROTEIRO 3 — PROVA SOCIAL (8 a 12s):
(focado na avaliação e no preço)

5. PROMPT PARA GERAR VÍDEO/IMAGEM COM IA (9:16 realista):
(prompt descritivo em inglês ou português para ferramentas de vídeo IA)

6. LEGENDA + CTA + HASHTAGS:
(legenda curta com chamada para comentar EU QUERO e 5 hashtags)
`.trim();

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.8 },
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: "Falha ao gerar com Gemini.", details: data },
        { status: 502 }
      );
    }

    const text =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "Não foi possível gerar o conteúdo. Tente novamente.";

    return NextResponse.json({ result: text });
  } catch (err) {
    return NextResponse.json(
      { error: "Erro interno ao gerar roteiro com IA.", message: String(err) },
      { status: 500 }
    );
  }
}