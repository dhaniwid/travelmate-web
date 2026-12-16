'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useClerk } from '@clerk/nextjs';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Sparkles, Check, BookmarkCheck, ArrowRight } from 'lucide-react';
import {
    GUEST_GENERATE_LIMIT,
    getAllGuestDraftTrips,
    GuestDraftRecord,
} from '@/lib/guest-draft';

interface GuestQuotaModalProps {
    isOpen: boolean;
    onClose: () => void;
    redirectUrl?: string;
}

export default function GuestQuotaModal({
    isOpen,
    onClose,
    redirectUrl,
}: GuestQuotaModalProps) {
    const { openSignIn, openSignUp } = useClerk();
    const router = useRouter();
    const [savedDrafts, setSavedDrafts] = useState<GuestDraftRecord[]>([]);

    useEffect(() => {
        if (isOpen) {
            setSavedDrafts(getAllGuestDraftTrips());
        }
    }, [isOpen]);

    const resolvedRedirect =
        redirectUrl ||
        (typeof window !== 'undefined' ? window.location.pathname : '/dashboard');

    const handleOpenAuth = (mode: 'sign-up' | 'sign-in') => {
        // Close Radix Dialog first so its focus-trap/overlay never blocks Clerk's modal
        onClose();
        window.setTimeout(() => {
            const opts = {
                fallbackRedirectUrl: resolvedRedirect,
                forceRedirectUrl: resolvedRedirect,
            };
            if (mode === 'sign-up') {
                openSignUp(opts);
            } else {
                openSignIn(opts);
            }
        }, 60);
    };

    const handleViewDraft = () => {
        onClose();
        router.push('/trips/preview');
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="sm:max-w-[440px] rounded-2xl p-0 overflow-hidden border border-zinc-200 shadow-2xl bg-white">
                <div className="relative">
                    {/* Header — Uber Light high-contrast */}
                    <div className="bg-zinc-950 px-6 pt-7 pb-6 text-center relative overflow-hidden">
                        <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full mb-3">
                            <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                            <span className="text-[11px] font-bold text-teal-300 uppercase tracking-wider">
                                Kuota Tamu Tercapai · {GUEST_GENERATE_LIMIT}/{GUEST_GENERATE_LIMIT}
                            </span>
                        </div>
                        <DialogHeader>
                            <DialogTitle className="text-xl font-bold text-white text-center leading-snug">
                                Batas {GUEST_GENERATE_LIMIT}x percobaan tamu tercapai
                            </DialogTitle>
                            <DialogDescription className="text-zinc-300 text-center text-xs font-medium mt-1.5 leading-relaxed">
                                Masuk atau buat akun gratis untuk lanjut generate &amp; simpan itinerary-mu tanpa kehilangan draf sebelumnya.
                            </DialogDescription>
                        </DialogHeader>
                    </div>

                    <div className="p-6 space-y-5">
                        {/* Saved local drafts reassurance */}
                        {savedDrafts.length > 0 && (
                            <div className="rounded-xl bg-teal-50/80 border border-teal-200/80 px-4 py-3 space-y-2">
                                <div className="flex items-start gap-2.5">
                                    <BookmarkCheck className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-bold text-teal-950">
                                            {savedDrafts.length} draf itinerary tersimpan aman
                                        </p>
                                        <p className="text-[11px] text-teal-800 mt-0.5 leading-relaxed">
                                            Otomatis masuk ke profilmu begitu kamu login atau daftar:
                                        </p>
                                    </div>
                                </div>
                                <div className="flex flex-wrap gap-1.5 pl-6">
                                    {savedDrafts.map((draft) => (
                                        <span
                                            key={draft.clientDraftId}
                                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white text-teal-900 border border-teal-200"
                                        >
                                            {draft.response.trip.destination} · {draft.response.trip.trip_days} hari
                                        </span>
                                    ))}
                                </div>
                                <div className="pl-6 pt-0.5">
                                    <button
                                        type="button"
                                        onClick={handleViewDraft}
                                        className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 hover:text-teal-900 underline underline-offset-2"
                                    >
                                        Lihat pratinjau draf terakhir
                                        <ArrowRight className="w-3 h-3" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Benefits */}
                        <div className="space-y-2.5">
                            {[
                                'Lanjut generate itinerary baru untuk destinasi mana pun — gratis',
                                'Semua draf dari percobaan ke-1 & ke-2 otomatis tersimpan ke profil',
                                'Buka fitur Magic Swap, Checklist Packing, & Bagikan Rencana',
                            ].map((benefit) => (
                                <div key={benefit} className="flex items-start gap-2.5">
                                    <div className="mt-0.5 bg-zinc-100 border border-zinc-200 rounded-full p-1 shrink-0">
                                        <Check className="w-3 h-3 text-teal-600" />
                                    </div>
                                    <p className="text-xs font-semibold text-zinc-700 leading-snug">
                                        {benefit}
                                    </p>
                                </div>
                            ))}
                        </div>

                        {/* CTA Buttons */}
                        <div className="flex flex-col gap-2 pt-1">
                            <Button
                                type="button"
                                onClick={() => handleOpenAuth('sign-up')}
                                className="w-full bg-zinc-950 hover:bg-zinc-800 text-white font-bold py-5 rounded-xl transition-all active:scale-[0.99] text-sm"
                            >
                                Buat Akun Gratis →
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleOpenAuth('sign-in')}
                                className="w-full border-zinc-200 text-zinc-900 hover:bg-zinc-50 font-semibold py-4 rounded-xl text-xs"
                            >
                                Sudah punya akun? Masuk
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={onClose}
                                className="w-full text-zinc-500 hover:text-zinc-900 font-semibold text-xs"
                            >
                                Nanti saja
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
