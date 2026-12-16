import { TripResponse, TripPlan } from '@/types';

const GUEST_SESSION_KEY = 'miru_guest_session_id';
const GUEST_DRAFT_KEY = 'miru_guest_draft';
const GUEST_DRAFTS_LIST_KEY = 'miru_guest_drafts';
const LEGACY_GUEST_DRAFT_KEY = 'miru_guest_trip_draft';
const GUEST_USAGE_KEY = 'miru_guest_usage_v2';
const LEGACY_GUEST_USAGE_KEY = 'miru_guest_usage';

export const GUEST_GENERATE_LIMIT = 2;
const GUEST_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_STORED_DRAFTS = 5;

export type GuestPendingActionType =
    | 'save'
    | 'swap'
    | 'add'
    | 'delete'
    | 'share'
    | 'pdf'
    | 'packing'
    | 'chat';

export interface GuestPendingAction {
    type: GuestPendingActionType;
    day?: number;
    index?: number;
}

export interface GuestDraftRecord {
    clientDraftId: string;
    response: TripResponse;
    pendingAction?: GuestPendingAction;
    createdAt: number;
    expiresAt: number;
}

export interface GuestUsageState {
    count: number;
    limit: number;
    remaining: number;
    windowStart: number;
}

function generateUUID(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

/**
 * Returns a persistent browser-level Guest Session ID (UUID) sent via X-Guest-Session-ID.
 */
export function getOrCreateGuestSessionId(): string {
    if (typeof window === 'undefined') return '';
    try {
        let existing = localStorage.getItem(GUEST_SESSION_KEY);
        if (!existing) {
            existing = generateUUID();
            localStorage.setItem(GUEST_SESSION_KEY, existing);
        }
        return existing;
    } catch {
        return generateUUID();
    }
}

/**
 * Reads the rolling 24-hour guest generation quota state from localStorage.
 * Automatically clears legacy single-use key (`miru_guest_usage`) so guests always get 2x attempts.
 */
export function getGuestUsage(): GuestUsageState {
    const defaultState: GuestUsageState = {
        count: 0,
        limit: GUEST_GENERATE_LIMIT,
        remaining: GUEST_GENERATE_LIMIT,
        windowStart: Date.now(),
    };
    if (typeof window === 'undefined') return defaultState;

    try {
        // Clean legacy 1x usage flag so old browsers are not falsely capped at 1x
        if (localStorage.getItem(LEGACY_GUEST_USAGE_KEY) !== null) {
            localStorage.removeItem(LEGACY_GUEST_USAGE_KEY);
        }

        const raw = localStorage.getItem(GUEST_USAGE_KEY);
        if (!raw) return defaultState;

        const parsed = JSON.parse(raw) as { count?: number; windowStart?: number; limit?: number };
        const windowStart = typeof parsed.windowStart === 'number' ? parsed.windowStart : 0;
        const limit = typeof parsed.limit === 'number' && parsed.limit > 0 ? parsed.limit : GUEST_GENERATE_LIMIT;

        if (!windowStart || Date.now() - windowStart >= GUEST_WINDOW_MS) {
            localStorage.removeItem(GUEST_USAGE_KEY);
            return defaultState;
        }

        const count = Math.max(0, Math.min(limit, typeof parsed.count === 'number' ? parsed.count : 0));
        return {
            count,
            limit,
            remaining: Math.max(0, limit - count),
            windowStart,
        };
    } catch {
        return defaultState;
    }
}

/**
 * Records a successful guest generation in localStorage, syncing with backend X-Guest-Used / X-Guest-Limit headers when provided.
 */
export function recordGuestGenerationSuccess(serverUsed?: number | null, serverLimit?: number | null): GuestUsageState {
    const current = getGuestUsage();
    const limit =
        typeof serverLimit === 'number' && serverLimit > 0
            ? serverLimit
            : GUEST_GENERATE_LIMIT;
    const nextCount =
        typeof serverUsed === 'number' && serverUsed >= 0
            ? Math.min(limit, Math.max(serverUsed, current.count + 1))
            : Math.min(limit, current.count + 1);
    const windowStart = current.count === 0 ? Date.now() : current.windowStart;

    const next: GuestUsageState = {
        count: nextCount,
        limit,
        remaining: Math.max(0, limit - nextCount),
        windowStart,
    };

    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(GUEST_USAGE_KEY, JSON.stringify(next));
            localStorage.removeItem(LEGACY_GUEST_USAGE_KEY);
        } catch {
            // ignore
        }
    }
    return next;
}

/**
 * Marks guest quota as exhausted locally when backend returns 429 guest_quota_exceeded.
 */
export function markGuestQuotaExhausted(limit = GUEST_GENERATE_LIMIT): GuestUsageState {
    const current = getGuestUsage();
    const next: GuestUsageState = {
        count: limit,
        limit,
        remaining: 0,
        windowStart: current.windowStart || Date.now(),
    };
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem(GUEST_USAGE_KEY, JSON.stringify(next));
            localStorage.removeItem(LEGACY_GUEST_USAGE_KEY);
        } catch {
            // ignore
        }
    }
    return next;
}

/**
 * Returns true if the guest has already used all 2 free generations within the 24h window.
 */
export function isGuestQuotaReached(): boolean {
    const usage = getGuestUsage();
    return usage.count >= usage.limit;
}

/**
 * Clears local guest quota counter (e.g. after user signs in).
 */
export function clearGuestUsage(): void {
    if (typeof window === 'undefined') return;
    try {
        localStorage.removeItem(GUEST_USAGE_KEY);
        localStorage.removeItem(LEGACY_GUEST_USAGE_KEY);
    } catch {
        // ignore
    }
}

function isValidDraft(record: any): record is GuestDraftRecord {
    if (!record?.response?.trip || !record?.response?.plan) return false;
    if (record.expiresAt && Date.now() > record.expiresAt) return false;
    return true;
}

function readDraftListRaw(): GuestDraftRecord[] {
    if (typeof window === 'undefined') return [];
    const results: GuestDraftRecord[] = [];
    const seen = new Set<string>();

    const pushIfValid = (item: any) => {
        if (!isValidDraft(item)) return;
        const id = item.clientDraftId || item.response?.trip?.id;
        if (!id || seen.has(id)) return;
        seen.add(id);
        results.push({ ...item, clientDraftId: id });
    };

    try {
        const listRaw = localStorage.getItem(GUEST_DRAFTS_LIST_KEY);
        if (listRaw) {
            const parsed = JSON.parse(listRaw);
            if (Array.isArray(parsed)) {
                parsed.forEach(pushIfValid);
            }
        }
    } catch {
        // ignore malformed list
    }

    // Also include single active/legacy draft if not already in the list
    try {
        const activeRaw = localStorage.getItem(GUEST_DRAFT_KEY) || localStorage.getItem(LEGACY_GUEST_DRAFT_KEY);
        if (activeRaw) {
            pushIfValid(JSON.parse(activeRaw));
        }
    } catch {
        // ignore
    }

    return results.slice(0, MAX_STORED_DRAFTS);
}

function writeDraftList(drafts: GuestDraftRecord[]): void {
    if (typeof window === 'undefined') return;
    try {
        const trimmed = drafts.slice(0, MAX_STORED_DRAFTS);
        if (trimmed.length === 0) {
            localStorage.removeItem(GUEST_DRAFTS_LIST_KEY);
        } else {
            localStorage.setItem(GUEST_DRAFTS_LIST_KEY, JSON.stringify(trimmed));
        }
    } catch (err) {
        console.warn('[guest-draft] Failed to persist guest drafts list:', err);
    }
}

/**
 * Stores a generated stateless guest TripResponse in localStorage (survives OAuth redirects).
 * Preserves previous guest drafts (attempt #1 and #2) in `miru_guest_drafts` while setting
 * `miru_guest_draft` to the latest active preview.
 */
export function saveGuestDraftTrip(
    response: TripResponse,
    pendingAction?: GuestPendingAction
): GuestDraftRecord | null {
    if (typeof window === 'undefined') return null;
    const now = Date.now();
    const clientDraftId = response.trip?.id || generateUUID();
    const record: GuestDraftRecord = {
        clientDraftId,
        response: {
            ...response,
            is_saved: false,
        },
        pendingAction,
        createdAt: now,
        expiresAt: now + DRAFT_TTL_MS,
    };

    try {
        localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(record));

        // Preserve attempt #1 and #2 in multi-draft list (newest first, deduplicated by ID)
        const existingList = readDraftListRaw().filter((d) => d.clientDraftId !== clientDraftId);
        writeDraftList([record, ...existingList]);

        // Keep sessionStorage mirror for any legacy callers
        try {
            sessionStorage.setItem('last_preview_trip', JSON.stringify(record.response));
        } catch {
            // ignore
        }
        return record;
    } catch (err) {
        console.warn('[guest-draft] Failed to persist guest draft to localStorage:', err);
        return null;
    }
}

/**
 * Merges late-arriving logistics data from SSE `logistics_complete` into the stored guest draft(s).
 */
export function patchGuestDraftLogistics(patch: Partial<TripPlan>, targetTripId?: string): GuestDraftRecord | null {
    if (typeof window === 'undefined') return null;
    const allDrafts = readDraftListRaw();
    const active = getGuestDraftTrip();
    if (!active && allDrafts.length === 0) return null;

    const matchId = targetTripId || active?.clientDraftId;
    let updatedActive: GuestDraftRecord | null = active;

    const nextList = allDrafts.map((item) => {
        if (item.clientDraftId !== matchId) return item;
        const patched: GuestDraftRecord = {
            ...item,
            response: {
                ...item.response,
                plan: {
                    ...item.response.plan,
                    ...patch,
                },
            },
        };
        if (active && item.clientDraftId === active.clientDraftId) {
            updatedActive = patched;
        }
        return patched;
    });

    if (active && (!matchId || active.clientDraftId === matchId) && updatedActive === active) {
        updatedActive = {
            ...active,
            response: {
                ...active.response,
                plan: {
                    ...active.response.plan,
                    ...patch,
                },
            },
        };
    }

    try {
        if (updatedActive) {
            localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(updatedActive));
            window.dispatchEvent(new CustomEvent('miru:guest-draft-updated', { detail: updatedActive.response }));
        }
        writeDraftList(nextList);
        return updatedActive;
    } catch {
        return updatedActive;
    }
}

/**
 * Switches which stored guest draft is currently active in `/trips/preview`.
 */
export function setActiveGuestDraft(clientDraftId: string): GuestDraftRecord | null {
    if (typeof window === 'undefined') return null;
    const found = readDraftListRaw().find((d) => d.clientDraftId === clientDraftId);
    if (!found) return null;
    try {
        localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(found));
        window.dispatchEvent(new CustomEvent('miru:guest-draft-updated', { detail: found.response }));
    } catch {
        // ignore
    }
    return found;
}

/**
 * Attaches a pending post-login action (e.g., swap/save) to the active stored guest draft.
 */
export function setGuestPendingAction(action: GuestPendingAction): void {
    if (typeof window === 'undefined') return;
    const existing = getGuestDraftTrip();
    if (!existing) return;
    const updated: GuestDraftRecord = { ...existing, pendingAction: action };
    try {
        localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(updated));
        const nextList = readDraftListRaw().map((d) =>
            d.clientDraftId === updated.clientDraftId ? updated : d
        );
        writeDraftList(nextList);
    } catch {
        // ignore
    }
}

/**
 * Reads the current active valid (non-expired) guest draft from localStorage.
 */
export function getGuestDraftTrip(): GuestDraftRecord | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(GUEST_DRAFT_KEY) || localStorage.getItem(LEGACY_GUEST_DRAFT_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as GuestDraftRecord;
            if (isValidDraft(parsed)) {
                return parsed;
            }
            localStorage.removeItem(GUEST_DRAFT_KEY);
            localStorage.removeItem(LEGACY_GUEST_DRAFT_KEY);
        }
        // Fallback to most recent valid draft in multi-draft list
        const list = readDraftListRaw();
        if (list.length > 0) {
            localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(list[0]));
            return list[0];
        }
        return null;
    } catch {
        return null;
    }
}

/**
 * Returns ALL valid (non-expired) guest drafts from attempts #1 and #2 stored in localStorage.
 */
export function getAllGuestDraftTrips(): GuestDraftRecord[] {
    return readDraftListRaw();
}

/**
 * Removes a single guest draft by clientDraftId after it has been saved to the user's account.
 */
export function removeGuestDraftTrip(clientDraftId: string): void {
    if (typeof window === 'undefined') return;
    try {
        const remaining = readDraftListRaw().filter((d) => d.clientDraftId !== clientDraftId);
        writeDraftList(remaining);

        const active = getGuestDraftTrip();
        if (!active || active.clientDraftId === clientDraftId) {
            if (remaining.length > 0) {
                localStorage.setItem(GUEST_DRAFT_KEY, JSON.stringify(remaining[0]));
            } else {
                localStorage.removeItem(GUEST_DRAFT_KEY);
                localStorage.removeItem(LEGACY_GUEST_DRAFT_KEY);
                sessionStorage.removeItem('last_preview_trip');
            }
        }
    } catch {
        // ignore
    }
}

/**
 * Clears all stored guest drafts after successful handover to the user's account.
 */
export function clearGuestDraftTrip(): void {
    if (typeof window === 'undefined') return;
    try {
        localStorage.removeItem(GUEST_DRAFT_KEY);
        localStorage.removeItem(GUEST_DRAFTS_LIST_KEY);
        localStorage.removeItem(LEGACY_GUEST_DRAFT_KEY);
        sessionStorage.removeItem('last_preview_trip');
    } catch {
        // ignore
    }
}

/**
 * Builds the POST /api/v1/trips/save payload from a stored GuestDraftRecord.
 */
export function buildSavePayloadFromGuestDraft(draft: GuestDraftRecord, userId?: string) {
    const { trip, plan } = draft.response;
    return {
        id: draft.clientDraftId,
        client_draft_id: draft.clientDraftId,
        user_id: userId || '',
        destination: trip.destination,
        origin: trip.origin || 'Jakarta',
        start_date: trip.start_date || new Date(Date.now() + 86400000).toISOString().split('T')[0],
        trip_days: trip.trip_days || plan.itinerary?.length || 1,
        style: trip.style || 'Seimbang & Santai',
        budget: trip.budget || 0,
        budget_range: trip.budget_range || 'Seimbang',
        plan_data: {
            ...plan,
            trip_id: draft.clientDraftId,
        },
    };
}

/**
 * Computes the destination trip URL after guest draft handover, preserving pending actions like swap.
 */
export function buildPostHandoverUrl(tripId: string, pendingAction?: GuestPendingAction): string {
    if (!pendingAction) return `/trips/${tripId}`;
    if (pendingAction.type === 'swap' && pendingAction.day !== undefined && pendingAction.index !== undefined) {
        return `/trips/${tripId}?pending=swap&day=${pendingAction.day}&idx=${pendingAction.index}`;
    }
    if (pendingAction.type === 'share') {
        return `/trips/${tripId}?pending=share`;
    }
    if (pendingAction.type === 'packing') {
        return `/trips/${tripId}?view=logistics`;
    }
    return `/trips/${tripId}`;
}
