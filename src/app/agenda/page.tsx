'use client';

import { useEffect, useState } from 'react';
import { ScheduledQueue } from '@/components/ScheduledQueue';
import { ScheduledPost } from '@/types/schedule';

const STORAGE_KEY = 'meuradar_scheduled_posts_v1';

export default function AgendaPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [productTitle, setProductTitle] = useState('');
  const [affiliateUrl, setAffiliateUrl] = useState('');
  const [commission, setCommission] = useState('');
  const [scheduledAt, setScheduledAt] = useState('09:00');
  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('#achadinhos #shopeevideo #achadinhosshopee');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setPosts(parsed);
      }
    } catch (err) {
      console.error('Erro ao carregar fila:', err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    } catch (err) {
      console.error('Erro ao salvar fila:', err);
    }
  }, [posts, loaded]);

  const handleAddPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productTitle.trim() || !affiliateUrl.trim()) return;

    const newPost: ScheduledPost = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      productTitle: productTitle.trim(),
      affiliateUrl: affiliateUrl.trim(),
      commission: Number(String(commission).replace(',', '.')) || 0,
      caption: caption.trim() || `Olha esse achadinho: ${productTitle.trim()}! Link na sacolinha.`,
      hashtags: hashtags.trim(),
      scheduledAt: scheduledAt || '09:00',
      status: 'scheduled',
    };

    setPosts((prev) => [...prev, newPost]);
    setProductTitle('');
    setAffiliateUrl('');
    setCommission('');
    setCaption('');
  };

  const handleToggleStatus = (id: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === id
          ? { ...post, status: post.status === 'published' ? 'scheduled' : 'published' }
          : post
      )
    );
  };

  const handleRemove = (id: string) => {
    setPosts((prev) => prev.filter((post) => post.id !== id));
  };

  const scheduledCount = posts.filter((p) => p.status === 'scheduled').length;
  const publishedCount = posts.filter((p) => p.status === 'published').length;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-white">Fila de Agendamentos</h1>
            <p className="text-xs text-slate-400 mt-1">
              Prepare os posts no MeuRadar, copie a legenda e publique rápido na Shopee Vídeos.
            </p>
          </div>
          <div className="flex gap-2 shrink-0 text-[11px] font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              {scheduledCount} agend.
            </span>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {publishedCount} publ.
            </span>
          </div>
        </header>

        <form
          onSubmit={handleAddPost}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
        >
          <h2 className="text-sm font-semibold text-white">+ Agendar post</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              placeholder="Nome do produto"
              value={productTitle}
              onChange={(e) => setProductTitle(e.target.value)}
              required
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="time"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              required
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="url"
              placeholder="Link de afiliado Shopee"
              value={affiliateUrl}
              onChange={(e) => setAffiliateUrl(e.target.value)}
              required
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              placeholder="Comissão (ex: 14,80)"
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <textarea
            rows={2}
            placeholder="Legenda do vídeo (opcional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none"
          />

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              placeholder="Hashtags"
              value={hashtags}
              onChange={(e) => setHashtags(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white transition shrink-0"
            >
              Adicionar à fila
            </button>
          </div>
        </form>

        <section className="space-y-2">
          <ScheduledQueue
            posts={posts}
            onToggleStatus={handleToggleStatus}
            onRemove={handleRemove}
          />
        </section>
      </div>
    </main>
  );
}
