// functions/api/settings.js

export async function GET(context) {
    const { env } = context;
    try {
        const result = await env.DB.prepare("SELECT value FROM settings WHERE key = 'site_title'").first();
        return new Response(JSON.stringify({ site_title: result.value || 'bmenu' }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}

export async function POST(context) {
    const { env, request } = context;
    try {
        const { site_title } = await request.json();
        await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('site_title', ?)")
            .bind(site_title)
            .run();
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}
