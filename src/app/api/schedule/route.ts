import { NextResponse } from "next/server";

type ScheduleItem = {
  id: string;
  productName: string;
  format: string;
  caption: string;
  hashtags?: string;
  offerLink: string;
  commission?: number;
  scheduledAt: string;
  notified: boolean;
  notifiedAt?: string;
};

function getGitHubConfig() {
  const token = (process.env.GITHUB_TOKEN || "").trim();
  const repo = (process.env.GITHUB_REPO || "").trim(); // ex: claudinhogc31/meu-radar
  const branch = (process.env.GITHUB_BRANCH || "main").trim();
  return { token, repo, branch };
}

async function readSchedules(token: string, repo: string, branch: string) {
  const apiUrl = `https://api.github.com/repos/${repo}/contents/schedules.json`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "Content-Type": "application/json",
  };

  const currentRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
    headers,
    cache: "no-store",
  });
  const currentJson = currentRes.ok ? await currentRes.json() : null;
  const list: ScheduleItem[] = currentJson?.content
    ? JSON.parse(Buffer.from(currentJson.content, "base64").toString("utf8"))
    : [];

  return { apiUrl, headers, sha: currentJson?.sha as string | undefined, list };
}

export async function GET() {
  const { token, repo, branch } = getGitHubConfig();
  if (!token || !repo) {
    return NextResponse.json(
      { error: "Configure GITHUB_TOKEN e GITHUB_REPO na Vercel." },
      { status: 500 }
    );
  }

  try {
    const { list } = await readSchedules(token, repo, branch);
    const sorted = [...list].sort(
      (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
    );
    return NextResponse.json({ ok: true, items: sorted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao ler schedules.json" },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  const { token, repo, branch } = getGitHubConfig();
  if (!token || !repo) {
    return NextResponse.json(
      { error: "Configure GITHUB_TOKEN e GITHUB_REPO na Vercel para salvar agendamentos no GitHub." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const item: ScheduleItem = {
    id: crypto.randomUUID(),
    productName: String(body.productName || body.productTitle || "Produto Shopee"),
    format: String(body.format || "POV"),
    caption: String(body.caption || ""),
    hashtags: String(body.hashtags || "#achadinhos #shopeevideo #achadinhosshopee"),
    offerLink: String(body.offerLink || body.affiliateUrl || ""),
    commission: Number(body.commission || 0),
    scheduledAt: String(body.scheduledAt || ""),
    notified: false,
  };

  if (!item.scheduledAt) {
    return NextResponse.json({ error: "scheduledAt obrigatório." }, { status: 400 });
  }

  const { apiUrl, headers, sha, list } = await readSchedules(token, repo, branch);
  list.push(item);

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `feat: schedule ${item.scheduledAt}`,
      content: Buffer.from(JSON.stringify(list, null, 2) + "\n", "utf8").toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    return NextResponse.json({ error: await putRes.text() }, { status: 502 });
  }

  return NextResponse.json({ ok: true, item });
}

export async function DELETE(request: Request) {
  const { token, repo, branch } = getGitHubConfig();
  if (!token || !repo) {
    return NextResponse.json(
      { error: "Configure GITHUB_TOKEN e GITHUB_REPO na Vercel." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Parâmetro id obrigatório." }, { status: 400 });
  }

  const { apiUrl, headers, sha, list } = await readSchedules(token, repo, branch);
  const updated = list.filter((item) => item.id !== id);

  if (updated.length === list.length) {
    return NextResponse.json({ error: "Agendamento não encontrado." }, { status: 404 });
  }

  const putRes = await fetch(apiUrl, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      message: `chore: cancel schedule ${id}`,
      content: Buffer.from(JSON.stringify(updated, null, 2) + "\n", "utf8").toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!putRes.ok) {
    return NextResponse.json({ error: await putRes.text() }, { status: 502 });
  }

  return NextResponse.json({ ok: true, removedId: id });
}