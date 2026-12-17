'use client';

import React, { useState } from 'react';
import ItineraryTimeline from '@/components/business/trip-result/ItineraryTimeline';
import DayNavigator from '@/components/business/trip-result/DayNavigator';
import ItineraryLoadingState from '@/components/business/ItineraryLoadingState';
import EnrichmentLoadingState from '@/components/business/trip-result/EnrichmentLoadingState';
import TripStatsGrid from '@/components/business/trip-result/TripStatsGrid';
import { Trip, TripPlan, ItineraryItem } from '@/types';
import { Sparkles, Send, Loader2, Lock } from 'lucide-react';

const MAX_FREE_AI_REFINES = 3;

const QUICK_REFINE_CHIPS = [
    'Buat lebih santai',
    'Tambah kuliner lokal',
    'Tambah ngopi sore',
];

interface ItineraryViewProps {
    trip: Trip;
    plan: TripPlan;
    activeDay: number;
    onDayChange: (day: number) => void;
    onReplace: (day: number, index: number) => void;
    onDelete: (day: number, index: number) => void;
    onAddBelow: (day: number, index: number, time: string) => void;
    onTimeChange?: (day: number, index: number, time: string) => void;
    onRefine?: (instruction: string) => Promise<boolean>;
    isRefining?: boolean;
    isPro?: boolean;
    selectedActivityId: string | null;
    onActivitySelect: (id: string | null) => void;
    isEnriching?: boolean;
    startTime?: number;
    onUpgrade?: () => void;
}

export default function ItineraryView({
    trip,
    plan,
    activeDay,
    onDayChange,
    onReplace,
    onDelete,
    onAddBelow,
    onTimeChange,
    onRefine,
    isRefining = false,
    isPro = false,
    selectedActivityId,
    onActivitySelect,
    isEnriching = false,
    startTime,
    onUpgrade,
}: ItineraryViewProps) {
    const [refineInput, setRefineInput] = useState('');

    const isCurating =
        trip.itinerary_status === 'pending' || trip.itinerary_status === 'generating';

    const aiEditsUsed = (trip as any).ai_edits_used || 0;
    const remainingFreeRefines = Math.max(0, MAX_FREE_AI_REFINES - aiEditsUsed);
    const isRefineLimitReached = !isPro && remainingFreeRefines <= 0;

    const dayArray = (plan?.itinerary || []).map((d: ItineraryItem) => d.day);
    const activeDayActivities = React.useMemo(
        () => plan.itinerary?.find((d: ItineraryItem) => d.day === activeDay)?.activities || [],
        [plan.itinerary, activeDay]
    );

    const submitRefine = async (instructionText: string) => {
        const clean = instructionText.trim();
        if (!clean || isRefining || !onRefine) return;
        const ok = await onRefine(clean);
        if (ok) {
            setRefineInput('');
        }
    };

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isRefineLimitReached) {
            onUpgrade?.();
            return;
        }
        await submitRefine(refineInput);
    };

    if (isCurating) {
        return <ItineraryLoadingState startTime={startTime} />;
    }

    return (
        <div className="animate-in fade-in duration-300 -mx-4 md:-mx-8">
            {/* Stats grid — 3 tiles: Aktivitas / Estimasi / Cuaca */}
            <TripStatsGrid plan={plan} destination={trip.destination} />

            {/* Day selector — sticky below tab bar */}
            <DayNavigator
                days={dayArray}
                activeDay={activeDay}
                onDayClick={onDayChange}
            />

            {/* Inline Quick AI Refine Card — connected to POST /api/v1/trips/:id/refine */}
            {onRefine && (
                <div className="px-4 md:px-8 pt-4">
                    <div className="rounded-2xl border border-zinc-200 bg-zinc-50/80 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                                <Sparkles className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                <span className="text-xs font-bold text-zinc-950 truncate">
                                    Ubah Jadwal dengan AI
                                </span>
                            </div>
                            {isPro ? (
                                <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                                    PRO · Unlimited
                                </span>
                            ) : isRefineLimitReached ? (
                                <button
                                    type="button"
                                    onClick={onUpgrade}
                                    className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-zinc-950 text-teal-300 hover:bg-zinc-800 transition-colors"
                                >
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Kuota 3/3 habis · Upgrade</span>
                                </button>
                            ) : (
                                <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-zinc-600 border border-zinc-200">
                                    Sisa {remainingFreeRefines}/{MAX_FREE_AI_REFINES} gratis
                                </span>
                            )}
                        </div>

                        <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                            <input
                                type="text"
                                value={refineInput}
                                onChange={(e) => setRefineInput(e.target.value)}
                                disabled={isRefining}
                                placeholder={`Contoh: Tambah ngopi sore di Hari ${activeDay}, atau buat lebih santai...`}
                                className="flex-1 h-10 px-3.5 rounded-xl bg-white border border-zinc-200 text-xs font-medium text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-950 disabled:opacity-60"
                            />
                            <button
                                type="submit"
                                disabled={isRefining || (!isRefineLimitReached && !refineInput.trim())}
                                className="h-10 px-3.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0"
                                aria-label="Ubah jadwal dengan AI"
                            >
                                {isRefining ? (
                                    <>
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-400" />
                                        <span className="hidden sm:inline">Menyesuaikan...</span>
                                    </>
                                ) : isRefineLimitReached ? (
                                    <>
                                        <Lock className="w-3.5 h-3.5 text-teal-400" />
                                        <span>PRO</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-3.5 h-3.5 text-teal-400" />
                                        <span className="hidden sm:inline">Ubah</span>
                                    </>
                                )}
                            </button>
                        </form>

                        {/* 1-tap suggestion chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pt-0.5">
                            {QUICK_REFINE_CHIPS.map((chip) => (
                                <button
                                    key={chip}
                                    type="button"
                                    disabled={isRefining}
                                    onClick={() => {
                                        if (isRefineLimitReached) {
                                            onUpgrade?.();
                                            return;
                                        }
                                        const scoped = `${chip} di Hari ${activeDay}`;
                                        setRefineInput(scoped);
                                        submitRefine(scoped);
                                    }}
                                    className="shrink-0 px-2.5 py-1 rounded-full bg-white border border-zinc-200 hover:border-zinc-950 text-[11px] font-semibold text-zinc-700 hover:text-zinc-950 transition-colors disabled:opacity-50"
                                >
                                    ✦ {chip}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Timeline */}
            {isEnriching && activeDayActivities.length === 0 ? (
                <div className="px-4 pt-4">
                    <EnrichmentLoadingState />
                </div>
            ) : (
                <ItineraryTimeline
                    key={`timeline-${activeDay}`}
                    plan={plan}
                    onReplace={onReplace}
                    onDelete={onDelete}
                    onAddBelow={onAddBelow}
                    onTimeChange={onTimeChange}
                    destinationName={trip.destination}
                    activeDay={activeDay}
                    selectedActivityId={selectedActivityId}
                    onActivitySelect={onActivitySelect}
                    onDayChange={onDayChange}
                    totalDays={dayArray.length}
                    startDate={trip.start_date}
                    isEnriching={isEnriching}
                    onUpgrade={onUpgrade}
                    aiEditsUsed={aiEditsUsed}
                />
            )}
        </div>
    );
}
