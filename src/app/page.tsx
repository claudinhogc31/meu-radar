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

type TabKey = "radar" | "ads" | "studio" | "favoritos";

function formatBRL(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function getCompetitionBadge(sales: number) {
  if (sales < 500) {
    return { label: "Baixa concorrência", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" };
  }
  if (sales < 3000) {
    return { label: "Concorrência média", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" };
  }
  return { label: "Produto disputado", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" };
}

export default function MeuRadarPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("radar");
  const [keyword, setKeyword] = useState("");
  const [minCommission, setMinCommission] = useState(0);
  const [sortBy, setSortBy] = useState<"score" | "commission" | "sales">("score");
  const [items, setItems] = useState<OfferItem[]>([]);
  const [favorites, setFavorites] = useState<OfferItem[]>([]);
  const [selectedForStudio, setSelectedForStudio] = useState<OfferItem | null>(null);
  const [studioFormat, setStudioFormat] = useState("POV");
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

  async function handleSearch(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/shopee/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword, limit: 30 }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Não foi possível consultar a API da Shopee.");
        return;
      }

      const safeItems: OfferItem[] = Array.isArray(data?.items) ? data.items : [];
      setItems(safeItems);
    } catch {
      setError("Erro de rede ao consultar a rota local. Verifique se o servidor está rodando.");
    } finally {
      setLoading(false);
    }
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
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    }
  }

  function generateStudioScript(item: OfferItem, format: string) {
    const scripts: Record<string, string> = {
      POV: `Vídeo UGC realista (8s, 9:16, público brasileiro). Formato POV: mãos abrindo e mostrando "${item.productName}" em uso real. Gancho nos primeiros 2 segundos: "Achei isso na Shopee por ${formatBRL(item.price)} e não achei que ia valer tanto". Destaque nota ${item.rating.toFixed(1)}★ e finalize com: "Comenta EU QUERO que te mando o link".`,
      "Hands-on": `Vídeo UGC 8s, 9:16. Close no produto "${item.productName}" sobre mesa iluminada, demonstrando o principal diferencial em 3 takes rápidos. Narração natural brasileira citando o preço de ${formatBRL(item.price)} e chamando para clicar no link ou comentar EU QUERO.`,
      "Selfie frontal": `Vídeo UGC 8s, 9:16. Criador em ambiente cotidiano falando para a câmera: "Parei de procurar porque achei ${item.productName} por ${formatBRL(item.price)} na Shopee". Mostra o produto em 2s e chama para comentar EU QUERO.`,
      Provador: `Vídeo UGC 8s, 9:16. Enquadramento de corpo/meio corpo testando "${item.productName}" em luz natural. Texto na tela: "Achadinho Shopee · ${formatBRL(item.price)}". CTA: "Comenta EU QUERO".`,
    };
    return scripts[format] || scripts.POV;
  }

  const displayedItems = useMemo(() => {
    const base = activeTab === "favoritos" ? favorites : items;
    const filtered = base.filter((i) => Number(i.commission || 0) >= minCommission);
    return [...filtered].sort((a, b) => {
      if (sortBy === "commission") return Number(b.commission || 0) - Number(a.commission || 0);
      if (sortBy === "sales") return Number(b.sales || 0) - Number(a.sales || 0);
      return Number(b.opportunityScore || 0) - Number(a.opportunityScore || 0);
    });
  }, [activeTab, favorites, items, minCommission, sortBy]);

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
      {/* Sidebar estilo suíte SaaS */}
      <aside className="w-full md:w-64 bg-[#0f0f13] border-b md:border-b-0 md:border-r border-zinc-800/80 p-5 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 flex items-center justify-center text-zinc-950 font-black text-sm">
              SR
            </div>
            <div>
              <div className="font-bold tracking-tight leading-none">MeuRadar</div>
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
                className={`text-left px-3 py-2.5 rounded-xl transition border ${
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

        <div className="hidden md:block text-[11px] text-zinc-500 border-t border-zinc-800/80 pt-4">
          Conectado à sua API Shopee local. Sem mensalidade.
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
              {activeTab === "radar" && "Pare de postar no escuro: filtre por nota de oportunidade e comissão real."}
              {activeTab === "ads" && "Abra a Biblioteca de Anúncios da Meta direto com as palavras do produto."}
              {activeTab === "studio" && "Escolha um formato pronto e copie o roteiro/prompt para gravar ou gerar com IA."}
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

        {/* Barra de busca e filtros */}
        {(activeTab === "radar" || activeTab === "ads") && (
          <form
            onSubmit={handleSearch}
            className="bg-[#121217] border border-zinc-800/80 p-4 rounded-2xl grid grid-cols-1 md:grid-cols-12 gap-3"
          >
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Buscar nicho ou produto (ex: prata 925, área externa, organizador)"
              className="md:col-span-5 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
            <input
              type="number"
              min={0}
              step={1}
              value={minCommission}
              onChange={(e) => setMinCommission(Number(e.target.value) || 0)}
              placeholder="Comissão mín. R$"
              className="md:col-span-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "score" | "commission" | "sales")}
              className="md:col-span-3 bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            >
              <option value="score">Ordenar: Maior Score</option>
              <option value="commission">Ordenar: Maior Comissão</option>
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
        )}

        {error && (
          <div className="bg-rose-950/50 border border-rose-700/60 text-rose-200 px-4 py-3 rounded-xl text-sm">
            {error}
          </div>
        )}

        {/* ABA STUDIO */}
        {activeTab === "studio" && (
          <section className="bg-[#121217] border border-zinc-800/80 rounded-2xl p-5 space-y-5">
            {!selectedForStudio ? (
              <p className="text-sm text-zinc-400">
                Clique em <strong>&quot;Enviar pro Studio&quot;</strong> em qualquer produto no Radar ou Favoritos para gerar o roteiro pronto.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="space-y-3">
                  {selectedForStudio.imageUrl && (
                    <img
                      src={selectedForStudio.imageUrl}
                      alt={selectedForStudio.productName}
                      className="w-full h-56 object-cover rounded-xl bg-zinc-900"
                    />
                  )}
                  <h2 className="font-semibold text-sm">{selectedForStudio.productName}</h2>
                  <div className="text-xs text-zinc-400">
                    {formatBRL(selectedForStudio.price)} · Comissão{" "}
                    <span className="text-emerald-400 font-semibold">
                      {formatBRL(selectedForStudio.commission)}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-2 space-y-4">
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
                      Roteiro / Prompt pronto
                    </div>
                    <textarea
                      readOnly
                      rows={5}
                      value={generateStudioScript(selectedForStudio, studioFormat)}
                      className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-sm text-zinc-200 outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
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
                </div>
              </div>
            )}
          </section>
        )}

        {/* GRID DE PRODUTOS */}
        {activeTab !== "studio" && (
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
                        <span className="text-[11px] text-zinc-400 truncate">{item.shopName}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <h2 className="font-semibold text-sm line-clamp-2 min-h-[2.5rem]">
                        {item.productName}
                      </h2>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-zinc-950 border border-zinc-800/70 p-2 rounded-xl">
                          <div className="text-[10px] text-zinc-400">Preço</div>
                          <div className="font-semibold mt-0.5">{formatBRL(Number(item.price || 0))}</div>
                        </div>
                        <div className="bg-zinc-950 border border-zinc-800/70 p-2 rounded-xl">
                          <div className="text-[10px] text-zinc-400">Comissão</div>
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

                  <div className="p-4 pt-0 flex flex-wrap gap-2">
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
                </article>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}