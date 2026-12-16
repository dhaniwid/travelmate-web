import { NextRequest } from 'next/server';

const GO_API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/api\/v1\/?$/, '') ?? 'http://localhost:8080';

export async function POST(req: NextRequest) {
    const body = await req.json();
    const authHeader = req.headers.get('authorization') ?? '';
    const guestSessionId = req.headers.get('x-guest-session-id') ?? '';
    const forwardedFor = req.headers.get('x-forwarded-for') ?? '';
    const realIp = req.headers.get('x-real-ip') ?? '';
    const clientIp =
        (forwardedFor.split(',')[0] || '').trim() ||
        realIp.trim() ||
        '127.0.0.1';

    const goResponse = await fetch(`${GO_API}/api/v1/trips/generate/stream`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            ...(authHeader ? { Authorization: authHeader } : {}),
            ...(guestSessionId ? { 'X-Guest-Session-ID': guestSessionId } : {}),
            ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {}),
            ...(realIp ? { 'X-Real-IP': realIp } : {}),
            'X-Client-IP': clientIp,
        },
        body: JSON.stringify(body),
    });

    const quotaHeaders: Record<string, string> = {};
    for (const h of ['x-guest-limit', 'x-guest-used', 'x-guest-remaining']) {
        const val = goResponse.headers.get(h);
        if (val !== null) {
            quotaHeaders[h] = val;
        }
    }

    if (!goResponse.ok || !goResponse.body) {
        const errText = await goResponse.text();
        return new Response(errText, {
            status: goResponse.status,
            headers: {
                'Content-Type': 'application/json',
                ...quotaHeaders,
            },
        });
    }

    // Pass-through SSE stream from Go → client
    return new Response(goResponse.body, {
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
            ...quotaHeaders,
        },
    });
}
