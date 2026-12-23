import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const repo = (process.env.GITHUB_REPO || "").trim(); // ex: usuario/meu-radar
  const branch = (process.env.GITHUB_BRANCH || "main").trim();

  if (!token || !repo) {
    return NextResponse.json(
      { error: "Configure GITHUB_TOKEN e GITHUB_REPO na Vercel para salvar agendamentos no GitHub." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const item = {
    id: crypto.randomUUID(),
    productName: String(body.productName || "Produto Shopee"),
    format: String(body.format || "POV"),
    caption: String(body.caption || ""),
    offerLink: String(body.offerLink || ""),
    scheduledAt: String(body.scheduledAt || ""),
    notified: false,
  };

  if (!item.scheduledAt) {
    return NextResponse.json({ error: "scheduledAt obrigatório." }, { status: 400 });
  }

  const apiUrl = `https://api.github.com/repos/${repo}/contents/schedules.json`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };

  const currentRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers, cache: "no-store" });
  const currentJson = currentRes.ok ? await currentRes.json() : null;
  const currentList = currentJson?.content
    ? JSON.parse(Buffer.from(currentJson.content, "base64").toString("utf8"))
    : [];

  currentList.push(item);

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `feat: schedule ${item.scheduledAt}`,
      content: Buffer.from(JSON.stringify(currentList, null, 2) + "\n", "utf8").toString("base64"),
      branch,
      ...(currentJson?.sha ? { sha: currentJson.sha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errText = await putRes.text();
    return NextResponse.json({ error: errText }, { status: 502 });
  }

  return NextResponse.json({ ok: true, item });
}