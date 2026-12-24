"use client";

import Link from "next/link";
import { useEffect, useState, useCallback } from "react";

type Sale = {
  id: string;
  status: string;
  commission: number;
  price: number;
  itemName: string;
  purchaseTime: number | null;
};

type SalesResponse = {
  days: number;
  count: number;
  totalCommission: number;
  totalSalesValue: number;
  sales: Sale[];
  error?: string | object;
};

type ProductOffer = {
  itemId: string;
  productName: string;
  imageUrl: string;
  price: number;
  commissionRate: number;
  commissionValue: number;
  sales: number;
  offerLink: string;
  shopName: string;
};

type StudioResult = {
  hook: string;
  script: string;
  videoPrompt: string;
  caption: string;
  source: string;
  compliance?: {
    status: "approved" | "warning" | "blocked";
    score: number;
    alerts: string[];
    suggestion: string;
  };
};

const STORAGE_KEY = "meuradar_scheduled_posts_v1";

const formatBRL = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

const statusStyle: Record<string, string> = {
  COMPLETED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PENDING: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  CANCELLED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

const AUTO_SCHEDULE_SLOTS = ["09:00", "12:00", "15:00", "18:00", "20:00", "21:30"];

function getBrazilDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    minutes: Number(map.hour) * 60 + Number(map.minute),
  };
}

function getNextAutoSchedule(existingKeys: string[] = []) {
  const now = new Date();
  const today = getBrazilDateParts(now);

  for (const time of AUTO_SCHEDULE_SLOTS) {
    const [h, m] = time.split(":").map(Number);
    const key = `${today.dateStr} ${time}`;
    if (h * 60 + m > today.minutes + 15 && !existingKeys.includes(key)) {
      return { date: today.dateStr, time, scheduledAt: `${today.dateStr}T${time}:00-03:00` };
    }
  }

  for (let offset = 1; offset <= 7; offset++) {
    const future = new Date(now.getTime() + offset * 86400000);
    const day = getBrazilDateParts(future);
    for (const time of AUTO_SCHEDULE_SLOTS) {
      const key = `${day.dateStr} ${time}`;
      if (!existingKeys.includes(key)) {
        return { date: day.dateStr, time, scheduledAt: `${day.dateStr}T${time}:00-03:00` };
      }
    }
  }

  const fallbackDay = getBrazilDateParts(new Date(now.getTime() + 86400000));
  return {
    date: fallbackDay.dateStr,
    time: AUTO_SCHEDULE_SLOTS[0],
    scheduledAt: `${fallbackDay.dateStr}T${AUTO_SCHEDULE_SLOTS[0]}:00-03:00`,
  };
}
export default function Home() {
  const [tab, setTab] = useState<"vendas" | "radar">("vendas");

  // Estado de Vendas
  const [days, setDays] = useState<number>(7);
  const [salesData, setSalesData] = useState<SalesResponse | null>(null);
  const [loadingSales, setLoadingSales] = useState<boolean>(true);
  const [salesError, setSalesError] = useState<string | null>(null);

  // Estado do Radar
  const [keyword, setKeyword] = useState<string>("");
  const [products, setProducts] = useState<ProductOffer[]>([]);
  const [loadingRadar, setLoadingRadar] = useState<boolean>(false);
  const [radarError, setRadarError] = useState<string | null>(null);

  // Estado do Studio UGC
  const [selectedProduct, setSelectedProduct] = useState<ProductOffer | null>(null);
  const [format, setFormat] = useState<string>("POV");
  const [duration, setDuration] = useState<string>("15s");
  const [studio, setStudio] = useState<StudioResult | null>(null);
  const [loadingStudio, setLoadingStudio] = useState<boolean>(false);
  const [sentToAgenda, setSentToAgenda] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback para iOS caso clipboard bloqueie
      const el = document.createElement("textarea");
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const loadSales = useCallback(async (selectedDays: number) => {
    setLoadingSales(true);
    setSalesError(null);
    try {
      const res = await fetch(`/api/shopee?days=${selectedDays}`, { cache: "no-store" });
      const json: SalesResponse = await res.json();
      if (!res.ok) {
        setSalesError(
          typeof json.error === "string" ? json.error : JSON.stringify(json.error || "Erro")
        );
        setSalesData(null);
      } else {
        setSalesData(json);
      }
    } catch {
      setSalesError("Falha ao buscar vendas.");
    } finally {
      setLoadingSales(false);
    }
  }, []);

  const loadRadar = useCallback(async (queryText: string) => {
    setLoadingRadar(true);
    setRadarError(null);
    try {
      const res = await fetch(`/api/radar?q=${encodeURIComponent(queryText)}&limit=20`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setRadarError(
          typeof json.error === "string" ? json.error : JSON.stringify(json.error || "Erro no radar")
        );
        setProducts([]);
      } else {
        setProducts(json.products || []);
      }
    } catch {
      setRadarError("Falha ao buscar produtos na Shopee.");
    } finally {
      setLoadingRadar(false);
    }
  }, []);

  useEffect(() => {
    loadSales(days);
  }, [days, loadSales]);

  useEffect(() => {
    if (tab === "radar" && products.length === 0 && !loadingRadar) {
      loadRadar(keyword);
    }
  }, [tab, products.length, loadingRadar, loadRadar, keyword]);

  async function generateStudio(item: ProductOffer, nextFormat = format, nextDuration = duration) {
    setSelectedProduct(item);
    setLoadingStudio(true);
    setStudio(null);

    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: item.productName,
          price: item.price,
          commissionRate: item.commissionRate,
          format: nextFormat,
          duration: nextDuration,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        alert(data?.error || `Erro na API /api/studio (HTTP ${res.status})`);
        return;
      }

      setStudio(data);

      setTimeout(() => {
        window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
      }, 100);
    } catch (err) {
      alert(err instanceof Error ? `Erro ao gerar roteiro: ${err.message}` : "Erro de rede ao gerar roteiro.");
    } finally {
      setLoadingStudio(false);
    }
  }

  function resolveScheduleSlot(explicitTime?: string) {
    const raw = localStorage.getItem(STORAGE_KEY);
    const current = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(current) ? current : [];
    const today = getBrazilDateParts();

    if (explicitTime && explicitTime.trim()) {
      const cleanTime = explicitTime.trim();
      return {
        date: today.dateStr,
        time: cleanTime,
        scheduledAt: `${today.dateStr}T${cleanTime}:00-03:00`,
        list,
      };
    }

    // Mapeia os horários já agendados hoje (formato "YYYY-MM-DD HH:mm")
    const existingKeys = list.map((p: { scheduledAt?: string }) =>
      p.scheduledAt && p.scheduledAt.includes("T")
        ? p.scheduledAt.slice(0, 16).replace("T", " ")
        : `${today.dateStr} ${p.scheduledAt || ""}`
    );

    const nextSlot = getNextAutoSchedule(existingKeys);
    return { ...nextSlot, list };
  }

  async function handleSendToAgenda(data: {
    productTitle: string;
    affiliateUrl: string;
    commission?: number;
    caption: string;
    hashtags?: string;
    scheduledAt?: string;
  }) {
    try {
      const slot = resolveScheduleSlot(data.scheduledAt);
      const isToday = slot.date === getBrazilDateParts().dateStr;
      // Na fila visual, mostra "15:00" se for hoje ou "24/12 09:00" se caiu para outro dia
      const displayTime = isToday
        ? slot.time
        : `${slot.date.slice(8, 10)}/${slot.date.slice(5, 7)} ${slot.time}`;

      const newPost = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        productTitle: data.productTitle.trim() || "Produto Shopee",
        affiliateUrl: data.affiliateUrl.trim() || "https://shopee.com.br",
        commission: Number(data.commission) || 0,
        caption: data.caption.trim(),
        hashtags: (data.hashtags || "#achadinhos #shopeevideo #achadinhosshopee").trim(),
        scheduledAt: displayTime,
        status: "scheduled",
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify([...slot.list, newPost]));
      setSentToAgenda(true);
      setTimeout(() => setSentToAgenda(false), 2500);

      // Também grava no GitHub (schedules.json) para o bot avisar no iPhone na hora certa
      fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: newPost.productTitle,
          format: format || "POV",
          caption: `${newPost.caption}\n\n${newPost.hashtags}`,
          offerLink: newPost.affiliateUrl,
          scheduledAt: slot.scheduledAt,
        }),
      }).catch((err) => console.error("Erro ao sincronizar lembrete:", err));
    } catch (err) {
      console.error("Erro ao enviar para agenda:", err);
    }
  }

  async function handleSendToTelegram() {
    try {
      const slot = resolveScheduleSlot();
      const res = await fetch("/api/telegram/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productTitle: selectedProduct?.productName || "Produto Shopee",
          affiliateUrl: selectedProduct?.offerLink || "https://shopee.com.br",
          commission: selectedProduct?.commissionValue || 0,
          caption: studio?.caption || "",
          hashtags: "#achadinhos #shopeevideo #achadinhosshopee",
          scheduledAt: slot.time,
          complianceStatus: studio?.compliance?.status || "approved",
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        alert(data.error || "Erro ao enviar para o Telegram.");
      }
    } catch (err) {
      console.error("Erro ao enviar para o Telegram:", err);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 px-4 py-6 max-w-2xl mx-auto font-sans">
      <header className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">MeuRadar</h1>
          <p className="text-sm text-zinc-400">Afiliados Shopee • Vendas & Radar</p>
        </div>
        <button
          onClick={() => (tab === "vendas" ? loadSales(days) : loadRadar(keyword))}
          className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition active:scale-95"
        >
          Atualizar
        </button>
      </header>

      <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-zinc-900 border border-zinc-800 mb-6">
        <button
          onClick={() => setTab("vendas")}
          className={`py-2.5 rounded-xl text-sm font-semibold transition ${
            tab === "vendas" ? "bg-orange-500 text-white" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Vendas
        </button>
        <button
          onClick={() => setTab("radar")}
          className={`py-2.5 rounded-xl text-sm font-semibold transition ${
            tab === "radar" ? "bg-orange-500 text-white" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Radar
        </button>
        <Link
          href="/agenda"
          className="py-2.5 rounded-xl text-sm font-semibold text-center text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition"
        >
          Agenda
        </Link>
      </div>

      {tab === "vendas" ? (
        <>
          <div className="flex gap-2 mb-6">
            {[
              { label: "24h", value: 1 },
              { label: "7 dias", value: 7 },
              { label: "30 dias", value: 30 },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => setDays(opt.value)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                  days === opt.value
                    ? "bg-zinc-100 text-zinc-950"
                    : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {salesError && (
            <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {salesError}
            </div>
          )}

          <section className="grid grid-cols-2 gap-3 mb-6">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <p className="text-xs text-zinc-400 mb-1">Comissão estimada</p>
              <p className="text-2xl font-bold text-emerald-400">
                {loadingSales ? "..." : formatBRL(salesData?.totalCommission || 0)}
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <p className="text-xs text-zinc-400 mb-1">Vendas no período</p>
              <p className="text-2xl font-bold text-zinc-100">
                {loadingSales ? "..." : salesData?.count ?? 0}
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
              Últimas conversões
            </h2>

            {loadingSales && (
              <div className="p-6 text-center text-zinc-500 text-sm bg-zinc-900 rounded-2xl border border-zinc-800">
                Consultando Shopee...
              </div>
            )}

            {!loadingSales && !salesError && salesData?.sales.length === 0 && (
              <div className="p-6 text-center text-zinc-500 text-sm bg-zinc-900 rounded-2xl border border-zinc-800">
                Nenhuma venda encontrada nos últimos {days} dia(s).
              </div>
            )}

            {!loadingSales &&
              salesData?.sales.map((sale) => (
                <article
                  key={sale.id}
                  className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-medium text-zinc-100 line-clamp-2">
                      {sale.itemName}
                    </h3>
                    <span
                      className={`shrink-0 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        statusStyle[sale.status] || "bg-zinc-800 text-zinc-300 border-zinc-700"
                      }`}
                    >
                      {sale.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Pedido: {formatBRL(sale.price)}</span>
                    <span className="text-sm font-semibold text-emerald-400">
                      + {formatBRL(sale.commission)}
                    </span>
                  </div>
                  {sale.purchaseTime && (
                    <p className="text-[11px] text-zinc-500">
                      {new Date(sale.purchaseTime).toLocaleString("pt-BR")}
                    </p>
                  )}
                </article>
              ))}
          </section>
        </>
      ) : (
        <section className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadRadar(keyword);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Buscar nicho (ex: cabo usb-c, fone, cozinha)"
              className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-sm font-semibold text-white"
            >
              Buscar
            </button>
          </form>

          {radarError && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {radarError}
            </div>
          )}

          {loadingRadar && (
            <div className="p-6 text-center text-zinc-500 text-sm bg-zinc-900 rounded-2xl border border-zinc-800">
              Buscando oportunidades na Shopee...
            </div>
          )}

          <div className="space-y-3">
            {products.map((item) => (
              <article
                key={item.itemId}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex gap-3"
              >
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.productName}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 bg-zinc-800"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-zinc-100 line-clamp-2">
                    {item.productName}
                  </h3>
                  <div className="flex flex-wrap gap-2 mt-2 text-xs">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300">
                      {formatBRL(item.price)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 font-semibold">
                      {item.commissionRate.toFixed(1)}% ({formatBRL(item.commissionValue)})
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400">
                      {item.sales} vendas
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      onClick={() => generateStudio(item)}
                      className="px-3 py-1.5 rounded-lg bg-orange-500/20 text-orange-300 border border-orange-500/30 text-xs font-medium hover:bg-orange-500/30"
                    >
                      Gerar roteiro & prompt
                    </button>
                    {item.offerLink && (
                      <a
                        href={item.offerLink}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-medium hover:bg-zinc-700"
                      >
                        Abrir oferta
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {selectedProduct && (
            <div className="p-4 rounded-2xl bg-zinc-900 border border-orange-500/40 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-orange-300">
                  Studio UGC • {selectedProduct.productName}
                </h3>
                <button
                  onClick={() => setSelectedProduct(null)}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Fechar
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {["POV", "Hands-on", "Selfie frontal", "Provador"].map((fmt) => (
                  <button
                    key={fmt}
                    onClick={() => {
                      setFormat(fmt);
                      generateStudio(selectedProduct, fmt, duration);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs ${
                      format === fmt ? "bg-orange-500 text-white" : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
                {["8s", "15s"].map((dur) => (
                  <button
                    key={dur}
                    onClick={() => {
                      setDuration(dur);
                      generateStudio(selectedProduct, format, dur);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs ${
                      duration === dur ? "bg-zinc-100 text-zinc-950" : "bg-zinc-800 text-zinc-300"
                    }`}
                  >
                    {dur}
                  </button>
                ))}
              </div>

              {loadingStudio ? (
                <p className="text-xs text-zinc-400">Gerando roteiro e prompt...</p>
              ) : (
              studio && (
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                      <p className="text-zinc-400 mb-1">Gancho</p>
                      <p className="text-zinc-100">{studio.hook}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                      <p className="text-zinc-400 mb-1">Roteiro</p>
                      <p className="text-zinc-100">{studio.script}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-zinc-400">Prompt de vídeo (9:16)</p>
                        <button
                          type="button"
                          onClick={() => handleCopy(studio.videoPrompt, "prompt")}
                          className="px-2.5 py-1 rounded-md bg-orange-500/20 text-orange-300 border border-orange-500/30 hover:bg-orange-500/30 text-[11px] font-medium"
                        >
                          {copiedField === "prompt" ? "✓ Copiado!" : "Copiar Prompt"}
                        </button>
                      </div>
                      <p className="text-zinc-100">{studio.videoPrompt}</p>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedProduct.imageUrl && (
                          <a
                            href={selectedProduct.imageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px]"
                          >
                            Abrir foto
                          </a>
                        )}
                        <a
                          href="https://app.klingai.com/global/image-to-video"
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px]"
                        >
                          Abrir Kling
                        </a>
                        <a
                          href="https://hailuoai.video/"
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px]"
                        >
                          Abrir Hailuo
                        </a>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-zinc-400">Legenda</p>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              `${studio.caption}\n\n#achadinhos #shopeevideo #achadinhosshopee`,
                              "caption"
                            )
                          }
                          className="px-2.5 py-1 rounded-md bg-zinc-800 text-zinc-200 hover:bg-zinc-700 text-[11px] font-medium"
                        >
                          {copiedField === "caption" ? "✓ Copiada!" : "Copiar Legenda + #"}
                        </button>
                      </div>
                      <p className="text-zinc-100">{studio.caption}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleSendToAgenda({
                          productTitle: selectedProduct?.productName || "Produto Shopee",
                          affiliateUrl: selectedProduct?.offerLink || "https://shopee.com.br",
                          commission: selectedProduct?.commissionValue || 0,
                          caption: studio.caption,
                          hashtags: "#achadinhos #shopeevideo #achadinhosshopee",
                        })
                      }
                      className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition"
                    >
                      {sentToAgenda ? "✓ Enviado para a Agenda!" : "Enviar para Agenda"}
                    </button>

                    <button
                      type="button"
                      onClick={handleSendToTelegram}
                      className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white transition"
                    >
                      Enviar para Telegram
                    </button>
                  </div>
                )
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}