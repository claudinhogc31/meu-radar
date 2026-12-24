"use client";

import { useEffect, useState } from "react";

type ScheduleItem = {
  id: string;
  productName: string;
  format: string;
  scheduledAt: string;
  notified: boolean;
  offerLink?: string;
};

export function AgendaList() {
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAgenda = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/schedules", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id: string) => {
    const res = await fetch(`/api/schedules?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  useEffect(() => {
    loadAgenda();
  }, []);

  if (loading) {
    return <p className="text-xs text-zinc-400">Carregando agenda...</p>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-100">
          Agenda ({items.filter((i) => !i.notified).length} pendentes)
        </h2>
        <button
          onClick={loadAgenda}
          className="text-xs text-orange-400 hover:text-orange-300"
        >
          Atualizar
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-zinc-500">Nenhum vídeo agendado ainda.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <p className="text-zinc-100 font-medium truncate">
                  {item.productName}
                </p>
                <p className="text-zinc-400 text-[11px]">
                  {new Date(item.scheduledAt).toLocaleString("pt-BR")} • {item.format}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {item.notified ? (
                  <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 text-[11px]">
                    Enviado
                  </span>
                ) : (
                  <button
                    onClick={() => handleCancel(item.id)}
                    className="px-2.5 py-1 rounded-md bg-red-500/15 text-red-300 hover:bg-red-500/25 text-[11px]"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}