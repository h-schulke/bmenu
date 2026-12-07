// src/index.js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path.startsWith('/api/')) {
      return await handleApi(request, env, path);
    }

    if (path === '/' || path === '/index.html') return renderIndex();
    if (path === '/admin' || path === '/admin.html') return renderAdmin();
    if (path === '/app.js') return renderAppJs();

    return new Response('Page Not Found', { status: 404 });
  },
};

async function handleApi(request, env, path) {
  try {
    if (path === '/api/settings') {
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
    if (path === '/api/menus') {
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
    if (path === '/api/orders') {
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
  return new Response('API Not Found', { status: 404 });
}
function renderIndex() {
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>bmenu - 음료 주문</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>body { background-color: #ffffff; color: #1f2328; }.gh-border { border: 1px solid #d0d7de; }.gh-bg-gray { background-color: #f6f8fa; }.gh-btn-primary { background-color: #0969da; color: white; }.gh-btn-primary:hover { background-color: #085fbe; }</style>
</head>
<body class="font-sans antialiased">
    <header class="gh-border-b border-b py-4 px-6 mb-8 flex justify-between items-center">
        <h1 id="site-title" class="text-xl font-semibold">Loading...</h1>
        <a href="/admin" class="text-sm text-gray-500 hover:text-blue-600">Admin</a>
    </header>
    <main class="max-w-4xl mx-auto px-4">
        <section class="mb-12"><h2 class="text-lg font-medium mb-4">메뉴 선택</h2><div id="menu-container" class="grid grid-cols-1 sm:grid-cols-2 gap-3"><p class="text-gray-500">메뉴를 불러오는 중입니다...</p></div></section>
        <section class="mb-20"><div class="flex justify-between items-center mb-4"><h2 class="text-lg font-medium">주문 내역</h2><button id="toggle-view" class="text-xs gh-border rounded-md px-3 py-1 bg-white hover:bg-gray-50">보기 방식 변경</button></div><div id="order-container" class="gh-border rounded-md overflow-hidden"><table class="w-full text-left border-collapse"><thead class="gh-bg-gray border-b"><tr id="order-header"><th class="p-3 text-sm font-semibold">사용자</th><th class="p-3 text-sm font-semibold">메뉴</th></tr></thead><tbody id="order-list" class="divide-y divide-gray-200"></tbody></table></div></section>
    </main>
    <div id="order-modal" class="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center p-4">
        <div class="bg-white rounded-lg max-w-md w-full p-6 gh-border shadow-xl">
            <h3 id="modal-menu-name" class="text-xl font-semibold mb-4">메뉴 이름</h3>
            <div class="space-y-4">
                <div><label class="block text-sm font-medium mb-1">이름</label><input type="text" id="user-name" class="w-full gh-border rounded-md p-2 outline-none focus:ring-2 focus:ring-blue-500"></div>
                <div><label class="block text-sm font-medium mb-1">비밀번호 (4자리)</label><input type="password" id="user-pw" maxlength="4" class="w-full gh-border rounded-md p-2 outline-none focus:ring-2 focus:ring-blue-500"></div>
                <p class="text-xs text-gray-500 italic">비밀번호를 통해 선택한 메뉴 수정/삭제가 가능합니다.</p>
            </div>
            <div class="mt-6 flex justify-end gap-2">
                <button onclick="closeModal()" class="px-4 py-2 text-sm gh-border rounded-md hover:bg-gray-50">취소</button>
                <button id="submit-order" class="px-4 py-2 text-sm gh-btn-primary rounded-md">주문하기</button>
            </div>
        </div>
    </div>
    <script src="/app.js"></script>
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
}

function renderAdmin() {
  const html = `<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>bmenu - 관리자 페이지</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>body { background-color: #ffffff; color: #1f2328; }.gh-border { border: 1px solid #d0d7de; }.gh-bg-gray { background-color: #f6f8fa; }.gh-btn-primary { background-color: #0969da; color: white; }.gh-btn-primary:hover { background-color: #085fbe; }.gh-btn-danger { background-color: #cf222e; color: white; }.gh-btn-danger:hover { background-color: #a4151d; }.hidden { display: none; }</style>
</head>
<body class="font-sans antialiased">
    <div id="login-section" class="min-h-screen flex items-center justify-center p-4">
        <div class="bg-white rounded-lg max-w-sm w-full p-8 gh-border shadow-sm">
            <h2 class="text-2xl font-semibold mb-6 text-center">관리자 로그인</h2>
            <div class="space-y-4">
                <div><label class="block text-sm font-medium mb-1">아이디</label><input type="text" id="admin-id" class="w-full gh-border rounded-md p-2 outline-none focus:ring-2 focus:ring-blue-500"></div>
                <div><label class="block text-sm font-medium mb-1">비밀번호</label><input type="password" id="admin-pw" class="w-full gh-border rounded-md p-2 outline-none focus:ring-2 focus:ring-blue-500"></div>
                <button onclick="login()" class="w-full py-2 gh-btn-primary rounded-md font-medium">로그인</button>
            </div>
        </div>
    </div>
    <div id="admin-main" class="hidden">
        <header class="gh-border-b border-b py-4 px-6 mb-8 flex justify-between items-center">
            <h1 class="text-xl font-semibold">bmenu 관리자 설정</h1>
            <button onclick="logout()" class="text-sm text-gray-500 hover:text-red-600">로그아웃</button>
        </header>
        <main class="max-w-5xl mx-auto px-4 pb-20">
            <section class="mb-10 p-6 gh-border rounded-md bg-gray-50">
                <h2 class="text-lg font-medium mb-4">사이트 기본 설정</h2>
                <div class="flex gap-2"><input type="text" id="site-title-input" class="flex-1 gh-border rounded-md p-2 outline-none focus:ring-2 focus:ring-blue-500"><button onclick="updateTitle()" class="px-4 py-2 gh-btn-primary rounded-md text-sm">제목 변경</button></div>
            </section>
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <section class="lg:col-span-2">
                    <div class="flex justify-between items-center mb-4"><h2 class="text-lg font-medium">메뉴 관리</h2><button onclick="showAddMenuModal()" class="px-3 py-1 gh-btn-primary rounded-md text-xs">+ 메뉴 추가</button></div>
                    <div class="gh-border rounded-md overflow-hidden"><table class="w-full text-left border-collapse"><thead class="gh-bg-gray border-b"><tr><th class="p-3 text-sm font-semibold w-20">순서</th><th class="p-3 text-sm font-semibold">분류/메뉴</th><th class="p-3 text-sm font-semibold w-32">관리</th></tr></thead><tbody id="admin-menu-list" class="divide-y divide-gray-200"></tbody></table></div>
                </section>
                <section><h2 class="text-lg font-medium mb-4">실시간 주문 내역</h2><div id="admin-order-list" class="space-y-2"></div></section>
            </div>
        </main>
    </div>
    <div id="menu-modal" class="fixed inset-0 bg-black bg-opacity-50 hidden items-center justify-center p-4">
        <div class="bg-white rounded-lg max-w-md w-full p-6 gh-border shadow-xl">
            <h3 id="modal-title" class="text-xl font-semibold mb-4">메뉴 추가</h3>
            <div class="space-y-4">
                <input type="hidden" id="edit-menu-id">
                <div class="grid grid-cols-2 gap-4">
                    <div><label class="block text-sm font-medium mb-1">순서 (숫자)</label><input type="number" id="menu-order" class="w-full gh-border rounded-md p-2 outline-none"></div>
                    <div><label class="block text-sm font-medium mb-1">분류</label><input type="text" id="menu-category" class="w-full gh-border rounded-md p-2 outline-none"></div>
                </div>
                <div><label class="block text-sm font-medium mb-1">메뉴 이름</label><input type="text" id="menu-name" class="w-full gh-border rounded-md p-2 outline-none"></div>
            </div>
            <div class="mt-6 flex justify-end gap-2">
                <button onclick="closeMenuModal()" class="px-4 py-2 text-sm gh-border rounded-md hover:bg-gray-50">취소</button>
                <button onclick="saveMenu()" class="px-4 py-2 text-sm gh-btn-primary rounded-md">저장</button>
            </div>
        </div>
    </div>
    <script>
        function login() {
            const id = document.getElementById('admin-id').value;
            const pw = document.getElementById('admin-pw').value;
            if(id === 'admin' && pw === 'admin123') { localStorage.setItem('isAdmin', 'true'); showAdminMain(); } else { alert('아이디 또는 비밀번호가 틀렸습니다.'); }
        }
        function logout() { localStorage.removeItem('isAdmin'); location.reload(); }
        function showAdminMain() { document.getElementById('login-section').classList.add('hidden'); document.getElementById('admin-main').classList.remove('hidden'); initAdmin(); }
        window.onload = () => { if(localStorage.getItem('isAdmin') === 'true') showAdminMain(); };
        async function initAdmin() { await loadTitle(); await loadAdminMenus(); await loadAdminOrders(); }
        async function loadTitle() { const res = await fetch('/api/settings'); const data = await res.json(); document.getElementById('site-title-input').value = data.site_
        title); }
        async function updateTitle() { const site_title = document.getElementById('site-title-input').value; await fetch('/api/settings', { method: 'POST', body: JSON.stringify({ site_title }), headers: { 'Content-Type': 'application/json' } }); alert('제목이 변경되었습니다.'); }
        async function loadAdminMenus() { const res = await fetch('/api/menus'); const menus = await res.json(); const list = document.getElementById('admin-menu-list'); list.innerHTML = menus.map(m => `<tr class="border-b"><td class="p-3 text-sm"><input type="number" value="${m.order_num}" onchange="quickUpdateOrder(${m.id}, this.value)" class="w-12 gh-border rounded p-1 text-center"></td><td class="p-3 text-sm">${m.category}/${m.name}</td><td class="p-3 text-sm flex gap-2"><button onclick="editMenu(${m.id}, ${m.order_num}, '${m.category}', '${m.name}')" class="text-blue-600 hover:underline">수정</button><button onclick="deleteMenu(${m.id})" class="text-red-600 hover:underline">삭제</button></td></tr>`).join(''); }
        async function quickUpdateOrder(id, order_num) { await saveMenu({ id, order_num }); }
        function showAddMenuModal() { document.getElementById('modal-title').innerText = '메뉴 추가'; document.getElementById('edit-menu-id').value = ''; document.getElementById('menu-order').value = ''; document.getElementById('menu-category').value = ''; document.getElementById('menu-name').value = ''; document.getElementById('menu-modal').style.display = 'flex'; }
        function editMenu(id, order, cat, name) { document.getElementById('modal-title').innerText = '메뉴 수정'; document.getElementById('edit-menu-id').value = id; document.getElementById('menu-order').value = order; document.getElementById('menu-category').value = cat; document.getElementById('menu-name').value = name; document.getElementById('menu-modal').style.display = 'flex'; }
        function closeMenuModal() { document.getElementById('menu-modal').style.display = 'none'; }
        async function saveMenu(dataOverride) { const data = dataOverride || { id: document.getElementById('edit-menu-id').value ? parseInt(document.getElementById('edit-menu-id').value) : null, order_num: parseInt(document.getElementById('menu-order').value) || 0, category: document.getElementById('menu-category').value, name: document.getElementById('menu-name').value, price: 0 }; const res = await fetch('/api/menus', { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }); if(res.ok) { closeMenuModal(); loadAdminMenus(); } }
        async function deleteMenu(id) { if(!confirm('정말 삭제하시겠습니까?')) return; await fetch('/api/menus', { method: 'DELETE', body: JSON.stringify({ id }), headers: { 'Content-Type': 'application/json' } }); loadAdminMenus(); }
        async function loadAdminOrders() { const res = await fetch('/api/orders'); const orders = await res.json(); const container = document.getElementById('admin-order-list'); container.innerHTML = orders.map(o => `<div class="p-3 gh-border rounded-md bg-white flex justify-between items-center text-sm"><div class="font-bold">${o.user_name}</div><div>${o.menu_name} <button onclick="deleteOrder(${o.id})" class="ml-2 text-xs text-red-500 hover:underline">삭제</button></div></div>`).join(''); }
        async function deleteOrder(id) { const pw = prompt('해당 사용자의 비밀번호 4자리를 입력하세요:'); if(!pw) return; const res = await fetch('/api/orders', { method: 'PATCH', body: JSON.stringify({ id, user_pw: pw, action: 'delete' }), headers: { 'Content-Type': 'application/json' } }); if(res.ok) { alert('삭제되었습니다.'); loadAdminOrders(); } else { alert('비밀번호가 틀렸습니다.'); } }
    </script>
</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html;charset=UTF-8' } });
}
function renderAppJs() {
  const js = `
let currentView = 'user';
let selectedMenuId = null;
document.addEventListener('DOMContentLoaded', async () => {
    await loadSiteTitle(); await loadMenus(); await loadOrders();
    document.getElementById('toggle-view').addEventListener('click', toggleView);
    document.getElementById('submit-order').addEventListener('click', submitOrder);
});
async function loadSiteTitle() { try { const res = await fetch('/api/settings'); const data = await res.json(); document.getElementById('site-title').innerText = data.site_title || 'bmenu'; } catch (e) { console.error(e); } }
async function loadMenus() { const container = document.getElementById('menu-container'); try { const res = await fetch('/api/menus'); const menus = await res.json(); container.innerHTML = menus.map(m => \`<div onclick="openModal(\${m.id}, '\${m.category}/\${m.name}')" class="p-3 gh-border rounded-md cursor-pointer hover:bg-gray-50 transition-colors flex justify-between"><span class="font-medium">\${m.category}/\${m.name}</span><span class="text-gray-400 text-sm">선택 ➔</span></div>\`).join(''); } catch (e) { container.innerHTML = '<p class="text-red-500">메뉴를 불러오지 못했습니다.</p>'; } }
async function loadOrders() { const list = document.getElementById('order-list'); const header = document.getElementById('order-header'); try { const res = await fetch('/api/orders'); const orders = await res.json(); if (currentView === 'user') { header.innerHTML = '<th class="p-3 text-sm font-semibold">사용자</th><th class="p-3 text-sm font-semibold">메뉴</th>'; list.innerHTML = orders.map(o => \`<tr><td class="p-3 text-sm">\${o.user_name}</td><td class="p-3 text-sm">\${o.menu_name}</td></tr>\`).join(''); } else { header.innerHTML = '<th class="p-3 text-sm font-semibold">메뉴</th><th class="p-3 text-sm font-semibold">사용자</th>'; const grouped = orders.reduce((acc, curr) => { acc[curr.menu_name] = acc[curr.menu_name] ? acc[curr.menu_name] + ', ' + curr.user_name : curr.user_name; return acc; }, {}); list.innerHTML = Object.entries(grouped).map(([menu, users]) => \`<tr><td class="p-3 text-sm">\${menu}</td><td class="p-3 text-sm">\${users}</td></tr>\`).join(''); } } catch (e) { list.innerHTML = '<tr><td colspan="2" class="p-3 text-center text-gray-500">주문 내역이 없습니다.</td></tr>'; } }
function toggleView() { currentView = currentView === 'user' ? 'menu' : 'user'; loadOrders(); }
function openModal(id, name) { selectedMenuId = id; document.getElementById('modal-menu-name').innerText = name; document.getElementById('order-modal').style.display = 'flex'; }
function closeModal() { document.getElementById('order-modal').style.display = 'none'; document.getElementById('user-name').value = ''; document.getElementById('user-pw').value = ''; }
async function submitOrder() { const user_name = document.getElementById('user-name').value; const user_pw = document.getElementById('user-pw').value; if (!user_name || user_pw.length !== 4) { alert('이름과 4자리 비밀번호를 입력해주세요.'); return; } try { const res = await fetch('/api/orders', { method: 'POST', body: JSON.stringify({ menu_id: selectedMenuId, user_name, user_pw }), headers: { 'Content-Type': 'application/json' } }); if (res.ok) { alert('주문 완료!'); closeModal(); loadOrders(); } } catch (e) { alert('오류 발생'); } }
`;
  return new Response(js, { headers: { 'Content-Type': 'application/javascript' } });
}
