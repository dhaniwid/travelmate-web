'use client';

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Trash2, Crown, Lock, Sparkles, Copy, Check } from 'lucide-react';
import { collaborationService } from '@/services/collaborationService';
import { Collaborator } from '@/types';
import { toast } from 'sonner';
import { useAuth, useUser } from '@clerk/nextjs';

interface ShareModalProps {
    isOpen: boolean;
    onClose: () => void;
    tripId: string;
    currentUserRole?: string; // e.g. 'owner', 'editor'
    currentUserId?: string;
    isPro?: boolean;
    onUpgrade?: () => void;
}

export default function ShareModal({
    isOpen,
    onClose,
    tripId,
    currentUserRole,
    currentUserId,
    isPro = false,
    onUpgrade,
}: ShareModalProps) {
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('editor');
    const [isLoading, setIsLoading] = useState(false);
    const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
    const [isFetching, setIsFetching] = useState(true);
    const { getToken } = useAuth();
    const { user } = useUser();
    const [isCopied, setIsCopied] = useState(false);

    useEffect(() => {
        if (isOpen) {
            fetchCollaborators();
        }
    }, [isOpen, tripId]);

    const fetchCollaborators = async () => {
        try {
            setIsFetching(true);
            const token = await getToken();
            const data = await collaborationService.getCollaborators(token || '', tripId);
            setCollaborators(data || []);
        } catch (error) {
            console.error('Failed to fetch collaborators', error);
        } finally {
            setIsFetching(false);
        }
    };

    const handleInvite = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        if (!isPro) {
            onUpgrade?.();
            return;
        }

        try {
            setIsLoading(true);
            const token = await getToken();
            await collaborationService.inviteUser(token || '', tripId, email, role);
            toast.success('Undangan kolaborator berhasil dikirim! ✨');
            setEmail('');
            fetchCollaborators();
        } catch (error: any) {
            if (error?.response?.status === 403 && error?.response?.data?.code === 'premium_feature') {
                onUpgrade?.();
                return;
            }
            const msg = error.response?.data?.message || 'Gagal mengundang pengguna. Pastikan email sudah terdaftar di Miru.';
            toast.error(msg);
        } finally {
            setIsLoading(false);
        }
    };

    const handleRemove = async (userId: string) => {
        if (!confirm('Yakin ingin menghapus kolaborator ini?')) return;
        try {
            const token = await getToken();
            await collaborationService.removeCollaborator(token || '', tripId, userId);
            toast.success('Kolaborator dihapus.');
            setCollaborators(prev => prev.filter(c => c.user_id !== userId));
        } catch {
            toast.error('Gagal menghapus kolaborator.');
        }
    };

    const handleLeave = async () => {
        if (!confirm('Yakin ingin keluar dari trip ini?')) return;
        try {
            if (currentUserId) {
                const token = await getToken();
                await collaborationService.removeCollaborator(token || '', tripId, currentUserId);
                toast.success('Kamu telah keluar dari trip ini.');
                onClose();
            }
        } catch {
            toast.error('Gagal keluar dari trip.');
        }
    };

    const canInvite = currentUserRole === 'owner' || currentUserRole === 'editor';
    const isOwner = currentUserRole === 'owner';

    const handleCopyLink = () => {
        if (typeof window === 'undefined') return;
        const url = `${window.location.origin}/share/${tripId}`;
        navigator.clipboard.writeText(url);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
        toast.success('Link publik disalin! 🔗');
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-md bg-white border-zinc-200 rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="text-lg font-bold text-zinc-950">Bagikan &amp; Kolaborasi Trip</DialogTitle>
                </DialogHeader>

                {/* Public Read-Only Link — 100% Free */}
                <div className="space-y-2 pb-4 border-b border-zinc-100">
                    <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Link Publik (Lihat Saja)</h4>
                        <span className="text-[10px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                            Gratis
                        </span>
                    </div>
                    <div className="flex gap-2">
                        <Input
                            readOnly
                            value={typeof window !== 'undefined' ? `${window.location.origin}/share/${tripId}` : ''}
                            className="flex-1 bg-zinc-50 border-zinc-200 text-zinc-600 font-mono text-xs rounded-xl"
                        />
                        <Button
                            onClick={handleCopyLink}
                            variant="outline"
                            className="min-w-[84px] rounded-xl border-zinc-200 text-zinc-900 font-bold text-xs gap-1.5 hover:bg-zinc-100"
                        >
                            {isCopied ? <><Check className="w-3.5 h-3.5 text-teal-600" /> Disalin</> : <><Copy className="w-3.5 h-3.5" /> Salin</>}
                        </Button>
                    </div>
                </div>

                {/* Invite Collaborator — PRO Feature */}
                {canInvite && (
                    <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Undang Kolaborator</h4>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-zinc-950 px-2 py-0.5 rounded-full">
                                <Sparkles className="w-2.5 h-2.5 text-teal-400" /> PRO
                            </span>
                        </div>

                        {isPro ? (
                            <form onSubmit={handleInvite} className="flex gap-2">
                                <Input
                                    placeholder="Alamat email teman..."
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="flex-1 rounded-xl border-zinc-200 bg-zinc-50 focus:bg-white text-sm"
                                />
                                <Select value={role} onValueChange={setRole}>
                                    <SelectTrigger className="w-[104px] rounded-xl border-zinc-200 text-xs font-semibold">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-white">
                                        <SelectItem value="editor">Editor</SelectItem>
                                        <SelectItem value="viewer">Viewer</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Button
                                    type="submit"
                                    disabled={isLoading}
                                    className="rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold px-4"
                                >
                                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Undang'}
                                </Button>
                            </form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => onUpgrade?.()}
                                className="w-full flex items-center gap-3 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 hover:border-zinc-950 transition-colors text-left"
                            >
                                <div className="w-9 h-9 rounded-lg bg-zinc-950 flex items-center justify-center shrink-0">
                                    <Lock className="w-4 h-4 text-teal-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold text-zinc-950">Edit bareng teman &amp; keluarga</p>
                                    <p className="text-[11px] text-zinc-500 mt-0.5">
                                        Upgrade ke PRO Trip Pass untuk mengundang editor &amp; kolaborator.
                                    </p>
                                </div>
                                <span className="shrink-0 text-[11px] font-bold text-white bg-zinc-950 px-3 py-1.5 rounded-full">
                                    Upgrade →
                                </span>
                            </button>
                        )}
                    </div>
                )}

                <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500">Orang dengan akses</h4>
                    {isFetching ? (
                        <div className="flex justify-center p-4"><Loader2 className="w-5 h-5 animate-spin text-zinc-400" /></div>
                    ) : (
                        <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                            {currentUserRole === 'owner' && user && (
                                <div className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-zinc-950 text-white flex items-center justify-center text-xs font-bold overflow-hidden">
                                            {user.imageUrl ? (
                                                <img src={user.imageUrl} alt={user.fullName || 'Owner'} className="w-full h-full object-cover" />
                                            ) : (
                                                (user.firstName?.[0]?.toUpperCase() || 'O')
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-zinc-950 leading-tight">
                                                {user.fullName || 'Kamu'} <span className="text-zinc-400 font-normal ml-1">(Kamu)</span>
                                            </p>
                                            <p className="text-[11px] text-zinc-500">{user.primaryEmailAddress?.emailAddress}</p>
                                        </div>
                                    </div>
                                    <span className="text-[10px] px-2 py-1 rounded-full font-bold flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200">
                                        <Crown className="w-3 h-3 text-amber-600" />
                                        Pemilik
                                    </span>
                                </div>
                            )}

                            {collaborators?.filter(c => c.user_id !== currentUserId).map((collab) => (
                                <div key={collab.id} className="flex items-center justify-between p-2.5 rounded-xl hover:bg-zinc-50 transition-colors border border-transparent hover:border-zinc-200">
                                    <div className="flex items-center gap-3">
                                        <div className="w-8 h-8 rounded-full bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center text-xs font-bold overflow-hidden">
                                            {collab.user?.avatar_url ? (
                                                <img src={collab.user.avatar_url} alt={collab.user.name} className="w-full h-full object-cover" />
                                            ) : (
                                                (collab.user?.name?.[0]?.toUpperCase() || '?')
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-zinc-950 leading-tight">
                                                {collab.user?.name || 'Pengguna'}
                                            </p>
                                            <p className="text-[11px] text-zinc-500">{collab.user?.email || '-'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <span className="text-[10px] px-2 py-1 rounded-full font-bold capitalize bg-zinc-100 text-zinc-700">
                                            {collab.role}
                                        </span>
                                        {isOwner && collab.role !== 'owner' && (
                                            <Button variant="ghost" size="icon" className="h-7 w-7 text-zinc-400 hover:text-rose-600 hover:bg-rose-50" onClick={() => handleRemove(collab.user_id)}>
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {!isOwner && (
                    <div className="mt-2 pt-3 border-t border-zinc-100 flex justify-end">
                        <Button variant="outline" size="sm" className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 rounded-xl text-xs font-bold" onClick={handleLeave}>
                            Keluar dari Trip
                        </Button>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
