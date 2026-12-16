'use client';

import { useCallback } from 'react';
import { useAuth, useClerk } from '@clerk/nextjs';
import { toast } from 'sonner';
import { GuestPendingAction, setGuestPendingAction } from '@/lib/guest-draft';

/**
 * Gates protected trip mutations (Save, Magic Swap, Edit, Share, PDF, Chat) for unauthenticated guests.
 * Persists the user's intended action in localStorage and opens the Clerk Sign-In modal so
 * their generated itinerary stays intact and automatically saves upon sign-in.
 */
export function useGuestConversionGate() {
    const { isSignedIn } = useAuth();
    const { openSignIn } = useClerk();

    const requireAuthForAction = useCallback(
        (action: GuestPendingAction, toastMessage?: string): boolean => {
            if (isSignedIn) return true;

            setGuestPendingAction(action);
            if (toastMessage) {
                toast.info(toastMessage);
            }

            const redirectTarget =
                typeof window !== 'undefined' && window.location.pathname.startsWith('/trips/preview')
                    ? '/trips/preview'
                    : undefined;

            openSignIn({
                ...(redirectTarget
                    ? { forceRedirectUrl: redirectTarget, fallbackRedirectUrl: redirectTarget }
                    : {}),
            });
            return false;
        },
        [isSignedIn, openSignIn]
    );

    return { isSignedIn, requireAuthForAction };
}
