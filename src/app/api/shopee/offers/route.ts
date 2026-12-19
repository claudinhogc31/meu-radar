import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const SHOPEE_GRAPHQL_URL = "https://open-api.affiliate.shopee.com.br/graphql";

function signRequest(appId: string, secret: string, payload: string, timestamp: number) {
  const factor = `${appId}${timestamp}${payload}${secret}`;
  return crypto.createHash("sha256").update(factor).digest("hex");
}

export async function POST(req: NextRequest) {
  const appId = process.env.SHOPEE_APP_ID;
  const secret = process.env.SHOPEE_APP_SECRET;

  if (!appId || !secret) {
    return NextResponse.json(
      { error: "Configure SHOPEE_APP_ID e SHOPEE_APP_SECRET nas variáveis de ambiente." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const keyword = typeof body.keyword === "string" ? body.keyword.trim() : "";
    const page = Number(body.page) > 0 ? Number(body.page) : 1;
    const limit = Math.min(Math.max(Number(body.limit) || 20, 1), 50);

    const query = `
      query ProductOfferQuery($page: Int, $limit: Int, $keyword: String, $sortType: Int) {
        productOfferV2(page: $page, limit: $limit, keyword: $keyword, sortType: $sortType) {
          nodes {
            itemId
            productName
            priceMin
            commissionRate
            commission
            sales
            ratingStar
            imageUrl
            offerLink
            productLink
            shopName
          }
        }
      }
    `;

    const variables = {
      page,
      limit,
      keyword: keyword || undefined,
      sortType: 2,
    };

    const payload = JSON.stringify({ query, variables });

    let response: Response | null = null;
    let data: any = null;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const timestamp = Math.floor(Date.now() / 1000);
        const signature = signRequest(appId, secret, payload, timestamp);

        response = await fetch(SHOPEE_GRAPHQL_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`,
          },
          body: payload,
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });

        data = await response.json();
        if (response.ok && !data?.errors) break;
      } catch {
        if (attempt === 2) {
          throw new Error("Tempo limite excedido ao consultar a API da Shopee.");
        }
      }
    }

    if (!response || !response.ok || data?.errors) {
      return NextResponse.json(
        { error: "Falha ao consultar a API da Shopee", details: data?.errors ?? data },
        { status: 502 }
      );
    }

    const rawNodes = data?.data?.productOfferV2?.nodes ?? [];

    const items = rawNodes.map((node: Record<string, unknown>) => {
      const price = Number(node.priceMin ?? 0);
      const commissionRate = Number(node.commissionRate ?? 0);
      const commission =
        node.commission !== undefined
          ? Number(node.commission)
          : Number(((price * commissionRate) / 100).toFixed(2));
      const sales = Number(node.sales ?? 0);
      const rating = Number(node.ratingStar ?? 0);

      const opportunityScore = Number(
        (commission * 1.4 + commissionRate * 2 + Math.log10(sales + 1) * 8 + rating * 3).toFixed(1)
      );

      return {
        itemId: String(node.itemId ?? ""),
        productName: String(node.productName ?? "Produto sem nome"),
        shopName: String(node.shopName ?? "Loja Shopee"),
        price,
        commissionRate,
        commission,
        sales,
        rating,
        imageUrl: String(node.imageUrl ?? ""),
        offerLink: String(node.offerLink ?? node.productLink ?? ""),
        opportunityScore,
      };
    });

    items.sort(
      (a: { opportunityScore: number }, b: { opportunityScore: number }) =>
        b.opportunityScore - a.opportunityScore
    );

    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: "Erro interno na rota da Shopee", message: String(err) },
      { status: 500 }
    );
  }
}