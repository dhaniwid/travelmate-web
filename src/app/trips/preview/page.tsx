'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { TripResponse } from '@/types';
import TripResult from '@/components/business/TripResult';
import TravelModeView from '@/components/trip/TravelModeView';
import ChatFab from '@/components/layout/ChatFab';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Sparkles, Lock } from 'lucide-react';
import { useAuth } from '@clerk/nextjs';
import { toast } from 'sonner';
import {
    buildPostHandoverUrl,
    getAllGuestDraftTrips,
    getGuestDraftTrip,
    GuestDraftRecord,
    setActiveGuestDraft,
} from '@/lib/guest-draft';
import { handoverAllGuestDraftsToAccount } from '@/lib/guest-handover';
import { useGuestConversionGate } from '@/hooks/useGuestConversionGate';

function PreviewPageContent() {
    const [data, setData] = useState<TripResponse | null>(null);
    const [allDrafts, setAllDrafts] = useState<GuestDraftRecord[]>([]);
    const [isHandingOver, setIsHandingOver] = useState(false);
    const handoverInFlightRef = useRef(false);
    const { isLoaded, isSignedIn, userId, getToken } = useAuth();
    const { requireAuthForAction } = useGuestConversionGate();
    const router = useRouter();
    const searchParams = useSearchParams();
    const isTravelMode = searchParams.get('mode') === 'travel';

    // 1. Load guest draft(s) from localStorage + listen for in-flight SSE logistics updates
    useEffect(() => {
        const draft = getGuestDraftTrip();
        const drafts = getAllGuestDraftTrips();
        setAllDrafts(drafts);

        if (draft?.response) {
            setData(draft.response);
        } else {
            router.replace('/explore');
            return;
        }

        const handleDraftUpdated = (event: Event) => {
            const custom = event as CustomEvent<TripResponse>;
            if (custom.detail) {
                setData(custom.detail);
                setAllDrafts(getAllGuestDraftTrips());
            }
        };

        window.addEventListener('miru:guest-draft-updated', handleDraftUpdated);
        return () => window.removeEventListener('miru:guest-draft-updated', handleDraftUpdated);
    }, [router]);

    // 2. Seamless Auto-Handover: once guest signs in via Clerk modal/OAuth, auto-save ALL drafts (#1 & #2) to DB
    useEffect(() => {
        if (!isLoaded || !isSignedIn || handoverInFlightRef.current) return;

        const drafts = getAllGuestDraftTrips();
        if (drafts.length === 0) return;

        handoverInFlightRef.current = true;
        setIsHandingOver(true);

        (async () => {
            try {
                const token = await getToken();
                if (!token) throw new Error('Token autentikasi belum tersedia');

                const result = await handoverAllGuestDraftsToAccount(token, userId || undefined);
                if (result.savedCount === 0 || !result.primaryTripId) {
                    throw new Error('Gagal menyimpan draf perjalanan');
                }

                toast.success(
                    result.savedCount > 1
                        ? `${result.savedCount} rencana perjalananmu berhasil disimpan ke akun! ✨`
                        : 'Rencana perjalanan berhasil disimpan ke akunmu! ✨'
                );
                router.replace(buildPostHandoverUrl(result.primaryTripId, result.pendingAction));
            } catch (err: any) {
                console.error('[PreviewPage] Auto-handover failed:', err);
                handoverInFlightRef.current = false;
                setIsHandingOver(false);
                toast.error('Gagal menyimpan draf otomatis', {
                    description: 'Silakan tekan tombol "Simpan" di atas untuk mencoba lagi.',
                });
            }
        })();
    }, [isLoaded, isSignedIn, userId, getToken, router]);

    if (isHandingOver) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-white px-6 text-center">
                <div className="flex flex-col items-center gap-4 max-w-xs">
                    <div className="w-14 h-14 rounded-2xl bg-zinc-950 text-white flex items-center justify-center shadow-lg">
                        <Loader2 className="w-7 h-7 animate-spin text-teal-400" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-zinc-950">Menyimpan Rencana Perjalanan...</h2>
                        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
                            Draf itinerary kamu sedang dihubungkan ke akun dan dilengkapi foto serta koordinat peta.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-white flex-col gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-zinc-950" />
                <p className="text-zinc-500 text-sm font-medium">Memuat pratinjau perjalananmu...</p>
            </div>
        );
    }

    if (isTravelMode) {
        return <TravelModeView data={data} isPreview={true} />;
    }

    return (
        <main className="min-h-screen bg-white relative">
            {/* Guest Mode Top Conversion Bar */}
            {!isSignedIn && (
                <div className="bg-zinc-950 text-white border-b border-zinc-800">
                    <div className="max-w-[480px] md:max-w-2xl lg:max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
                            <p className="text-xs font-medium text-zinc-200 truncate">
                                <span className="font-bold text-white">Pratinjau Tamu</span> · Simpan agar tidak hilang &amp; buka Magic Swap
                            </p>
                        </div>
                        <button
                            onClick={() =>
                                requireAuthForAction(
                                    { type: 'save' },
                                    allDrafts.length > 1
                                        ? `Masuk gratis untuk menyimpan ${allDrafts.length} rencana perjalananmu ke akun ✨`
                                        : 'Masuk gratis untuk menyimpan rencana perjalanan ini ke akunmu ✨'
                                )
                            }
                            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-zinc-100 text-zinc-950 text-[11px] font-bold transition-colors"
                        >
                            <Lock className="w-3 h-3 text-teal-600" />
                            {allDrafts.length > 1 ? `Simpan ${allDrafts.length} Draf` : 'Simpan Trip'}
                        </button>
                    </div>
                    {allDrafts.length > 1 && (
                        <div className="max-w-[480px] md:max-w-2xl lg:max-w-3xl mx-auto px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
                            <span className="text-[11px] text-zinc-400 font-medium shrink-0 mr-1">
                                Draf tersimpan ({allDrafts.length}):
                            </span>
                            {allDrafts.map((d) => {
                                const isActive = d.clientDraftId === data.trip.id;
                                return (
                                    <button
                                        key={d.clientDraftId}
                                        type="button"
                                        onClick={() => {
                                            const switched = setActiveGuestDraft(d.clientDraftId);
                                            if (switched) setData(switched.response);
                                        }}
                                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                                            isActive
                                                ? 'bg-teal-500 text-zinc-950'
                                                : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                                        }`}
                                    >
                                        {d.response.trip.destination} ({d.response.trip.trip_days}h)
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            <TripResult data={data} isSavedView={false} />
            <ChatFab tripId={data.trip.id} />
        </main>
    );
}

export default function PreviewPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-white flex-col gap-3">
                    <Loader2 className="w-7 h-7 animate-spin text-zinc-950" />
                    <p className="text-zinc-500 text-sm font-medium">Memuat pratinjau perjalananmu...</p>
                </div>
            }
        >
            <PreviewPageContent />
        </Suspense>
    );
}
