"use client";

import { useEffect, useMemo, useState } from "react";

type OfferItem = {
  itemId: string;
  productName: string;
  shopName: string;
  price: number;
  commissionRate: number;
  commission: number;
  sales: number;
  rating: number;
  imageUrl: string;
  offerLink: string;
  opportunityScore: number;
};

type SavedAd = {
  id: string;
  advertiser: string;
  copy: string;
  url: string;
  daysActive: string;
};

type TabKey = "radar" | "ads" | "studio" | "favoritos";
type SortKey = "score" | "commission" | "rate" | "sales" | "competition";

const QUICK_NICHES = [
  "organizador",
  "achadinhos casa",
  "beleza skincare",
  "fone bluetooth",
  "área externa",
  "cozinha prática",
  "prata 925",
];

const META_SPY_TERMS = [
  { label: 'Comenta "EU QUERO"', query: "comenta eu quero shopee" },
  { label: "Achadinhos Shopee", query: "achadinhos shopee" },
  { label: "Grupo de Achadinhos", query: "grupo de achadinhos whatsapp" },
  { label: "Link na Bio", query: "link na bio shopee" },
  { label: "Oferta Relâmpago", query: "oferta relampago shopee" },
  { label: "Casa & Cozinha", query: "achadinho cozinha shopee" },
];

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function getCompetitionBadge(sales: number) {
  if (sales < 500) {
    return {
      label: "Baixa concorrência",
      cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    };
  }
  if (sales < 3000) {
    return {
      label: "Concorrência média",
      cls: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    };
  }
  return {
    label: "Produto disputado",
    cls: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
}

function extractSection(text: string, startPattern: RegExp, endPattern?: RegExp) {
  const startMatch = text.match(startPattern);
  if (!startMatch || startMatch.index === undefined) return "";
  const afterStart = text.slice(startMatch.index + startMatch[0].length).trim();
  if (!endPattern) return afterStart.trim();
  const endMatch = afterStart.match(endPattern);
  if (!endMatch || endMatch.index === undefined) return afterStart.trim();
  return afterStart.slice(0, endMatch.index).trim();
}

export default function MeuRadarPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("radar");
  const [keyword, setKeyword] = useState("");
  const [minCommission, setMinCommission] = useState(0);
  const [minCommissionRate, setMinCommissionRate] = useState(0);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(0);
  const [minRating, setMinRating] = useState(0);
  const [onlyLowCompetition, setOnlyLowCompetition] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("score");
  const [items, setItems] = useState<OfferItem[]>([]);
  const [favorites, setFavorites] = useState<OfferItem[]>([]);

  const [savedAds, setSavedAds] = useState<SavedAd[]>([]);
  const [adAdvertiser, setAdAdvertiser] = useState("");
  const [adCopy, setAdCopy] = useState("");
  const [adUrl, setAdUrl] = useState("");
  const [adDays, setAdDays] = useState("");

  const [selectedForStudio, setSelectedForStudio] = useState<OfferItem | null>(null);
  const [studioFormat, setStudioFormat] = useState("POV");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState("");
  const [aiError, setAiError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("meu_radar_favoritos");
      if (saved) setFavorites(JSON.parse(saved));
    } catch {
      // ignora erro de leitura no localStorage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("meu_radar_favoritos", JSON.stringify(favorites));
    } catch {
      // ignora erro de escrita no localStorage
    }
  }, [favorites]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("meu_radar_saved_ads");
      if (raw) setSavedAds(JSON.parse(raw));
    } catch {
      // ignora erro de leitura
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("meu_radar_saved_ads", JSON.stringify(savedAds));
    } catch {
      // ignora erro de escrita
    }
  }, [savedAds]);

  function handleSaveAd(e: React.FormEvent) {
    e.preventDefault();
    if (!adAdvertiser.trim() && !adCopy.trim()) return;
    setSavedAds((prev) => [
      {
        id: String(Date.now()),
        advertiser: adAdvertiser.trim() || "Anunciante",
        copy: adCopy.trim(),
        url: adUrl.trim(),
        daysActive: adDays.trim() || "0",
      },
      ...prev,
    ]);
    setAdAdvertiser("");
    setAdCopy("");
    setAdUrl("");
    setAdDays("");
  }

  function removeSavedAd(id: string) {
    setSavedAds((prev) => prev.filter((a) => a.id !== id));
  }

  function handleExportBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      favorites,
      savedAds,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `meuradar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (Array.isArray(parsed.favorites)) setFavorites(parsed.favorites);
        if (Array.isArray(parsed.savedAds)) setSavedAds(parsed.savedAds);
        alert("Backup restaurado com sucesso!");
      } catch {
        alert("Arquivo de backup inválido.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  async function runSearch(searchTerm: string) {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/shopee/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: searchTerm, limit: 40 }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Não foi possível consultar a API da Shopee.");
        return;
      }

      const safeItems: OfferItem[] = Array.isArray(data?.items) ? data.items : [];
      setItems(safeItems);
    } catch {
      setError("Erro de rede ao consultar a rota local. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    runSearch(keyword);
  }

  function handleQuickNiche(niche: string) {
    setKeyword(niche);
    runSearch(niche);
  }

  function clearFilters() {
    setMinCommission(0);
    setMinCommissionRate(0);
    setMinPrice(0);
    setMaxPrice(0);
    setMinRating(0);
    setOnlyLowCompetition(false);
    setSortBy("score");
  }

  function toggleFavorite(item: OfferItem) {
    setFavorites((prev) => {
      const exists = prev.some((f) => f.itemId === item.itemId);
      return exists ? prev.filter((f) => f.itemId !== item.itemId) : [item, ...prev];
    });
  }

  function isFavorite(itemId: string) {
    return favorites.some((f) => f.itemId === itemId);
  }

  function buildMetaAdsUrl(name: string) {
    const q = encodeURIComponent(name.split(" ").slice(0, 4).join(" "));
    return `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${q}&search_type=keyword_unordered`;
  }

  function copyText(text: string, key: string) {
    if (typeof navigator !== "undefined" && navigator.clipboard && text) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  function buildWhatsAppCopy(item: OfferItem) {
    return `ACHADINHO NA SHOPEE!\n\n${item.productName}\nPor apenas: ${formatBRL(item.price)}\nAvaliacao: ${Number(item.rating || 0).toFixed(1)} estrelas (${Number(item.sales || 0)} vendidos)\n\nConfira aqui:\n${item.offerLink}`;
  }

  function buildReelsCopy(item: OfferItem) {
    return `Achei isso na Shopee por ${formatBRL(item.price)} e precisei compartilhar!\n\n${item.productName}\nNota ${Number(item.rating || 0).toFixed(1)} estrelas.\n\nComenta "EU QUERO" que te mando o link agora!\n\n#achadinhosshopee #shopee #achadinhos #dicas`;
  }

  function generateStudioScript(item: OfferItem, format: string) {
    const scripts: Record<string, string> = {
      POV: `Vídeo UGC realista (8s, 9:16, público brasileiro). Formato POV: mãos abrindo e mostrando "${item.productName}" em uso real. Gancho nos primeiros 2 segundos: "Achei isso na Shopee por ${formatBRL(item.price)} e não achei que ia valer tanto". Destaque nota ${Number(item.rating || 0).toFixed(1)}★ e finalize com: "Comenta EU QUERO que te mando o link".`,
      "Hands-on": `Vídeo UGC 8s, 9:16. Close no produto "${item.productName}" sobre mesa iluminada, demonstrando o principal diferencial em 3 takes rápidos. Narração natural brasileira citando o preço de ${formatBRL(item.price)} e chamando para clicar no link ou comentar EU QUERO.`,
      "Selfie frontal": `Vídeo UGC 8s, 9:16. Criador em ambiente cotidiano falando para a câmera: "Parei de procurar porque achei ${item.productName} por ${formatBRL(item.price)} na Shopee". Mostra o produto em 2s e chama para comentar EU QUERO.`,
      Provador: `Vídeo UGC 8s, 9:16. Enquadramento de corpo/meio corpo testando "${item.productName}" em luz natural. Texto na tela: "Achadinho Shopee · ${formatBRL(item.price)}". CTA: "Comenta EU QUERO".`,
    };
    return scripts[format] || scripts.POV;
  }

  async function handleGenerateWithAI() {
    if (!selectedForStudio) return;
    setAiLoading(true);
    setAiError(null);

    try {
      const res = await fetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: selectedForStudio.productName,
          price: selectedForStudio.price,
          rating: selectedForStudio.rating,
          sales: selectedForStudio.sales,
          format: studioFormat,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(data?.error || `Erro HTTP ${res.status} ao gerar roteiros com IA.`);
        return;
      }

      setAiResult(data.result || "");
    } catch (err) {
      const detail = err instanceof Error ? err.message : "falha desconhecida";
      setAiError(`Falha na requisição para /api/studio/generate (${detail}).`);
    } finally {
      setAiLoading(false);
    }
  }

  const parsedAi = useMemo(() => {
    if (!aiResult) return { hook: "", prompt: "", caption: "" };
    const hook = extractSection(aiResult, /1\.\s*GANCHO[^\n]*:/i, /2\.\s*ROTEIRO/i);
    const prompt = extractSection(
      aiResult,
      /5\.\s*PROMPT[^\n]*:/i,
      /6\.\s*LEGENDA/i
    );
    const caption = extractSection(aiResult, /6\.\s*LEGENDA[^\n]*:/i);
    return { hook, prompt, caption };
  }, [aiResult]);

  const displayedItems = useMemo(() => {
    const base = activeTab === "favoritos" ? favorites : items;
    const filtered = base.filter((i) => {
      const price = Number(i.price || 0);
      const comm = Number(i.commission || 0);
      const rate = Number(i.commissionRate || 0);
      const rating = Number(i.rating || 0);
      const sales = Number(i.sales || 0);

      if (onlyLowCompetition && sales >= 500) return false;
      if (comm < minCommission) return false;
      if (rate < minCommissionRate) return false;
      if (minPrice > 0 && price < minPrice) return false;
      if (maxPrice > 0 && price > maxPrice) return false;
      if (rating < minRating) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "competition") return Number(a.sales || 0) - Number(b.sales || 0);
      if (sortBy === "commission") return Number(b.commission || 0) - Number(a.commission || 0);
      if (sortBy === "rate") return Number(b.commissionRate || 0) - Number(a.commissionRate || 0);
      if (sortBy === "sales") return Number(b.sales || 0) - Number(a.sales || 0);
      return Number(b.opportunityScore || 0) - Number(a.opportunityScore || 0);
    });
  }, [
    activeTab,
    favorites,
    items,
    onlyLowCompetition,
    minCommission,
    minCommissionRate,
    minPrice,
    maxPrice,
    minRating,
    sortBy,
  ]);

  const stats = useMemo(() => {
    const list = displayedItems;
    const avgCommission = list.length
      ? list.reduce((acc, i) => acc + Number(i.commission || 0), 0) / list.length
      : 0;
    const topScore = list.length
      ? Math.max(...list.map((i) => Number(i.opportunityScore || 0)))
      : 0;
    return { total: list.length, avgCommission, topScore };
  }, [displayedItems]);

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-[#0f0f13] border-b md:border-b-0 md:border-r border-zinc-800/80 p-5 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 p-[1.5px] shadow-lg shadow-orange-500/20">
              <div className="w-full h-full rounded-[10px] bg-[#0f0f13] flex items-center justify-center">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="w-5 h-5 text-orange-400"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" className="opacity-35" />
                  <circle cx="12" cy="12" r="5" className="opacity-65" />
                  <path d="M12 12L18.5 5.5" />
                  <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
                </svg>
              </div>
            </div>
            <div>
              <div className="font-bold tracking-tight leading-none text-zinc-100">MeuRadar</div>
              <div className="text-[11px] text-zinc-400 mt-1">Suite Shopee Afiliados</div>
            </div>
          </div>

          <nav className="grid grid-cols-2 md:grid-cols-1 gap-1.5">
            {[
              { id: "radar", label: "Radar", desc: "Produtos & Score" },
              { id: "ads", label: "Ads", desc: "Biblioteca Meta" },
              { id: "studio", label: "Studio", desc: "Roteiros UGC" },
              { id: "favoritos", label: `Favoritos (${favorites.length})`, desc: "Salvos" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as TabKey)}
                className={`text-left px-3 py-2.5 rounded-xl transition border cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-orange-500/15 border-orange-500/40 text-orange-300"
                    : "bg-transparent border-transparent text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
                }`}
              >
                <div className="text-sm font-semibold">{tab.label}</div>
                <div className="text-[11px] opacity-75 hidden md:block">{tab.desc}</div>
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-2 border-t border-zinc-800/80 pt-4">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500">
            Backup (PC ↔ iPhone)
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="flex-1 text-[11px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg py-1.5 px-2 cursor-pointer"
            >
              Exportar
            </button>
            <label className="flex-1 text-center text-[11px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg py-1.5 px-2 cursor-pointer">
              Importar
              <input
                type="file"
                accept="application/json"
                onChange={handleImportBackup}
                className="hidden"
              />
            </label>
          </div>
          <div className="hidden md:block text-[11px] text-zinc-500 pt-1">
            Conectado à sua API Shopee. Sem mensalidade.
          </div>
        </div>
      </aside>

      {/* Conteúdo principal */}
      <main className="flex-1 p-5 md:p-8 max-w-7xl w-full mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
              {activeTab === "radar" && "1 · Radar de Oportunidades"}
              {activeTab === "ads" && "2 · Espionagem de Anúncios"}
              {activeTab === "studio" && "3 · Studio de Roteiros UGC"}
              {activeTab === "favoritos" && "Produtos Salvos"}
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              {activeTab === "radar" && "Filtre achados de alta comissão e menor concorrência, copie o link e a copy em 1 clique."}
              {activeTab === "ads" && "Abra a Biblioteca de Anúncios da Meta direto com as palavras do produto."}
              {activeTab === "studio" && "Gere roteiros com IA, veja a prévia 9:16 estilo Shopee Vídeo e copie por bloco."}
              {activeTab === "favoritos" && "Lista local dos produtos que você marcou para monitorar e postar."}
            </p>
          </div>
        </header>

        {/* KPIs topo */}
        {(activeTab === "radar" || activeTab === "favoritos") && (
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">Produtos na tela</div>
              <div className="text-2xl font-bold mt-1">{stats.total}</div>
            </div>
            <div className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">Comissão média</div>
              <div className="text-2xl font-bold mt-1 text-emerald-400">
                {formatBRL(stats.avgCommission)}
              </div>
            </div>
            <div className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-4">
              <div className="text-xs text-zinc-400">Maior nota de oportunidade</div>
              <div className="text-2xl font-bold mt-1 text-amber-300">
                {stats.topScore.toFixed(1)}
              </div>
            </div>
          </section>
        )}

        {/* Busca + Atalhos + Filtros avançados */}
        {activeTab === "radar" && (
          <section className="bg-[#121217] border border-zinc-800/80 p-4 rounded-2xl space-y-4">
            <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Buscar nicho ou produto (ex: prata 925, área externa, organizador)"
                className="md:col-span-7 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="md:col-span-3 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              >
                <option value="score">Ordenar: Maior Score</option>
                <option value="competition">Ordenar: Menor concorrência</option>
                <option value="commission">Ordenar: Maior Comissão (R$)</option>
                <option value="rate">Ordenar: Maior Comissão (%)</option>
                <option value="sales">Ordenar: Mais Vendidos</option>
              </select>
              <button
                type="submit"
                disabled={loading}
                className="md:col-span-2 bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-zinc-950 font-semibold rounded-xl px-4 py-2.5 text-sm transition cursor-pointer"
              >
                {loading ? "Buscando..." : "Escanear"}
              </button>
            </form>

            {/* Atalhos rápidos de nicho + toggle baixa concorrência */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-zinc-400 mr-1">Nichos rápidos:</span>
              {QUICK_NICHES.map((niche) => (
                <button
                  key={niche}
                  type="button"
                  onClick={() => handleQuickNiche(niche)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 hover:border-orange-500/50 hover:text-orange-300 transition cursor-pointer"
                >
                  {niche}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setOnlyLowCompetition((prev) => !prev)}
                className={`text-[11px] px-3 py-1 rounded-full border transition cursor-pointer ml-auto ${
                  onlyLowCompetition
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 font-semibold"
                    : "bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-emerald-500/40"
                }`}
              >
                {onlyLowCompetition ? "✓ Só baixa concorrência (<500)" : "Só baixa concorrência"}
              </button>
            </div>

            {/* Filtros de elite */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-zinc-800/70">
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Preço mín.</span>
                <input
                  type="number"
                  min={0}
                  value={minPrice || ""}
                  onChange={(e) => setMinPrice(Number(e.target.value) || 0)}
                  placeholder="R$ 0"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-orange-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Preço máx.</span>
                <input
                  type="number"
                  min={0}
                  value={maxPrice || ""}
                  onChange={(e) => setMaxPrice(Number(e.target.value) || 0)}
                  placeholder="Sem limite"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-orange-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Comissão mín.</span>
                <input
                  type="number"
                  min={0}
                  value={minCommission || ""}
                  onChange={(e) => setMinCommission(Number(e.target.value) || 0)}
                  placeholder="R$ 0"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-orange-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Taxa mín. (%)</span>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={minCommissionRate || ""}
                  onChange={(e) => setMinCommissionRate(Number(e.target.value) || 0)}
                  placeholder="0%"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-orange-500"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-zinc-400 uppercase tracking-wider">Nota mín.</span>
                <select
                  value={minRating}
                  onChange={(e) => setMinRating(Number(e.target.value) || 0)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-xs outline-none focus:border-orange-500"
                >
                  <option value={0}>Todas</option>
                  <option value={4.5}>4.5★ +</option>
                  <option value={4.7}>4.7★ +</option>
                  <option value={4.9}>4.9★ +</option>
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="w-full bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-lg px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  Limpar filtros
                </button>
              </div>
            </div>
          </section>
        )}

        {error && (
          <div className="bg-rose-950/50 border border-rose-700/60 text-rose-200 px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* ABA ADS */}
        {activeTab === "ads" && (
          <section className="space-y-4">
            <div className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-semibold text-sm">
                  Atalhos de espionagem na Biblioteca da Meta (Brasil)
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Clique para abrir anúncios ativos com os termos mais usados por afiliadas e grupos de achadinhos.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {META_SPY_TERMS.map((term) => {
                  const url = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&q=${encodeURIComponent(term.query)}&search_type=keyword_unordered`;
                  return (
                    <a
                      key={term.query}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:border-orange-500/40 rounded-xl px-3.5 py-2.5 text-xs transition"
                    >
                      <span className="font-medium text-zinc-200">{term.label}</span>
                      <span className="text-orange-400">Abrir →</span>
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-semibold text-sm">Salvar referência de anúncio (seu Swipe File)</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Achou um anúncio bom rodando há muito tempo? Salve aqui para modelar depois.
                </p>
              </div>
              <form onSubmit={handleSaveAd} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                <input
                  type="text"
                  value={adAdvertiser}
                  onChange={(e) => setAdAdvertiser(e.target.value)}
                  placeholder="Anunciante (ex: Casa Achados)"
                  className="md:col-span-3 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-500"
                />
                <input
                  type="text"
                  value={adDays}
                  onChange={(e) => setAdDays(e.target.value)}
                  placeholder="Dias no ar (ex: 120)"
                  className="md:col-span-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-500"
                />
                <input
                  type="url"
                  value={adUrl}
                  onChange={(e) => setAdUrl(e.target.value)}
                  placeholder="Link do anúncio (opcional)"
                  className="md:col-span-5 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-500"
                />
                <button
                  type="submit"
                  className="md:col-span-2 bg-orange-500 hover:bg-orange-400 text-zinc-950 font-semibold rounded-xl px-3 py-2 text-xs cursor-pointer"
                >
                  Salvar Ad
                </button>
                <input
                  type="text"
                  value={adCopy}
                  onChange={(e) => setAdCopy(e.target.value)}
                  placeholder='Copy do anúncio (ex: "Comprei na Shopee, comenta EU QUERO...")'
                  className="md:col-span-12 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs outline-none focus:border-orange-500"
                />
              </form>

              {savedAds.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  {savedAds.map((ad) => (
                    <div
                      key={ad.id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100">{ad.advertiser}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                          {ad.daysActive}d no ar
                        </span>
                      </div>
                      {ad.copy && <p className="text-xs text-zinc-400">{ad.copy}</p>}
                      <div className="flex gap-2 pt-1">
                        {ad.url && (
                          <a
                            href={ad.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg"
                          >
                            Abrir link
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => removeSavedAd(ad.id)}
                          className="text-[11px] text-rose-300 hover:text-rose-200 px-2 py-1 cursor-pointer"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ABA STUDIO */}
        {activeTab === "studio" && (
          <section className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-5 space-y-5">
            {!selectedForStudio ? (
              <p className="text-sm text-zinc-400">
                Clique em <strong>&quot;Studio&quot;</strong> em qualquer produto no Radar ou Favoritos para gerar o roteiro pronto.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Coluna 1: Prévia 9:16 estilo Shopee Vídeo */}
                <div className="lg:col-span-4 flex flex-col items-center space-y-3">
                  <div className="w-full max-w-[270px] aspect-[9/16] rounded-[28px] border-2 border-zinc-700 bg-zinc-950 overflow-hidden relative shadow-2xl flex flex-col justify-between p-4">
                    {selectedForStudio.imageUrl ? (
                      <img
                        src={selectedForStudio.imageUrl}
                        alt={selectedForStudio.productName}
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/60" />

                    <div className="relative z-10 flex items-center justify-between text-[10px]">
                      <span className="px-2 py-0.5 rounded-full bg-orange-500 text-zinc-950 font-bold">
                        SHOPEE VÍDEO
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-black/60 text-zinc-200 border border-white/15">
                        {studioFormat}
                      </span>
                    </div>

                    <div className="relative z-10 space-y-2.5">
                      <div className="text-[11px] font-semibold text-amber-300 line-clamp-2 bg-black/55 border border-amber-400/30 rounded-lg px-2.5 py-1.5">
                        {parsedAi.hook ||
                          `Achei por ${formatBRL(selectedForStudio.price)} · Comenta EU QUERO!`}
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-white line-clamp-2">
                          {selectedForStudio.productName}
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="text-orange-400 font-bold">
                            {formatBRL(selectedForStudio.price)}
                          </span>
                          <span className="text-emerald-300">
                            +{formatBRL(selectedForStudio.commission)} com.
                          </span>
                        </div>
                      </div>
                      <div className="w-full py-2 rounded-xl bg-orange-500 text-zinc-950 text-center text-[11px] font-bold">
                        Ver oferta na Shopee
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-zinc-400 text-center">
                    Prévia 9:16 do gancho, preço e CTA antes de gravar.
                  </div>
                </div>

                {/* Coluna 2: Controles + IA */}
                <div className="lg:col-span-8 space-y-4">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-zinc-400 mb-2">Formato</div>
                    <div className="flex flex-wrap gap-2">
                      {["POV", "Hands-on", "Selfie frontal", "Provador"].map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setStudioFormat(fmt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            studioFormat === fmt
                              ? "bg-orange-500 text-zinc-950 border-orange-500"
                              : "bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700"
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-xs uppercase tracking-wider text-zinc-400 mb-2">
                      Roteiro / Prompt base
                    </div>
                    <textarea
                      readOnly
                      rows={4}
                      value={generateStudioScript(selectedForStudio, studioFormat)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-zinc-200 outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateWithAI}
                      disabled={aiLoading}
                      className="bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-zinc-950 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                    >
                      {aiLoading ? "Gerando com IA..." : "Gerar 3 Roteiros + Prompt (IA)"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          generateStudioScript(selectedForStudio, studioFormat),
                          "studio-script"
                        )
                      }
                      className="bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                    >
                      {copiedKey === "studio-script" ? "Roteiro copiado!" : "Copiar Roteiro"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(buildWhatsAppCopy(selectedForStudio), "studio-wa")}
                      className="bg-zinc-800 hover:bg-zinc-700 text-xs px-4 py-2.5 rounded-xl cursor-pointer"
                    >
                      {copiedKey === "studio-wa" ? "Copy WA copiada!" : "Copy WhatsApp"}
                    </button>
                    {selectedForStudio.offerLink && (
                      <a
                        href={selectedForStudio.offerLink}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-zinc-800 hover:bg-zinc-700 text-xs px-4 py-2.5 rounded-xl"
                      >
                        Abrir na Shopee
                      </a>
                    )}
                  </div>

                  {aiError && (
                    <div className="bg-rose-950/50 border border-rose-700/60 text-rose-200 px-3.5 py-2.5 rounded-xl text-xs">
                      {aiError}
                    </div>
                  )}

                  {aiResult && (
                    <div className="space-y-2.5 pt-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs uppercase tracking-wider text-orange-300 font-semibold">
                          Pacote Criativo gerado por IA
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(parsedAi.hook || aiResult, "ai-hook")}
                            className="text-[11px] bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            {copiedKey === "ai-hook" ? "Gancho copiado!" : "Copiar Gancho"}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(parsedAi.prompt || aiResult, "ai-prompt")}
                            className="text-[11px] bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            {copiedKey === "ai-prompt" ? "Prompt copiado!" : "Copiar Prompt IA"}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(parsedAi.caption || aiResult, "ai-caption")}
                            className="text-[11px] bg-zinc-800 hover:bg-zinc-700 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            {copiedKey === "ai-caption" ? "Legenda copiada!" : "Copiar Legenda"}
                          </button>
                          <button
                            type="button"
                            onClick={() => copyText(aiResult, "studio-ai")}
                            className="text-[11px] bg-orange-500/20 text-orange-300 border border-orange-500/30 hover:bg-orange-500/30 px-2.5 py-1 rounded-lg cursor-pointer"
                          >
                            {copiedKey === "studio-ai" ? "Tudo copiado!" : "Copiar tudo"}
                          </button>
                        </div>
                      </div>
                      <textarea
                        readOnly
                        rows={13}
                        value={aiResult}
                        className="w-full bg-zinc-950 border border-orange-500/30 rounded-xl p-3.5 text-xs text-zinc-200 leading-relaxed outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}

        {/* GRID DE PRODUTOS */}
        {(activeTab === "radar" || activeTab === "favoritos") && (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedItems.map((item) => {
              const badge = getCompetitionBadge(Number(item.sales || 0));
              const fav = isFavorite(item.itemId);

              return (
                <article
                  key={item.itemId}
                  className="bg-[#121217] border border-zinc-800/80 hover:border-zinc-700 rounded-2xl overflow-hidden flex flex-col justify-between transition"
                >
                  <div>
                    <div className="relative bg-zinc-900 h-48 overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.productName}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : null}
                      <span className="absolute top-3 left-3 text-[11px] font-bold px-2.5 py-1 rounded-full bg-zinc-950/85 text-amber-300 border border-amber-500/30">
                        Nota {Number(item.opportunityScore || 0).toFixed(1)}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(item)}
                        className="absolute top-3 right-3 text-xs px-2.5 py-1 rounded-full bg-zinc-950/85 border border-zinc-700 hover:border-orange-400 cursor-pointer"
                        title="Salvar favorito"
                      >
                        {fav ? "★ Salvo" : "☆ Salvar"}
                      </button>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-zinc-400 truncate">
                          {item.shopName} · {Number(item.rating || 0).toFixed(1)}★
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <h2 className="font-semibold text-sm line-clamp-2 min-h-[2.5rem]">
                        {item.productName}
                      </h2>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-zinc-950 border border-zinc-800/70 p-2 rounded-xl">
                          <div className="text-[10px] text-zinc-400">Preço</div>
                          <div className="font-semibold mt-0.5">
                            {formatBRL(Number(item.price || 0))}
                          </div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/70 p-2 rounded-xl">
                          <div className="text-[10px] text-zinc-400">
                            Comissão ({Number(item.commissionRate || 0).toFixed(0)}%)
                          </div>
                          <div className="font-semibold mt-0.5 text-emerald-400">
                            {formatBRL(Number(item.commission || 0))}
                          </div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/70 p-2 rounded-xl">
                          <div className="text-[10px] text-zinc-400">Vendidos</div>
                          <div className="font-semibold mt-0.5">{Number(item.sales || 0)}</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Ações rápidas */}
                  <div className="p-4 pt-0 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText(item.offerLink, `link-${item.itemId}`)}
                        className="text-[11px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 py-1.5 px-2 rounded-lg cursor-pointer"
                      >
                        {copiedKey === `link-${item.itemId}` ? "Copiado!" : "Copiar Link"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(buildWhatsAppCopy(item), `wa-${item.itemId}`)}
                        className="text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 py-1.5 px-2 rounded-lg cursor-pointer"
                      >
                        {copiedKey === `wa-${item.itemId}` ? "Copiado!" : "Copy WA"}
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(buildReelsCopy(item), `reels-${item.itemId}`)}
                        className="text-[11px] font-medium bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 py-1.5 px-2 rounded-lg cursor-pointer"
                      >
                        {copiedKey === `reels-${item.itemId}` ? "Copiado!" : "Copy Reels"}
                      </button>
                    </div>

                    <div className="flex gap-1.5">
                      {item.offerLink && (
                        <a
                          href={item.offerLink}
                          target="_blank"
                          rel="noreferrer"
                          className="flex-1 text-center text-xs font-medium bg-zinc-800 hover:bg-zinc-700 py-2 px-3 rounded-xl"
                        >
                          Abrir Shopee
                        </a>
                      )}
                      <a
                        href={buildMetaAdsUrl(item.productName)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium bg-zinc-800 hover:bg-zinc-700 py-2 px-3 rounded-xl"
                      >
                        Meta Ads
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedForStudio(item);
                          setActiveTab("studio");
                        }}
                        className="text-xs font-semibold bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/30 py-2 px-3 rounded-xl cursor-pointer"
                      >
                        Studio
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}