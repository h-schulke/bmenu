export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  try {
    // 1. 사이트 설정 API (/api/main/settings)
    if (path === '/api/main/settings') {
      if (request.method === 'GET') {
        const result = await env.DB.prepare("SELECT value FROM settings WHERE key = 'site_title'").first();
        return new Response(JSON.stringify({ site_title: result.value }), { headers: { 'Content-Type': 'application/json' } });
      }
      if (request.method === 'POST') {
        const { site_title } = await request.json();
        await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('site_title', ?)").bind(site_title).run();
        return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
      }
    }

    // 2. 메뉴 관리 API (/api/main/menus)
    if (path === '/api/main/menus') {
      if (request.method === 'GET') {
        const { results } = await env.DB.prepare("SELECT * FROM menus ORDER BY order_num ASC").all();
        return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } });
      }
      if (request.method === 'POST') {
        const { id, order_num, category, name, price } = await request.json();
        if (id) {
          await env.DB.prepare("UPDATE menus SET order_num = ?, category = ?, name = ?, price = ? WHERE id = ?").bind(order_num, category, name, price, id).run();
        } else {
          await env.DB.prepare("INSERT INTO menus (order_num, category, name, price) VALUES (?, ?, ?, ?)").bind(order_num, category, name, price).run();
        }
        return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
      }
      if (request.method === 'DELETE') {
        const { id } = await request.json();
        await env.DB.prepare("DELETE FROM menus WHERE id = ?").bind(id).run();
        return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
      }
    }

    // 3. 주문 처리 API (/api/main/orders)
    if (path === '/api/main/orders') {
      if (request.method === 'GET') {
        const query = `SELECT o.id, o.user_name, o.user_pw, m.name as menu_name FROM orders o JOIN menus m ON o.menu_id = m.id ORDER BY o.created_at DESC`;
        const { results } = await env.DB.prepare(query).all();
        return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } });
      }
      if (request.method === 'POST') {
        const { menu_id, user_name, user_pw } = await request.json();
        await env.DB.prepare("INSERT INTO orders (menu_id, user_name, user_pw) VALUES (?, ?, ?)").bind(menu_id, user_name, user_pw).run();
        return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
      }
      if (request.method === 'PATCH') {
        const { id, user_pw, action } = await request.json();
        const order = await env.DB.prepare("SELECT user_pw FROM orders WHERE id = ?").bind(id).first();
        if (!order || order.user_pw !== user_pw) return new Response(JSON.stringify({ error: '비밀번호 불일치' }), { status: 403 });
        if (action === 'delete') await env.DB.prepare("DELETE FROM orders WHERE id = ?").bind(id).run();
        return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
      }
    }
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }

  return new Response('Not Found', { status: 404 });
}
