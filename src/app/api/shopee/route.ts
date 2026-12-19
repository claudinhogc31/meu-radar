import crypto from "crypto";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const daysParam = Number(searchParams.get("days") || "7");
  const days = [1, 7, 30].includes(daysParam) ? daysParam : 7;

  const APP_ID = (process.env.SHOPEE_APP_ID || "").trim();
  const SECRET = (process.env.SHOPEE_APP_SECRET || process.env.SHOPEE_SECRET || "").trim();

  if (!APP_ID || !SECRET) {
    return NextResponse.json(
      { error: "Configure SHOPEE_APP_ID e SHOPEE_APP_SECRET no arquivo .env" },
      { status: 500 }
    );
  }

  try {
    const now = Math.floor(Date.now() / 1000);
    const start = now - days * 86400;

    const query = `
      {
        conversionReport(
          purchaseTimeStart: ${start}
          purchaseTimeEnd: ${now}
          limit: 100
        ) {
          nodes {
            conversionId
            conversionStatus
            totalCommission
            purchaseTime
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
      cache: "no-store",
    });

    const data = await res.json();
    if (data.errors) {
      return NextResponse.json({ error: data.errors }, { status: 502 });
    }

    const nodes = data?.data?.conversionReport?.nodes || [];
    const sales = nodes.map((conv: any) => {
      const firstItem = conv.orders?.[0]?.items?.[0];
      return {
        id: String(conv.conversionId || ""),
        status: conv.conversionStatus || "PENDING",
        commission: Number(conv.totalCommission || firstItem?.itemTotalCommission || 0),
        price: Number(firstItem?.itemPrice || 0),
        itemName: firstItem?.itemName || "Produto Shopee",
        purchaseTime: conv.purchaseTime ? Number(conv.purchaseTime) * 1000 : null,
      };
    });

    const totalCommission = sales.reduce((acc: number, s: any) => acc + s.commission, 0);
    const totalSalesValue = sales.reduce((acc: number, s: any) => acc + s.price, 0);

    return NextResponse.json({
      days,
      count: sales.length,
      totalCommission,
      totalSalesValue,
      sales,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erro ao consultar a API da Shopee" },
      { status: 500 }
    );
  }
}
