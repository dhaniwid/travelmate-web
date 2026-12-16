import {
    buildSavePayloadFromGuestDraft,
    clearGuestDraftTrip,
    clearGuestUsage,
    getAllGuestDraftTrips,
    getGuestDraftTrip,
    GuestPendingAction,
    removeGuestDraftTrip,
} from '@/lib/guest-draft';
import { tripService } from '@/services/trip';

export interface GuestHandoverResult {
    savedCount: number;
    savedTripIds: string[];
    savedDestinations: string[];
    primaryTripId: string | null;
    pendingAction?: GuestPendingAction;
    failedCount: number;
}

let inFlightHandover: Promise<GuestHandoverResult> | null = null;

/**
 * Automatically saves ALL stored guest drafts (from attempt #1 and #2) in localStorage
 * to the authenticated user's profile via POST /api/v1/trips/save.
 *
 * Protected by a module-level singleton promise so concurrent callers
 * (e.g., Global AutoSync + DashboardPage or PreviewPage) never double-save.
 */
export function handoverAllGuestDraftsToAccount(
    token: string,
    userId?: string
): Promise<GuestHandoverResult> {
    if (inFlightHandover) {
        return inFlightHandover;
    }

    inFlightHandover = (async (): Promise<GuestHandoverResult> => {
        const drafts = getAllGuestDraftTrips();
        if (drafts.length === 0) {
            clearGuestUsage();
            return {
                savedCount: 0,
                savedTripIds: [],
                savedDestinations: [],
                primaryTripId: null,
                failedCount: 0,
            };
        }

        const activeDraft = getGuestDraftTrip();
        const activeDraftId = activeDraft?.clientDraftId || drafts[0].clientDraftId;
        const pendingAction = activeDraft?.pendingAction || drafts.find((d) => d.pendingAction)?.pendingAction;

        const savedTripIds: string[] = [];
        const savedDestinations: string[] = [];
        let primaryTripId: string | null = null;
        let failedCount = 0;

        // Save each stored draft (attempt #1 and #2) sequentially to avoid DB contention
        for (const draft of drafts) {
            try {
                const payload = buildSavePayloadFromGuestDraft(draft, userId);
                const saved = await tripService.saveTrip(payload, token);
                const savedId = saved?.trip_id || draft.clientDraftId;
                savedTripIds.push(savedId);
                if (draft.response.trip?.destination) {
                    savedDestinations.push(draft.response.trip.destination);
                }
                if (draft.clientDraftId === activeDraftId || !primaryTripId) {
                    primaryTripId = savedId;
                }
                // Remove each successfully saved draft immediately so retries won't duplicate
                removeGuestDraftTrip(draft.clientDraftId);
            } catch (err) {
                console.error(
                    `[guest-handover] Failed to save guest draft ${draft.clientDraftId}:`,
                    err
                );
                failedCount += 1;
            }
        }

        if (failedCount === 0) {
            clearGuestDraftTrip();
            clearGuestUsage();
        }

        const result: GuestHandoverResult = {
            savedCount: savedTripIds.length,
            savedTripIds,
            savedDestinations,
            primaryTripId,
            pendingAction,
            failedCount,
        };

        if (typeof window !== 'undefined' && savedTripIds.length > 0) {
            window.dispatchEvent(new CustomEvent('miru:guest-handover-complete', { detail: result }));
        }

        return result;
    })().finally(() => {
        inFlightHandover = null;
    });

    return inFlightHandover;
}
