"use client";

import { useEffect, useState, useCallback } from "react";

type Sale = {
  id: string;
  status: string;
  commission: number;
  price: number;
  itemName: string;
  purchaseTime: number | null;
};

type ApiResponse = {
  days: number;
  count: number;
  totalCommission: number;
  totalSalesValue: number;
  sales: Sale[];
  error?: string | object;
};

const formatBRL = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

const statusStyle: Record<string, string> = {
  COMPLETED: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  PENDING: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  CANCELLED: "bg-rose-500/15 text-rose-400 border-rose-500/30",
};

export default function Home() {
  const [days, setDays] = useState<number>(7);
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async (selectedDays: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/shopee?days=${selectedDays}`, { cache: "no-store" });
      const json: ApiResponse = await res.json();
      if (!res.ok) {
        setErrorMsg(
          typeof json.error === "string"
            ? json.error
            : JSON.stringify(json.error || "Erro ao carregar dados")
        );
        setData(null);
      } else {
        setData(json);
      }
    } catch {
      setErrorMsg("Falha de conexão com a API interna.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(days);
  }, [days, loadData]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 px-4 py-6 max-w-2xl mx-auto font-sans">
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">MeuRadar</h1>
          <p className="text-sm text-zinc-400">Painel de Afiliados Shopee</p>
        </div>
        <button
          onClick={() => loadData(days)}
          className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition active:scale-95"
        >
          Atualizar
        </button>
      </header>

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
                ? "bg-orange-500 text-white"
                : "bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {errorMsg}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 mb-6">
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <p className="text-xs text-zinc-400 mb-1">Comissão estimada</p>
          <p className="text-2xl font-bold text-emerald-400">
            {loading ? "..." : formatBRL(data?.totalCommission || 0)}
          </p>
        </div>
        <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
          <p className="text-xs text-zinc-400 mb-1">Vendas no período</p>
          <p className="text-2xl font-bold text-zinc-100">
            {loading ? "..." : data?.count ?? 0}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider">
          Últimas conversões
        </h2>

        {loading && (
          <div className="p-6 text-center text-zinc-500 text-sm bg-zinc-900 rounded-2xl border border-zinc-800">
            Consultando Shopee...
          </div>
        )}

        {!loading && !errorMsg && data?.sales.length === 0 && (
          <div className="p-6 text-center text-zinc-500 text-sm bg-zinc-900 rounded-2xl border border-zinc-800">
            Nenhuma venda encontrada nos últimos {days} dia(s).
          </div>
        )}

        {!loading &&
          data?.sales.map((sale) => (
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
    </main>
  );
}