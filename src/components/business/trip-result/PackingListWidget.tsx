'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { PackingItem } from '@/types/trip';
import { CheckCircle2, Circle, Luggage } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PackingListWidgetProps {
    tripId?: string;
    packingList: PackingItem[];
    className?: string;
    onBeforeToggle?: () => boolean;
}

export default function PackingListWidget({
    tripId,
    packingList,
    className,
    onBeforeToggle,
}: PackingListWidgetProps) {
    const storageKey = tripId ? `miru_packing_${tripId}` : null;
    const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
    const [hydrated, setHydrated] = useState(false);

    // Load checked state from localStorage
    useEffect(() => {
        if (!storageKey || typeof window === 'undefined') {
            setHydrated(true);
            return;
        }
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    setCheckedItems(parsed);
                }
            }
        } catch {
            // ignore corrupted storage
        } finally {
            setHydrated(true);
        }
    }, [storageKey]);

    // Persist checked state to localStorage
    useEffect(() => {
        if (!hydrated || !storageKey || typeof window === 'undefined') return;
        try {
            localStorage.setItem(storageKey, JSON.stringify(checkedItems));
        } catch {
            // ignore QuotaExceededError
        }
    }, [checkedItems, hydrated, storageKey]);

    const { totalCount, checkedCount } = useMemo(() => {
        let total = 0;
        let checked = 0;
        (packingList || []).forEach((cat, catIdx) => {
            (cat.items || []).forEach((_, itemIdx) => {
                total++;
                if (checkedItems[`${catIdx}-${itemIdx}`]) checked++;
            });
        });
        return { totalCount: total, checkedCount: checked };
    }, [packingList, checkedItems]);

    const toggleItem = (categoryIdx: number, itemIdx: number) => {
        if (onBeforeToggle && !onBeforeToggle()) {
            return;
        }
        const key = `${categoryIdx}-${itemIdx}`;
        setCheckedItems(prev => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    if (!packingList || packingList.length === 0) {
        return (
            <div className={cn('bg-white border border-zinc-200 rounded-xl p-4 flex items-center gap-3', className)}>
                <div className="w-9 h-9 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center shrink-0">
                    <Luggage className="w-4 h-4 text-zinc-500" />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold text-zinc-900">Daftar bawaan sedang disiapkan</p>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                        Miru menyusun checklist perlengkapan sesuai cuaca &amp; aktivitas destinasimu.
                    </p>
                </div>
            </div>
        );
    }

    const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0;

    return (
        <div className={cn('bg-white border border-zinc-200 rounded-xl p-4 space-y-4', className)}>
            {/* Header + progress */}
            <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200/80 flex items-center justify-center shrink-0">
                        <Luggage className="w-4 h-4 text-teal-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-bold text-zinc-950 leading-tight">Checklist Bawaan</p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                            Disesuaikan dengan cuaca &amp; rencana aktivitasmu
                        </p>
                    </div>
                    <span className="text-[11px] font-bold text-zinc-900 bg-zinc-100 border border-zinc-200 px-2.5 py-1 rounded-full shrink-0">
                        {checkedCount}/{totalCount} siap
                    </span>
                </div>

                {/* Progress bar */}
                <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                    <div
                        className="h-full rounded-full bg-teal-600 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                    />
                </div>
            </div>

            {/* Category grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {packingList.map((category, catIdx) => (
                    <div
                        key={catIdx}
                        className="bg-zinc-50/70 rounded-xl p-3.5 border border-zinc-200/80"
                    >
                        <h4 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-2.5 pb-1.5 border-b border-zinc-200/80">
                            {category.category}
                        </h4>
                        <ul className="space-y-1.5">
                            {(category.items || []).map((item, itemIdx) => {
                                const isChecked = !!checkedItems[`${catIdx}-${itemIdx}`];
                                return (
                                    <li key={itemIdx}>
                                        <button
                                            type="button"
                                            onClick={() => toggleItem(catIdx, itemIdx)}
                                            className="w-full flex items-start gap-2.5 text-left py-1 px-1.5 rounded-lg hover:bg-white transition-colors group"
                                        >
                                            <span
                                                className={cn(
                                                    'w-4 h-4 mt-0.5 shrink-0 transition-colors',
                                                    isChecked ? 'text-teal-600' : 'text-zinc-300 group-hover:text-zinc-500'
                                                )}
                                            >
                                                {isChecked ? (
                                                    <CheckCircle2 className="w-4 h-4" />
                                                ) : (
                                                    <Circle className="w-4 h-4" />
                                                )}
                                            </span>
                                            <span
                                                className={cn(
                                                    'text-[12px] font-medium leading-snug transition-all',
                                                    isChecked
                                                        ? 'text-zinc-400 line-through decoration-zinc-300'
                                                        : 'text-zinc-800 group-hover:text-zinc-950'
                                                )}
                                            >
                                                {item}
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}
