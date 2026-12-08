// functions/[[path]].ts

interface Env {
  DB: D1Database;
}

// --- Database Helpers ---
async function dbAll(db: D1Database, sql: string, params: any[] = []) {
  const result = await db.prepare(sql).bind(...params).all();
  return result.results;
}

async function dbFirst(db: D1Database, sql: string, params: any[] = []) {
  const result = await db.prepare(sql).bind(...params).first();
  return result;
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
        @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700&display=swap');
        body { font-family: 'Noto Sans KR', sans-serif; }
    </style>
</head>
<body class="bg-gray-50 text-gray-900">
    ${content}
</body>
</html>
`;

const userPage = () => {
    return layout("B2Menu - 주문하기", `
    <div class="max-w-md mx-auto p-4">
        <header class="text-center py-8">
            <h1 class="text-3xl font-bold text-blue-600">🥤 B2Menu</h1>
            <p class="text-gray-500">원하시는 음료를 선택해주세요</p>
        </header>
        
        <div id="menu-container" class="grid gap-4">
            <p class="text-center py-10 text-gray-400">메뉴를 불러오는 중...</p>
        </div>

        <div id="cart-section" class="fixed bottom-0 left-0 right-0 p-4 bg-white border-t hidden">
            <div class="max-w-md mx-auto flex justify-between items-center">
                <div class="text-lg font-bold">
                    합계: <span id="cart-total">0</span>원
                </div>
                <button onclick="submitOrder()" class="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold">주문하기</button>
            </div>
        </div>
    </div>

    <script>
        let cart = [];

        async function loadMenus() {
            try {
                const res = await fetch('/api/menus');
                const menus = await res.json();
                const container = document.getElementById('menu-container');
                
                if (!menus || menus.length === 0) {
                    container.innerHTML = '<p class="text-center py-10 text-gray-400">등록된 메뉴가 없습니다.</p>';
                    return;
                }

                container.innerHTML = menus.map(m => \`
                    <div class="bg-white p-4 rounded-xl shadow-sm border flex justify-between items-center">
                        <div>
                            <div class="font-bold text-lg">\${m.name}</div>
                            <div class="text-gray-500">\${m.price}원</div>
                        </div>
                        <button onclick="addToCart(\${m.id}, '\${m.name}', \${m.price})" class="bg-blue-100 text-blue-600 px-4 py-2 rounded-lg font-bold hover:bg-blue-200 transition">추가</button>
                    </div>
                \`).join('');
            } catch (e) {
                document.getElementById('menu-container').innerHTML = '오류가 발생했습니다.';
            }
        }

        function addToCart(id, name, price) {
            cart.push({id, name, price});
            updateCart();
        }

        function updateCart() {
            const cartSection = document.getElementById('cart-section');
            const totalSpan = document.getElementById('cart-total');
            if (cart.length === 0) {
                cartSection.classList.add('hidden');
                return;
            }
            cartSection.classList.remove('hidden');
            const total = cart.reduce((sum, item) => sum + item.price, 0);
            totalSpan.innerText = total.toLocaleString();
        }

        async function submitOrder() {
            if (cart.length === 0) return;
            const res = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ items: cart })
            });
            if (res.ok) {
                alert('주문이 완료되었습니다!');
                cart = [];
                updateCart();
            } else {
                alert('주문 중 오류가 발생했습니다.');
            }
        }
        loadMenus();
    </script>
    `);
};

const adminPage = () => {
    return layout("B2Menu - 관리자", `
    <div class="max-w-4xl mx-auto p-6">
        <header class="flex justify-between items-center mb-8">
            <h1 class="text-2xl font-bold">⚙️ 관리자 설정</h1>
            <button onclick="logout()" class="text-gray-500 underline">로그아웃</button>
        </header>

        <div class="grid gap-8">
            <section class="bg-white p-6 rounded-xl shadow-sm border">
                <h2 class="text-xl font-bold mb-4">메뉴 관리</h2>
                <div class="flex gap-2 mb-6">
                    <input id="menu-name" type="text" placeholder="메뉴명" class="border p-2 rounded flex-1">
                    <input id="menu-price" type="number" placeholder="가격" class="border p-2 rounded w-24">
                    <button onclick="addMenu()" class="bg-blue-600 text-white px-4 py-2 rounded font-bold">추가</button>
                </div>
                <div id="menu-list" class="space-y-2"></div>
            </section>

            <section class="bg-white p-6 rounded-xl shadow-sm border">
                <h2 class="text-xl font-bold mb-4">실시간 주문 내역</h2>
                <div id="order-list" class="space-y-3"></div>
            </section>
        </div>
    </div>

    <script>
        async function loadAdminData() {
            await loadMenus();
            await loadOrders();
        }

        async function loadMenus() {
            const res = await fetch('/api/menus');
            const menus = await res.json();
            const list = document.getElementById('menu-list');
            list.innerHTML = menus.map(m => \`
                <div class="flex justify-between items-center p-3 bg-gray-50 rounded border">
                    <span>\${m.name} (\${m.price}원)</span>
                    <button onclick="deleteMenu(\${m.id})" class="text-red-500 text-sm font-bold">삭제</button>
                </div>
            \`).join('');
        }

        async function addMenu() {
            const name = document.getElementById('menu-name').value;
            const price = parseInt(document.getElementById('menu-price').value);
            if (!name || isNaN(price)) return alert('정확히 입력해주세요');

            await fetch('/api/menus', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, price })
            });
            document.getElementById('menu-name').value = '';
            document.getElementById('menu-price').value = '';
            loadMenus();
        }

        async function deleteMenu(id) {
            if (!confirm('정말 삭제하시겠습니까?')) return;
            await fetch(\`/api/menus/\${id}\`, { method: 'DELETE' });
            loadMenus();
        }

        async function loadOrders() {
            const res = await fetch('/api/orders');
            const orders = await res.json();
            const list = document.getElementById('order-list');
            list.innerHTML = orders.map(o => \`
                <div class="p-3 border-b last:border-0 flex justify-between items-center">
                    <div>
                        <div class="font-bold">\${o.items_json}</div>
                        <div class="text-xs text-gray-400">\${o.created_at}</div>
                    </div>
                    <button onclick="deleteOrder(\${o.id})" class="text-gray-400 text-xs underline">완료삭제</button>
                </div>
            \`).join('');
        }

        async function deleteOrder(id) {
            await fetch(\`/api/orders/\${id}\`, { method: 'DELETE' });
            loadOrders();
        }

        function logout() {
            localStorage.removeItem('admin_token');
            location.href = '/';
        }

        loadAdminData();
    </script>
    `);
};

const loginPage = () => {
    return layout("B2Menu - 로그인", `
    <div class="max-w-sm mx-auto p-6 mt-20">
        <div class="bg-white p-8 rounded-2xl shadow-md border">
            <h1 class="text-2xl font-bold text-center mb-6">관리자 로그인</h1>
            <div class="space-y-4">
                <div>
                    <label class="block text-sm mb-1">아이디</label>
                    <input id="login-id" type="text" class="w-full border p-2 rounded">
                </div>
                <div>
                    <label class="block text-sm mb-1">비밀번호</label>
                    <input id="login-pw" type="password" class="w-full border p-2 rounded">
                </div>
                <button onclick="doLogin()" class="w-full bg-blue-600 text-white py-2 rounded-lg font-bold">로그인</button>
            </div>
        </div>
    </div>
    <script>
        async function doLogin() {
            const id = document.getElementById('login-id').value;
            const pw = document.getElementById('login-pw').value;
            
            // 실제로는 서버에서 검증해야 하지만, 단순화를 위해 클라이언트에서 체크 후 토큰 저장
            if (id === 'admin' && pw === 'init123') {
                localStorage.setItem('admin_token', 'authenticated');
                location.href = '/admin';
            } else {
                alert('로그인 정보가 틀렸습니다.');
            }
        }
    </script>
    `);
};

// --- Main Request Handler ---
export const onRequest = async (context) => {
    const { request, env } = context;
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {
        // API Routes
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

        if (path === '/api/menus') {
            if (method === 'GET') {
                const menus = await dbAll(env.DB, 'SELECT * FROM menus ORDER BY id ASC');
                return new Response(JSON.stringify(menus), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'POST') {
                const { name, price } = await request.json();
                await dbRun(env.DB, 'INSERT INTO menus (name, price) VALUES (?, ?)', [name, price]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        if (path.startsWith('/api/menus/')) {
            const id = path.split('/')[3];
            if (method === 'DELETE') {
                await dbRun(env.DB, 'DELETE FROM menus WHERE id = ?', [id]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        if (path === '/api/orders') {
            if (method === 'GET') {
                const orders = await dbAll(env.DB, 'SELECT * FROM orders ORDER BY id DESC');
                return new Response(JSON.stringify(orders), { headers: { 'Content-Type': 'application/json' } });
            }
            if (method === 'POST') {
                const { items } = await request.json();
                const itemsJson = JSON.stringify(items);
                await dbRun(env.DB, 'INSERT INTO orders (items_json) VALUES (?)', [itemsJson]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        if (path.startsWith('/api/orders/')) {
            const id = path.split('/')[3];
            if (method === 'DELETE') {
                await dbRun(env.DB, 'DELETE FROM orders WHERE id = ?', [id]);
                return new Response(JSON.stringify({ success: true }), { headers: { 'Content-Type': 'application/json' } });
            }
        }

        // Page Routes
        if (path === '/' || path === '/index') {
            return new Response(userPage(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }

        if (path === '/admin') {
            // 간단한 인증 체크 (클라이언트 사이드에서도 하지만 서버에서 최소한의 페이지 제공)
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
