import crypto from "crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const keyword = (searchParams.get("q") || "").trim();
  const sortType = Number(searchParams.get("sort") || "2"); // 2 = maior comissão/relevância
  const limit = Math.min(Math.max(Number(searchParams.get("limit") || "20"), 1), 40);

  const APP_ID = (process.env.SHOPEE_APP_ID || "").trim();
  const SECRET = (process.env.SHOPEE_APP_SECRET || process.env.SHOPEE_SECRET || "").trim();

  if (!APP_ID || !SECRET) {
    return NextResponse.json(
      { error: "Configure SHOPEE_APP_ID e SHOPEE_APP_SECRET no ambiente." },
      { status: 500 }
    );
  }

  try {
    const safeKeyword = keyword.replace(/"/g, '\\"');
    const query = `
      {
        productOfferV2(
          ${safeKeyword ? `keyword: "${safeKeyword}"` : ""}
          sortType: ${Number.isFinite(sortType) ? sortType : 2}
          page: 1
          limit: ${limit}
        ) {
          nodes {
            itemId
            productName
            imageUrl
            priceMin
            priceMax
            commissionRate
            commission
            sales
            offerLink
            productLink
            shopName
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
      cache: "no-store",
    });

    const data = await res.json();
    if (data.errors) {
      return NextResponse.json({ error: data.errors }, { status: 502 });
    }

    const nodes = data?.data?.productOfferV2?.nodes || [];
    const products = nodes.map((item: any) => {
      const rateRaw = Number(item.commissionRate || 0);
      const commissionRate = rateRaw > 1 ? rateRaw : rateRaw * 100;
      const price = Number(item.priceMin || item.priceMax || 0);
      const commissionValue = Number(item.commission || (price * commissionRate) / 100 || 0);

      return {
        itemId: String(item.itemId || ""),
        productName: item.productName || "Produto Shopee",
        imageUrl: item.imageUrl || "",
        price,
        commissionRate,
        commissionValue,
        sales: Number(item.sales || 0),
        offerLink: item.offerLink || item.productLink || "",
        shopName: item.shopName || "Loja Shopee",
      };
    });

    return NextResponse.json({ count: products.length, products });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erro ao consultar produtos da Shopee" },
      { status: 500 }
    );
  }
}