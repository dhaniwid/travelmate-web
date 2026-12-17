'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';

interface InsightItem {
    name: string;
    category: string;
    description: string;
    city: string;
}

interface LiveVibeResponse {
    city?: string;
    tagline?: string;
    vibes?: string[];
    history_snippet?: string;
    image_url?: string;
    insights?: InsightItem[];
}

interface LiveVibeCheckProps {
    destination: string;
}

function toSlug(city: string): string {
    return city
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');
}

function categoryEmoji(cat: string): string {
    const c = (cat || '').toLowerCase();
    if (c.includes('kuliner') || c.includes('food')) return '🍜';
    if (c.includes('budaya') || c.includes('hidden') || c.includes('culture')) return '💎';
    return '🏝️';
}

export default function LiveVibeCheck({ destination }: LiveVibeCheckProps) {
    const [data, setData] = useState<LiveVibeResponse | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (abortRef.current) abortRef.current.abort();

        const trimmed = destination.trim();
        if (trimmed.length < 3) {
            setData(null);
            setIsLoading(false);
            return;
        }

        debounceRef.current = setTimeout(async () => {
            const controller = new AbortController();
            abortRef.current = controller;
            setIsLoading(true);

            try {
                const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8889/api/v1').replace(/\/+$/, '');
                const res = await fetch(
                    `${apiBase}/destinations/${encodeURIComponent(trimmed)}/insights`,
                    { signal: controller.signal, cache: 'no-store' }
                );
                if (!res.ok) {
                    setData(null);
                    return;
                }
                const json = (await res.json()) as LiveVibeResponse;
                if (json.city || (json.insights && json.insights.length > 0)) {
                    setData(json);
                } else {
                    setData(null);
                }
            } catch (err: any) {
                if (err?.name !== 'AbortError') {
                    setData(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        }, 260);

        return () => {
            if (debounceRef.current) clearTimeout(debounceRef.current);
            if (abortRef.current) abortRef.current.abort();
        };
    }, [destination]);

    if (isLoading && !data) {
        return (
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-2.5 animate-pulse">
                <div className="h-3 w-36 bg-zinc-200 rounded-full" />
                <div className="h-4 w-3/4 bg-zinc-200 rounded" />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-14 bg-zinc-200/70 rounded-lg" />
                    ))}
                </div>
            </div>
        );
    }

    if (!data || (!data.city && (!data.insights || data.insights.length === 0))) {
        return null;
    }

    const cityName = data.city || destination.trim();
    const slug = toSlug(cityName);
    const highlights = (data.insights || []).slice(0, 3);
    const vibes = (data.vibes || []).slice(0, 3);

    return (
        <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200">
            {/* Editorial Header */}
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <div className="inline-flex items-center gap-1.5">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-teal-600" />
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                            Live Vibe Check · Editorial Insight
                        </span>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-950 leading-snug">
                        {cityName}
                        {data.tagline ? (
                            <span className="font-medium text-zinc-600"> — {data.tagline}</span>
                        ) : null}
                    </h3>
                </div>

                {data.image_url && (
                    <img
                        src={data.image_url}
                        alt={cityName}
                        className="w-14 h-14 rounded-lg object-cover border border-zinc-200 shrink-0"
                        loading="lazy"
                    />
                )}
            </div>

            {/* Vibe Pills */}
            {vibes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                    {vibes.map((vibe) => (
                        <span
                            key={vibe}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-zinc-200 text-[11px] font-semibold text-zinc-700"
                        >
                            <Sparkles className="w-2.5 h-2.5 text-teal-600" />
                            {vibe}
                        </span>
                    ))}
                </div>
            )}

            {/* Local Highlights Grid */}
            {highlights.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {highlights.map((item, idx) => (
                        <div
                            key={`${item.name}-${idx}`}
                            className="rounded-lg bg-white border border-zinc-200/80 p-2.5 space-y-0.5"
                        >
                            <p className="text-[10px] font-bold text-teal-700 truncate">
                                {categoryEmoji(item.category)} {item.category}
                            </p>
                            <p className="text-xs font-bold text-zinc-950 line-clamp-1">
                                {item.name}
                            </p>
                            <p className="text-[11px] text-zinc-500 line-clamp-2 leading-snug">
                                {item.description}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            {/* Editorial Footer + Direct Explore CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-zinc-200/70">
                {data.history_snippet ? (
                    <p className="text-[11px] text-zinc-500 leading-relaxed line-clamp-2 flex-1">
                        {data.history_snippet}
                    </p>
                ) : (
                    <span className="text-[11px] text-zinc-500">
                        Siap kurasi rute &amp; kuliner khas {cityName}
                    </span>
                )}
                <Link
                    href={`/explore/${slug}`}
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-zinc-950 hover:text-teal-700 transition-colors"
                >
                    <span>Eksplor {cityName}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                </Link>
            </div>
        </div>
    );
}
