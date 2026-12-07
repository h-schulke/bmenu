// functions/api/menus.js
// update for binding  

export async function GET(context) {
    const { env } = context;
    try {
        // 숫자가 낮은 순서대로 정렬하여 가져옴
        const { results } = await env.DB.prepare("SELECT * FROM menus ORDER BY order_num ASC").all();
        return new Response(JSON.stringify(results), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}

export async function POST(context) {
    const { env, request } = context;
    try {
        const { id, order_num, category, name, price } = await request.json();
        
        if (id) {
            // 수정 (Update)
            await env.DB.prepare("UPDATE menus SET order_num = ?, category = ?, name = ?, price = ? WHERE id = ?")
                .bind(order_num, category, name, price, id)
                .run();
        } else {
            // 추가 (Create)
            await env.DB.prepare("INSERT INTO menus (order_num, category, name, price) VALUES (?, ?, ?, ?)")
                .bind(order_num, category, name, price)
                .run();
        }
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}

export async function DELETE(context) {
    const { env, request } = context;
    try {
        const { id } = await request.json();
        await env.DB.prepare("DELETE FROM menus WHERE id = ?").bind(id).run();
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}
