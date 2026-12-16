'use client';

import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from '@/components/ui/button';
import { Sparkles, Check } from 'lucide-react';
import ManualPaymentModal from '@/components/pricing/ManualPaymentModal';

interface UpgradeModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    message?: string;
}

export default function UpgradeModal({
    isOpen,
    onClose,
    title = "Upgrade ke PRO Trip Pass ✨",
    message = "Buka seluruh fitur perencanaan perjalanan Miru selama 30 hari penuh — sekali bayar, tanpa langganan otomatis."
}: UpgradeModalProps) {
    const [showPayment, setShowPayment] = useState(false);

    const handleUpgrade = () => {
        onClose();
        setShowPayment(true);
    };

    return (
        <>
            <Dialog open={isOpen} onOpenChange={onClose}>
                <DialogContent className="sm:max-w-[440px] rounded-2xl p-0 overflow-hidden border border-zinc-200 shadow-2xl bg-white">
                    <div className="relative">
                        {/* Header — Uber Light high-contrast */}
                        <div className="bg-zinc-950 px-6 pt-7 pb-6 text-center relative overflow-hidden">
                            <div className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full mb-3">
                                <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                                <span className="text-[11px] font-bold text-teal-300 uppercase tracking-wider">PRO Trip Pass</span>
                            </div>
                            <DialogHeader>
                                <DialogTitle className="text-xl font-bold text-white text-center leading-snug">
                                    {title}
                                </DialogTitle>
                                <DialogDescription className="text-zinc-400 text-center text-xs font-medium mt-1.5 leading-relaxed">
                                    {message}
                                </DialogDescription>
                            </DialogHeader>
                        </div>

                        <div className="p-6 space-y-5">
                            <div className="space-y-3">
                                {[
                                    'Durasi trip panjang hingga 14 hari (Gratis maks. 5 hari)',
                                    'Magic Swap tanpa batas di setiap trip (Gratis maks. 2x/trip)',
                                    'Kolaborasi trip bareng teman & keluarga (Editor/Viewer)',
                                    'Miru AI Chat tanpa batas & Export PDF siap cetak',
                                    'Rekomendasi area & daftar hotel pilihan terbuka penuh',
                                ].map((benefit) => (
                                    <div key={benefit} className="flex items-start gap-2.5">
                                        <div className="mt-0.5 bg-teal-50 border border-teal-200 rounded-full p-1 shrink-0">
                                            <Check className="w-3 h-3 text-teal-600" />
                                        </div>
                                        <p className="text-xs font-semibold text-zinc-700 leading-snug">{benefit}</p>
                                    </div>
                                ))}
                            </div>

                            {/* Price callout — consistent across UpgradeModal & ManualPaymentModal */}
                            <div className="bg-zinc-50 rounded-xl px-4 py-3.5 text-center border border-zinc-200">
                                <p className="text-[11px] text-teal-700 font-bold uppercase tracking-wider">
                                    PRO Trip Pass
                                </p>
                                <p className="text-3xl font-black text-zinc-950 mt-1 tracking-tight">
                                    Rp 29.000
                                </p>
                                <p className="text-xs font-semibold text-zinc-700 mt-0.5">
                                    Sekali Bayar per Akun · 30 Hari Akses Penuh
                                </p>
                                <p className="text-[11px] text-zinc-500 mt-1">
                                    Bayar via QRIS atau Transfer Bank · Tanpa perpanjangan otomatis
                                </p>
                            </div>

                            <div className="flex flex-col gap-2">
                                <Button
                                    onClick={handleUpgrade}
                                    className="w-full bg-zinc-950 hover:bg-zinc-800 text-white font-bold py-5 rounded-xl transition-all active:scale-[0.99] text-sm"
                                >
                                    Aktifkan PRO Trip Pass →
                                </Button>
                                <Button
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

            {/* QRIS / Bank Transfer payment modal */}
            <ManualPaymentModal
                isOpen={showPayment}
                onClose={() => setShowPayment(false)}
            />
        </>
    );
}
