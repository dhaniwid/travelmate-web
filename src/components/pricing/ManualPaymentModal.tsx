'use client';

import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
    CreditCard,
    QrCode,
    Copy,
    Sparkles,
    MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUser } from "@clerk/nextjs";

interface ManualPaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function ManualPaymentModal({ isOpen, onClose }: ManualPaymentModalProps) {
    const { user } = useUser();
    const [qrSrc, setQrSrc] = useState('/images/payment-qr.png');
    const [qrError, setQrError] = useState(false);
    const [activeTab, setActiveTab] = useState('qris');

    const bankDetails = {
        name: process.env.NEXT_PUBLIC_BANK_NAME || "Bank Mandiri",
        accountNumber: process.env.NEXT_PUBLIC_BANK_ACCOUNT_NO || "1234-5678-9012",
        accountHolder: process.env.NEXT_PUBLIC_BANK_HOLDER_NAME || "NAMA PEMILIK REKENING",
        amount: "Rp 29.000",
    };

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        toast.success(`${label} disalin!`);
    };

    const userEmail = user?.primaryEmailAddress?.emailAddress || "[Email Akun]";

    const handleWhatsAppConfirm = () => {
        const userName = user?.fullName || "[Nama]";
        const text = encodeURIComponent(
            `Halo Miru! Saya sudah bayar PRO Trip Pass (Rp 29.000 / 30 Hari Akses Penuh).\nNama: ${userName}\nEmail akun: ${userEmail}\nMetode: ${activeTab === 'qris' ? 'QRIS' : 'Transfer Bank'}`
        );
        window.open(`https://wa.me/628112228852?text=${text}`, '_blank');
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md rounded-2xl border border-zinc-200 shadow-2xl overflow-hidden p-0 bg-white flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="bg-zinc-950 p-5 text-white relative shrink-0">
                    <div className="flex justify-between items-start gap-3">
                        <div className="space-y-1">
                            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-white">
                                <Sparkles className="w-4 h-4 text-teal-400" />
                                PRO Trip Pass
                            </DialogTitle>
                            <DialogDescription className="text-zinc-400 text-xs font-medium">
                                Sekali Bayar per Akun · 30 Hari Akses Penuh
                            </DialogDescription>
                        </div>
                        <div className="text-right shrink-0">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-400 block">
                                Total Bayar
                            </span>
                            <span className="text-xl font-black text-white">{bankDetails.amount}</span>
                        </div>
                    </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5 min-h-[280px]">
                    <Tabs defaultValue="qris" onValueChange={setActiveTab} className="w-full">
                        <TabsList className="grid w-full grid-cols-2 rounded-xl bg-zinc-100 p-1 h-11">
                            <TabsTrigger
                                value="qris"
                                className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-zinc-950 data-[state=active]:shadow-sm font-bold text-xs gap-1.5"
                            >
                                <QrCode className="w-3.5 h-3.5" />
                                Scan QRIS
                            </TabsTrigger>
                            <TabsTrigger
                                value="bank"
                                className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-zinc-950 data-[state=active]:shadow-sm font-bold text-xs gap-1.5"
                            >
                                <CreditCard className="w-3.5 h-3.5" />
                                Transfer Bank
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="qris" className="mt-4 animate-in fade-in duration-200">
                            <div className="bg-zinc-50 rounded-2xl p-5 border border-dashed border-zinc-200 flex flex-col items-center gap-3.5">
                                <div className="w-52 h-52 bg-white rounded-xl border border-zinc-200 flex items-center justify-center shadow-sm relative overflow-hidden">
                                    {!qrError ? (
                                        <img
                                            src={qrSrc}
                                            alt="Scan QRIS Miru Travel"
                                            className="w-full max-w-[240px] mx-auto rounded-lg object-contain p-2"
                                            onError={() => {
                                                if (qrSrc.endsWith('.png')) {
                                                    setQrSrc('/images/payment-qr.jpg');
                                                } else {
                                                    setQrError(true);
                                                }
                                            }}
                                        />
                                    ) : (
                                        <div className="flex flex-col items-center gap-2 text-zinc-300">
                                            <QrCode className="w-14 h-14" />
                                            <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                                                QR Tidak Tersedia
                                            </span>
                                        </div>
                                    )}
                                </div>
                                <div className="text-center space-y-1">
                                    <p className="text-xs font-bold text-zinc-900">QRIS MERCHANT: MIRU VOYAGER</p>
                                    <p className="text-[11px] text-teal-700 font-semibold">
                                        Scan via GoPay / OVO / Dana / ShopeePay / Mobile Banking
                                    </p>
                                    <p className="text-[10px] text-zinc-400">
                                        Tip: Tekan &amp; tahan gambar QR untuk menyimpan
                                    </p>
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="bank" className="mt-4 animate-in fade-in duration-200">
                            <div className="space-y-2.5">
                                <DetailRow label="Nama Bank" value={bankDetails.name} />
                                <DetailRow
                                    label="Nomor Rekening"
                                    value={bankDetails.accountNumber}
                                    onCopy={() => copyToClipboard(bankDetails.accountNumber, "Nomor rekening")}
                                />
                                <DetailRow label="Atas Nama" value={bankDetails.accountHolder} />
                                <DetailRow
                                    label="Nominal Transfer"
                                    value={bankDetails.amount}
                                    onCopy={() => copyToClipboard("29000", "Nominal")}
                                />
                            </div>
                        </TabsContent>
                    </Tabs>

                    <div className="bg-amber-50 rounded-xl p-3.5 border border-amber-200/70">
                        <div className="flex gap-2.5">
                            <div className="bg-amber-100 rounded-full h-5 w-5 flex items-center justify-center shrink-0 mt-0.5">
                                <span className="text-amber-700 text-[11px] font-black">!</span>
                            </div>
                            <p className="text-[11px] text-amber-900 font-medium leading-relaxed">
                                Simpan screenshot bukti bayar lalu kirim via WhatsApp di bawah untuk aktivasi <strong>PRO Trip Pass (30 hari akses penuh)</strong>.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-5 pt-3 border-t border-zinc-100 bg-white shrink-0 space-y-2.5">
                    <Button
                        onClick={handleWhatsAppConfirm}
                        className="w-full h-12 rounded-xl bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
                    >
                        <MessageCircle className="w-4 h-4" />
                        Konfirmasi Pembayaran via WhatsApp
                    </Button>
                    <p className="text-center text-[10px] text-zinc-400 font-semibold">
                        Aktivasi manual 10–30 menit · Tanpa perpanjangan otomatis
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}

function DetailRow({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
    return (
        <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 border border-zinc-200/80">
            <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider leading-none mb-1">{label}</p>
                <p className="text-sm font-bold text-zinc-900 leading-none">{value}</p>
            </div>
            {onCopy && (
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={onCopy}
                    className="h-8 w-8 rounded-lg hover:bg-zinc-200 text-zinc-500 hover:text-zinc-950 transition-colors shrink-0"
                    aria-label={`Salin ${label}`}
                >
                    <Copy className="w-3.5 h-3.5" />
                </Button>
            )}
        </div>
    );
}
