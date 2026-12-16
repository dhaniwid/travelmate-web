'use client';

import { useEffect, useRef } from 'react';
import { useAuth } from '@clerk/nextjs';
import { usePathname, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getAllGuestDraftTrips } from '@/lib/guest-draft';
import { handoverAllGuestDraftsToAccount } from '@/lib/guest-handover';

/**
 * Global background sync: whenever a guest signs in on ANY route (e.g., from GuestQuotaModal
 * on /explore/[destination] or after OAuth redirect), all locally stored guest drafts
 * (from attempt #1 and #2) are automatically saved to the user's profile.
 *
 * `/trips/preview` and `/dashboard` handle their own navigation/UI state while sharing the
 * same singleton handover promise so drafts are never duplicated.
 */
export default function GuestDraftAutoSync() {
    const { isLoaded, isSignedIn, userId, getToken } = useAuth();
    const pathname = usePathname();
    const router = useRouter();
    const attemptedForUserRef = useRef<string | null>(null);

    useEffect(() => {
        if (!isLoaded || !isSignedIn || !userId) return;
        // Let PreviewPage & DashboardPage orchestrate their own redirect/toast UX
        if (pathname?.startsWith('/trips/preview') || pathname?.startsWith('/dashboard')) {
            return;
        }

        const drafts = getAllGuestDraftTrips();
        if (drafts.length === 0) return;

        const key = `${userId}:${drafts.map((d) => d.clientDraftId).join(',')}`;
        if (attemptedForUserRef.current === key) return;
        attemptedForUserRef.current = key;

        (async () => {
            try {
                const token = await getToken();
                if (!token) return;
                const result = await handoverAllGuestDraftsToAccount(token, userId);
                if (result.savedCount > 0) {
                    const destList = result.savedDestinations.join(', ');
                    toast.success(
                        result.savedCount > 1
                            ? `${result.savedCount} draf itinerary (${destList}) otomatis tersimpan ke profilmu! ✨`
                            : `Draf itinerary ${destList || 'kamu'} otomatis tersimpan ke profilmu! ✨`,
                        {
                            action: {
                                label: 'Lihat Trip',
                                onClick: () =>
                                    router.push(
                                        result.savedCount > 1
                                            ? '/dashboard'
                                            : `/trips/${result.primaryTripId}`
                                    ),
                            },
                        }
                    );
                }
            } catch (err) {
                console.error('[GuestDraftAutoSync] Failed to auto-save guest drafts:', err);
                attemptedForUserRef.current = null;
            }
        })();
    }, [isLoaded, isSignedIn, userId, pathname, getToken, router]);

    return null;
}
