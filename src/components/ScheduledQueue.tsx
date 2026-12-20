'use client';

import { useState } from 'react';
import { ScheduledPost } from '@/types/schedule';

interface Props {
  posts: ScheduledPost[];
  onToggleStatus: (id: string) => void;
  onRemove: (id: string) => void;
}

export function ScheduledQueue({ posts, onToggleStatus, onRemove }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyPack = async (post: ScheduledPost) => {
    const fullText = `${post.caption}\n\n${post.hashtags}`;
    await navigator.clipboard.writeText(fullText);
    setCopiedId(post.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-3">
      {posts.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-sm text-slate-400">
          Nenhum post agendado para hoje.
        </div>
      ) : (
        posts
          .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
          .map((post) => {
            const isPublished = post.status === 'published';
            return (
              <div
                key={post.id}
                className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2.5 py-1 rounded-xl bg-slate-800 text-xs font-bold text-slate-200 tabular-nums">
                      {post.scheduledAt}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {post.productTitle}
                      </p>
                      <p className="text-xs text-emerald-400">
                        Comissão estimada: R$ {post.commission.toFixed(2).replace('.', ',')}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => onToggleStatus(post.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                      isPublished
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {isPublished ? '✓ Publicado' : '◷ Agendado'}
                  </button>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 whitespace-pre-line">
                  {post.caption} {post.hashtags}
                </p>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleCopyPack(post)}
                    className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition"
                  >
                    {copiedId === post.id ? 'Legenda copiada!' : 'Copiar legenda + hashtags'}
                  </button>

                  <a
                    href={post.affiliateUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
                  >
                    Abrir link
                  </a>

                  <button
                    onClick={() => onRemove(post.id)}
                    className="py-2 px-3 rounded-xl bg-slate-800/80 hover:bg-rose-500/20 text-xs font-semibold text-slate-400 hover:text-rose-300 transition"
                  >
                    Remover
                  </button>
                </div>
              </div>
            );
          })
      )}
    </div>
  );
}
