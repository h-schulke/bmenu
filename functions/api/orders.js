// functions/api/orders.js

export async function GET(context) {
    const { env } = context;
    try {
        // 메뉴 테이블과 조인하여 메뉴 이름까지 함께 가져옴
        const query = `
            SELECT o.id, o.user_name, o.user_pw, m.name as menu_name 
            FROM orders o 
            JOIN menus m ON o.menu_id = m.id 
            ORDER BY o.created_at DESC
        `;
        const { results } = await env.DB.prepare(query).all();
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
        const { menu_id, user_name, user_pw } = await request.json();
        await env.DB.prepare("INSERT INTO orders (menu_id, user_name, user_pw) VALUES (?, ?, ?)")
            .bind(menu_id, user_name, user_pw)
            .run();
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}

// 관리자가 주문 내역을 수정하거나 삭제할 때 사용 (비밀번호 확인 로직 포함)
export async function PATCH(context) {
    const { env, request } = context;
    try {
        const { id, user_pw, action } = await request.json(); // action: 'delete' or 'edit'
        
        // 비밀번호 확인
        const order = await env.DB.prepare("SELECT user_pw FROM orders WHERE id = ?").bind(id).first();
        if (!order || order.user_pw !== user_pw) {
            return new Response(JSON.stringify({ error: '비밀번호가 일치하지 않습니다.' }), { status: 403 });
        }

        if (action === 'delete') {
            await env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
        }
        // 필요 시 edit 로직 추가 가능
        
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
}
