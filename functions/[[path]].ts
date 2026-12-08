// functions/[[path]].ts (Part 1)

interface Env {
  DB: D1Database;
}

// --- Database Helpers ---
async function dbAll(db: D1Database, sql: string, params: any[] = []) {
  const result = await db.prepare(sql).bind(...params).all();
  return result.results;
}

async function dbFirst(db: D1Database, sql: string, params: any[] = []) {
  return await db.prepare(sql).bind(...params).first();
}

async function dbRun(db: D1Database, sql: string, params: any[] = []) {
  return await db.prepare(sql).bind(...params).run();
}

// --- HTML Templates ---
const layout = (title: string, content: string) => `
<!DOCTYPE html>
<html lang="ko">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        body { font-family: 'Inter', 'Noto Sans KR', sans-serif; background-color: #f6f8fa; color: #1f2328; }
        .gh-border { border: 1px solid #d0d7de; }
        .gh-card { background: white; border: 1px solid #d0d7de; border-radius: 6px; }
        .gh-btn-primary { background-color: #2da44e; color: white; transition: 0.2s; }
        .gh-btn-primary:hover { background-color: #2c974b; }
        .gh-btn-secondary { background-color: #f6f8fa; border: 1px solid #d0d7de; color: #24292f; transition: 0.2s; }
        .gh-btn-secondary:hover { background-color: #f3f4f6; border-color: #bcbcbc; }
        .modal-bg { background-color: rgba(0,0,0,0.5); }
    </style>
</head>
<body>
    ${content}
</body>
</html>
`;

const userPage = (siteTitle: string) => {
    return layout(siteTitle || "B2Menu", `
    <div class="max-w-3xl mx-auto p-4 sm:p-8">
        <header class="text-center mb-10">
            <h1 class="text-3xl font-bold mb-2">${siteTitle || "B2Menu"}</h1>
            <p class="text-gray-500">원하시는 음료를 선택해주세요</p>
        </header>
        
        <!-- 메뉴 선택 구역 -->
        <div id="menu-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-12">
            <p class="text-center col-span-full py-10 text-gray-400">메뉴를 불러오는 중...</p>
        </div>

        <!-- 주문 내역 구역 -->
        <div class="gh-card overflow-hidden">
            <div class="p-4 border-b gh-border flex justify-between items-center bg-gray-50">
                <h2 class="font-semibold">📦 주문 현황</h2>
                <button onclick="toggleViewMode()" id="view-toggle-btn" class="gh-btn-secondary px-3 py-1 text-xs font-medium rounded-md">
                    보기 변경: 사용자별
                </button>
            </div>
            <div id="order-container" class="p-4 space-y-2">
                <!-- 주문 내역이 렌더링됨 -->
            </div>
        </div>

        <div class="text-center mt-12">
            <a href="/login" class="text-xs text-gray-400 hover:text-gray-600 transition-colors">관리자 로그인</a>
        </div>
    </div>

    <!-- 주문 팝업 -->
    <div id="order-modal" class="fixed inset-0 modal-bg hidden flex items-center justify-center p-4 z-50">
        <div class="gh-card max-w-sm w-full p-6 shadow-2xl">
            <h3 id="modal-menu-name" class="text-xl font-bold mb-4">메뉴 선택</h3>
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">이름</label>
                    <input id="user-name" type="text" class="w-full border gh-border p-2 rounded-md focus:ring-2 focus:ring-blue-500 outline-none">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">비밀번호 (4자리)</label>
                    <input id="user-pw" type="password" maxlength="4" class="w-full border gh-border p-2 rounded-md focus:ring-2 focus:ring-blue-500 outline-none">
                </div>
                <p class="text-xs text-gray-400 italic text-center">비밀번호를 통해 선택한 메뉴 수정/삭제가 가능합니다.</p>
                <div class="flex gap-2 pt-2">
                    <button onclick="closeModal()" class="flex-1 gh-btn-secondary py-2 rounded-md">취소</button>
                    <button onclick="confirmOrder()" class="flex-1 gh-btn-primary py-2 rounded-md font-bold">주문하기</button>
                </div>
            </div>
        </div>
    </div>

    <!-- 사용자 수정/삭제 팝업 -->
    <div id="manage-modal" class="fixed inset-0 modal-bg hidden flex items-center justify-center p-4 z-50">
        <div class="gh-card max-w-sm w-full p-6 shadow-2xl">
            <h3 class="text-xl font-bold mb-4">주문 관리</h3>
            <div class="space-y-4">
                <p class="text-sm text-gray-600">본인 확인을 위해 비밀번호 4자리를 입력해주세요.</p>
                <div>
                    <input id="manage-pw" type="password" maxlength="4" class="w-full border gh-border p-2 rounded-md outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div class="flex gap-2 pt-2">
                    <button onclick="closeManageModal()" class="flex-1 gh-btn-secondary py-2 rounded-md">취소</button>
                    <button onclick="confirmManageAction()" class="flex-1 gh-btn-primary py-2 rounded-md font-bold text-red-600" style="background-color: #fee2e2; color: #dc2626; border: 1px solid #fca5a5">삭제하기</button>
                </div>
            </div>
        </div>
    </div>

    <script>
        let currentMenuId = null;
        let currentOrderId = null;
        let viewMode = 'user';

        async function loadMenus() {
            const res = await fetch('/api/menus');
            const menus = await res.json();
            const grid = document.getElementById('menu-grid');
            grid.innerHTML = menus.map(m => \`
                <button onclick="openOrderModal(\${m.id}, '\${m.name}')" class="gh-card p-4 text-left hover:border-blue-500 transition-all group">
                    <span class="text-xs font-medium text-gray-400 block mb-1">\${m.category || '일반'}/\${m.name}</span>
                    <span class="font-semibold text-lg group-hover:text-blue-600">\${m.name}</span>
                    \${m.price ? \`<span class="text-gray-500 text-sm ml-2">\${m.price}원</span>\` : ''}
                </button>
            \`).join('');
        }

        async function loadOrders() {
            const res = await fetch('/api/orders');
            const orders = await res.json();
            const container = document.getElementById('order-container');
            if (orders.length === 0) {
                container.innerHTML = '<p class="text-center py-6 text-gray-400 text-sm">현재 주문 내역이 없습니다.</p>';
                return;
            }

            if (viewMode === 'user') {
                const grouped = {};
                orders.forEach(o => {
                    if(!grouped[o.user_name]) grouped[o.user_name] = [];
                    grouped[o.user_name].push(o);
                });
                container.innerHTML = Object.entries(grouped).map(([user, items]) => \`
                    <div class="flex justify-between items-center p-3 gh-border rounded-md bg-white">
                        <span class="font-bold">\${user}</span>
                        <div class="flex items-center gap-3">
                            <span class="text-sm text-gray-600">\${items.map(i => i.menu_name).join(', ')}</span>
                            <button onclick="openManageModal(\${items[0].id})" class="text-xs text-blue-500 underline">수정/삭제</button>
                        </div>
                    </div>
                \`).join('');
            } else {
                const grouped = {};
                orders.forEach(o => {
                    if(!grouped[o.menu_name]) grouped[o.menu_name] = [];
                    grouped[o.menu_name].push(o.user_name);
                });
                container.innerHTML = Object.entries(grouped).map(([menu, users]) => \`
                    <div class="flex justify-between items-center p-3 gh-border rounded-md bg-white">
                        <span class="font-bold">\${menu}</span>
                        <span class="text-sm text-gray-600">\${users.join(', ')}</span>
                    </div>
                \`).join('');
            }
        }

        function openOrderModal(id, name) {
            currentMenuId = id;
            document.getElementById('modal-menu-name').innerText = name;
            document.getElementById('order-modal').classList.remove('hidden');
        }

        function closeModal() {
            document.getElementById('order-modal').classList.add('hidden');
            document.getElementById('user-name').value = '';
            document.getElementById('user-pw').value = '';
        }

        async function confirmOrder() {
            const user_name = document.getElementById('user-name').value;
            const user_pw = document.getElementById('user-pw').value;
            if (!user_name || user_pw.length !== 4) return alert('이름과 4자리 비밀번호를 정확히 입력해주세요.');
            const res = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ menu_id: currentMenuId, user_name, user_pw })
            });
            if (res.ok) { alert('주문이 완료되었습니다!'); closeModal(); loadOrders(); }
        }

        function openManageModal(id) {
            currentOrderId = id;
            document.getElementById('manage-modal').classList.remove('hidden');
        }

        function closeManageModal() {
            document.getElementById('manage-modal').classList.add('hidden');
            document.getElementById('manage-pw').value = '';
        }

        async function confirmManageAction() {
            const pw = document.getElementById('manage-pw').value;
            const res = await fetch('/api/orders/manage', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ order_id: currentOrderId, user_pw: pw })
            });
            if (res.ok) { alert('삭제되었습니다.'); closeManageModal(); loadOrders(); } 
            else { alert('비밀번호가 틀렸습니다.'); }
        }

        function toggleViewMode() {
            viewMode = viewMode === 'user' ? 'menu' : 'user';
            document.getElementById('view-toggle-btn').innerText = '보기 변경: ' + (viewMode === 'user' ? '사용자별' : '메뉴별');
            loadOrders();
        }

        loadMenus();
        loadOrders();
    </script>
    `);
};
/* [Part 1에 이어지는 코드입니다] */

const adminPage = () => {
    return layout("B2Menu - 관리자", `
    <div class="max-w-5xl mx-auto p-6">
        <header class="flex justify-between items-center mb-8">
            <h1 class="text-2xl font-bold">⚙️ 관리자 제어판</h1>
            <div class="flex gap-2">
                <button onclick="goHome()" class="gh-btn-secondary px-4 py-2 rounded-md text-sm font-medium">🏠 홈으로 돌아가기</button>
                <button onclick="logout()" class="gh-btn-secondary px-4 py-2 rounded-md text-sm">로그아웃</button>
            </div>
        </header>

        <div class="grid gap-8">
            <!-- 사이트 설정 -->
            <section class="gh-card p-6">
                <h2 class="text-lg font-bold mb-4">사이트 기본 설정</h2>
                <div class="flex gap-2">
                    <input id="site-title" type="text" placeholder="사이트 제목 입력" class="flex-1 border gh-border p-2 rounded-md">
                    <button onclick="saveSiteTitle()" class="gh-btn-primary px-4 py-2 rounded-md font-bold">저장</button>
                </div>
            </section>

            <!-- 메뉴 관리 -->
            <section class="gh-card p-6">
                <h2 class="text-lg font-bold mb-4">메뉴 구성 및 순서 관리</h2>
                <div class="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-6">
                    <input id="m-order" type="number" placeholder="순서" class="border gh-border p-2 rounded-md w-20">
                    <input id="m-cat" type="text" placeholder="분류 (예: 커피)" class="border gh-border p-2 rounded-md">
                    <input id="m-name" type="text" placeholder="메뉴명" class="border gh-border p-2 rounded-md">
                    <input id="m-price" type="number" placeholder="가격 (옵션)" class="border gh-border p-2 rounded-md">
                    <button onclick="addMenu()" class="sm:col-span-4 gh-btn-primary py-2 rounded-md font-bold">메뉴 추가</button>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm">
                        <thead class="bg-gray-50 border-b gh-border">
                            <tr>
                                <th class="p-3">순서</th><th class="p-3">분류</th><th class="p-3">메뉴명</th><th class="p-3">가격</th><th class="p-3 text-right">관리</th>
                            </tr>
                        </thead>
                        <tbody id="menu-list-table"></tbody>
                    </table>
                </div>
            </section>

            <!-- 주문 편집 -->
            <section class="gh-card p-6">
                <h2 class="text-lg font-bold mb-4">사용자 주문 편집</h2>
                <div id="order-list-admin" class="space-y-2"></div>
            </section>
        </div>
    </div>

    <script>
        async function loadAdminData() {
            await loadSiteTitle();
            await loadMenus();
            await loadOrders();
        }

        async function loadSiteTitle() {
            const res = await fetch('/api/setting');
            const data = await res.json();
            const setting = JSON.parse(data?.value || '{}');
            document.getElementById('site-title').value = setting.title || '';
        }

        async function saveSiteTitle() {
            const title = document.getElementById('site-title').value;
            await fetch('/api/setting', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title })
            });
            alert('제목이 저장되었습니다.');
            location.reload();
        }

        async function loadMenus() {
            const res = await fetch('/api/menus');
            const menus = await res.json();
            const table = document.getElementById('menu-list-table');
            table.innerHTML = menus.map(m => \`
                <tr class="border-b gh-border hover:bg-gray-50">
                    <td class="p-3"><input onchange="updateMenu(\${m.id}, 'sort_order', this.value)" type="number" value="\${m.sort_order || 0}" class="w-12 border p-1 rounded"></td>
                    <td class="p-3"><input onchange="updateMenu(\${m.id}, 'category', this.value)" type="text" value="\${m.category || ''}" class="border p-1 rounded"></td>
                    <td class="p-3"><input onchange="updateMenu(\${m.id}, 'name', this.value)" type="text" value="\${m.name}" class="border p-1 rounded"></td>
                    <td class="p-3"><input onchange="updateMenu(\${m.id}, 'price', this.value)" type="number" placeholder="없음" value="\${m.price || ''}" class="border p-1 rounded"></td>
                    <td class="p-3 text-right"><button onclick="deleteMenu(\${m.id})" class="text-red-500 hover:underline">삭제</button></td>
                </tr>
            \`).join('');
        }

               async function addMenu() {
            const sort_order = document.getElementById('m-order').value;
            const category = document.getElementById('m-cat').value;
            const name = document.getElementById('m-name').value;
            const priceValue = document.getElementById('m-price').value;
            
            if (!name) return alert('메뉴명은 필수 입력 항목입니다.');

            // 가격이 빈 문자열이면 null, 아니면 숫자로 변환
            const finalPrice = priceValue === '' ? null : parseInt(priceValue);

            try {
                const res = await fetch('/api/menus', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        sort_order: sort_order || 0, 
                        category: category || '일반', 
                        name: name, 
                        price: finalPrice 
                    })
                });

                if(res.ok) {
                    document.getElementById('m-order').value = '';
                    document.getElementById('m-cat').value = '';
                    document.getElementById('m-name').value = '';
                    document.getElementById('m-price').value = '';
                    loadMenus();
                    alert('메뉴가 추가되었습니다.');
                } else {
                    const errData = await res.text();
                    alert('서버 오류: ' + errData);
                }
            } catch (e) {
                console.error(e);
                alert('네트워크 오류가 발생했습니다.');
            }
        }

        async function updateMenu(id, field, value) {
            // 가격 필드일 때 빈 값이면 null로 전송
            const finalValue = (field === 'price' && value === '') ? null : value;
            await fetch(\`/api/menus/\${id}\`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [field]: finalValue })
            });
        }

        async function deleteMenu(id) {
            if (!confirm('정말 삭제하시겠습니까?')) return;
            await fetch(\`/api/menus/\${id}\`, { method: 'DELETE' });
            loadMenus();
        }

        async function loadOrders() {
            const res = await fetch('/api/orders');
            const orders = await res.json();
            const list = document.getElementById('order-list-admin');
            list.innerHTML = orders.map(o => \`
                <div class="flex justify-between items-center p-3 gh-border rounded-md bg-white">
                    <div class="flex items-center gap-2">
                        <span class="font-bold">\${o.user_name}</span> 
                        <span class="text-gray-500">\${o.menu_name}</span>
                    </div>
                    <button onclick="deleteOrder(\${o.id})" class="text-red-500 text-xs underline">삭제</button>
                </div>
            \`).join('');
        }

        async function deleteOrder(id) {
            if (!confirm('주문 내역을 삭제하시겠습니까?')) return;
            await fetch(\`/api/orders/\${id}\`, { method: 'DELETE' });
            loadOrders();
        }

        function goHome() {
            logout();
            location.href = '/';
        }

        function logout() {
            localStorage.removeItem('admin_token');
        }

        loadAdminData();
    </script>
    `);
};

const loginPage = () => {
    return layout("B2Menu - 로그인", `
    <div class="max-w-sm mx-auto p-6 mt-20">
        <div class="gh-card p-8 shadow-md">
            <h1 class="text-2xl font-bold text-center mb-6">관리자 로그인</h1>
            <div class="space-y-4">
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">아이디</label>
                    <input id="login-id" type="text" class="w-full border gh-border p-2 rounded-md outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">비밀번호</label>
                    <input id="login-pw" type="password" class="w-full border gh-border p-2 rounded-md outline-none focus:ring-2 focus:ring-blue-500">
                </div>
                <button onclick="doLogin()" class="w-full gh-btn-primary py-2 rounded-md font-bold">로그인</button>
            </div>
        </div>
    </div>
    <script>
        function doLogin() {
            const id = document.getElementById('login-id').value;
            const pw = document.getElementById('login-pw').value;
            if (id === 'admin' && pw === 'admin123') {
                localStorage.setItem('admin_token', 'authenticated');
                location.href = '/admin';
            } else {
                alert('아이디 또는 비밀번호가 틀렸습니다.');
            }
        }
    </script>
    `);
};
/* [Part 2에 이어지는 최종 Part 3 전체 코드입니다] */

export const onRequest = async (context) => {
    const { request, env } = context;
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
        // 1. API Routes
        
        // 사이트 설정 API
        if (path === '/api/setting') {
            if (method === 'GET') {
                const setting = await dbFirst(env.DB, 'SELECT * FROM settings LIMIT 1');
                return new Response(JSON.stringify(setting), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'POST') {
                const body = await request.json();
                await dbRun(env.DB, 'INSERT OR REPLACE INTO settings (id, value) VALUES (1, ?)', [JSON.stringify(body)]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // 메뉴 관리 API
                if (path === '/api/menus') {
            if (method === 'GET') {
                const menus = await dbAll(env.DB, 'SELECT * FROM menus ORDER BY sort_order ASC, id ASC');
                return new Response(JSON.stringify(menus), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'POST') {
                try {
                    const body = await request.json();
                    const { sort_order, category, name, price } = body;
                    
                    if (!name) {
                        return new Response('메뉴명은 필수입니다.', { status: 400 });
                    }

                    // 가격이 undefined, null, 또는 빈 문자열인 경우 모두 null로 통일
                    const finalPrice = (price === undefined || price === null || price === '') ? null : price;
                    
                    await dbRun(env.DB, 'INSERT INTO menus (sort_order, category, name, price) VALUES (?, ?, ?, ?)', 
                        [sort_order || 0, category || '일반', name, finalPrice]
                    );
                    
                    return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
                } catch (e: any) {
                    return new Response(`Bad Request: ${e.message}`, { status: 400 });
                }
            }
        }

        if (path.startsWith('/api/menus/')) {
            const id = path.split('/')[3];
            if (method === 'PUT') {
                const updateData = await request.json();
                const field = Object.keys(updateData)[0];
                let value = updateData[field];
                
                // 수정 시 가격이 빈 값일 경우 명시적으로 null 처리
                if (field === 'price' && (value === '' || value === null)) {
                    value = null;
                }
                
                await dbRun(env.DB, `UPDATE menus SET ${field} = ? WHERE id = ?`, [value, id]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'DELETE') {
                await dbRun(env.DB, 'DELETE FROM menus WHERE id = ?', [id]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // 주문 관리 API
        if (path === '/api/orders') {
            if (method === 'GET') {
                const orders = await dbAll(env.DB, 'SELECT orders.*, menus.name as menu_name FROM orders JOIN menus ON orders.menu_id = menus.id ORDER BY orders.id DESC');
                return new Response(JSON.stringify(orders), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'POST') {
                const { menu_id, user_name, user_pw } = await request.json();
                await dbRun(env.DB, 'INSERT INTO orders (menu_id, user_name, user_pw) VALUES (?, ?, ?)', [menu_id, user_name, user_pw]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // 사용자 자가 관리(삭제) API
        if (path === '/api/orders/manage') {
            if (method === 'POST') {
                const { order_id, user_pw } = await request.json();
                const order = await dbFirst(env.DB, 'SELECT user_pw FROM orders WHERE id = ?', [order_id]);
                if (order && order.user_pw === user_pw) {
                    await dbRun(env.DB, 'DELETE FROM orders WHERE id = ?', [order_id]);
                    return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
                } else {
                    return new Response(JSON.stringify({ error: 'Password mismatch' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
                }
            }
        }

        if (path.startsWith('/api/orders/')) {
            const id = path.split('/')[3];
            if (method === 'DELETE') {
                await dbRun(env.DB, 'DELETE FROM orders WHERE id = ?', [id]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // 2. Page Routes
        if (path === '/' || path === '/index') {
            const setting = await dbFirst(env.DB, 'SELECT * FROM settings LIMIT 1');
            const siteTitle = setting ? JSON.parse(setting.value).title : "B2Menu";
            return new Response(userPage(siteTitle), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }

        if (path === '/admin') {
            return new Response(adminPage(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }

        if (path === '/login') {
            return new Response(loginPage(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }

        return new Response('Not Found', { status: 404 });

    } catch (err: any) {
        console.error(err);
        return new Response(`Internal Server Error: ${err.message}`, { status: 500 });
    }
};
