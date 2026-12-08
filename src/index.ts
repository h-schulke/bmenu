import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { prettyJSON } from 'hono/pretty-json'

type Env = {
  DB: D1Database
}

const app = new Hono<{ Bindings: Env }>()

app.use('*', cors())
app.use('*', prettyJSON())

// ---------- DB 헬퍼 ----------
async function dbAll(db: D1Database, sql: string, params: any[] = []) {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  const res = await stmt.all()
  return res.results
}

async function dbRun(db: D1Database, sql: string, params: any[] = []) {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  return await stmt.run()
}

async function dbFirst(db: D1Database, sql: string, params: any[] = []) {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  const res = await stmt.first()
  return res
}

// ---------- API: 사이트 설정 ----------
app.get('/api/setting', async (c) => {
  const row = await dbFirst(c.env.DB, "SELECT value FROM settings WHERE key = 'site_title'")
  return c.json({ site_title: row ? (row as any).value : 'B2Menu 음료 주문' })
})

app.post('/api/setting', async (c) => {
  const { site_title } = await c.req.json()
  await dbRun(c.env.DB, "INSERT INTO settings(key, value) VALUES('site_title', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [site_title])
  return c.json({ ok: true })
})

// ---------- API: 메뉴 ----------
app.get('/api/menus', async (c) => {
  const menus = await dbAll(c.env.DB, 'SELECT * FROM menus ORDER BY order_num ASC, id ASC')
  return c.json(menus)
})

app.post('/api/menus', async (c) => {
  const { order_num, category, name } = await c.req.json()
  await dbRun(c.env.DB, 'INSERT INTO menus (order_num, category, name) VALUES (?, ?, ?)', [order_num, category, name])
  return c.json({ ok: true })
})

app.put('/api/menus/:id', async (c) => {
  const id = c.req.param('id')
  const { order_num, category, name } = await c.req.json()
  await dbRun(c.env.DB, 'UPDATE menus SET order_num = ?, category = ?, name = ? WHERE id = ?', [order_num, category, name, id])
  return c.json({ ok: true })
})

app.delete('/api/menus/:id', async (c) => {
  const id = c.req.param('id')
  await dbRun(c.env.DB, 'DELETE FROM menus WHERE id = ?', [id])
  return c.json({ ok: true })
})

// ---------- API: 주문 ----------
app.get('/api/orders', async (c) => {
  const orders = await dbAll(c.env.DB, 'SELECT * FROM orders ORDER BY created_at DESC')
  return c.json(orders)
})

app.post('/api/orders', async (c) => {
  const { menu_id, user_name, user_pwd } = await c.req.json()
  if (!menu_id || !user_name || !user_pwd || user_pwd.length !== 4) {
    return c.json({ error: '이름과 4자리 비밀번호를 입력하세요.' }, 400)
  }
  await dbRun(c.env.DB, 'INSERT INTO orders (menu_id, user_name, user_pwd) VALUES (?, ?, ?)', [menu_id, user_name, user_pwd])
  return c.json({ ok: true })
})

app.delete('/api/orders/:id', async (c) => {
  const id = c.req.param('id')
  const { user_pwd } = await c.req.json()
  const order = await dbFirst(c.env.DB, 'SELECT user_pwd FROM orders WHERE id = ?', [id])
  if (!order || (order as any).user_pwd !== user_pwd) {
    return c.json({ error: '비밀번호가 일치하지 않습니다.' }, 403)
  }
  await dbRun(c.env.DB, 'DELETE FROM orders WHERE id = ?', [id])
  return c.json({ ok: true })
})

// ---------- HTML 유틸리티 ----------
function html(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Inter', system-ui, -apple-system, sans-serif; }
    .github-btn { @apply bg-slate-900 text-white text-sm px-3 py-1.5 rounded-md hover:bg-slate-800 transition; }
    .github-input { @apply block w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-slate-900 focus:border-slate-900 outline-none; }
  </style>
</head>
<body class="bg-white text-slate-900">
${body}
</body>
</html>`
}

// ---------- 메인 페이지 ----------
app.get('/', async (c) => {
  const setting = await dbFirst(c.env.DB, "SELECT value FROM settings WHERE key = 'site_title'")
  const siteTitle = setting ? (setting as any).value : 'B2Menu 음료 주문'
  const menus = await dbAll(c.env.DB, 'SELECT * FROM menus ORDER BY order_num ASC, id ASC')
  const orders = await dbAll(c.env.DB, 'SELECT * FROM orders ORDER BY created_at DESC')

  const menusJson = JSON.stringify(menus).replace(/"/g, '&quot;')
  const ordersJson = JSON.stringify(orders).replace(/"/g, '&quot;')

  const body = `
  <div class="max-w-4xl mx-auto px-4 py-8">
    <!-- 헤더 -->
    <header class="flex items-center justify-between mb-8 border-b pb-4">
      <div>
        <h1 class="text-2xl font-bold tracking-tight" id="siteTitle">${siteTitle}</h1>
        <p class="text-sm text-slate-500 mt-1">음료 메뉴를 선택해 주세요</p>
      </div>
      <a href="/admin" class="text-sm text-slate-600 hover:text-slate-900 underline">관리자 페이지</a>
    </header>

    <!-- 메뉴 선택 구역 -->
    <section class="mb-8">
      <h2 class="text-lg font-semibold mb-4">메뉴 선택</h2>
      <div id="menuGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <!-- JS로 렌더링 -->
      </div>
    </section>

    <!-- 선택 내역 구역 -->
    <section class="border border-slate-200 rounded-lg p-6 bg-slate-50">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-lg font-semibold">선택 내역</h2>
        <button id="toggleView" class="github-btn">
          메뉴별 보기
        </button>
      </div>
      <div id="ordersContainer"></div>
    </section>
  </div>

  <!-- 주문 팝업 -->
  <div id="orderModal" class="fixed inset-0 hidden items-center justify-center bg-black/40 z-50 backdrop-blur-sm">
    <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-200">
      <h3 class="text-lg font-bold mb-2" id="modalMenuTitle">메뉴 선택</h3>
      <p class="text-xs text-slate-500 mb-4">비밀번호를 통해 선택한 메뉴 수정/삭제가 가능합니다.</p>
      
      <input type="hidden" id="modalMenuId">
      
      <div class="space-y-3">
        <input type="text" id="orderUserName" placeholder="이름" class="github-input">
        <input type="password" id="orderUserPwd" maxlength="4" placeholder="4자리 비밀번호" class="github-input">
      </div>
      
      <div class="flex gap-2 mt-6">
        <button id="confirmOrder" class="github-btn flex-1">주문 완료</button>
        <button id="closeModal" class="text-slate-500 hover:text-slate-900 text-sm">취소</button>
      </div>
    </div>
  </div>

  <!-- 수정/삭제 확인 팝업 -->
  <div id="editModal" class="fixed inset-0 hidden items-center justify-center bg-black/40 z-50 backdrop-blur-sm">
    <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-200">
      <h3 class="text-lg font-bold mb-2">주문 수정/삭제</h3>
      <p class="text-sm text-slate-600 mb-4">4자리 비밀번호를 입력하세요.</p>
      <input type="hidden" id="editOrderId">
      <input type="password" id="editUserPwd" maxlength="4" placeholder="비밀번호" class="github-input mb-4">
      <div class="flex gap-2">
        <button id="deleteOrderBtn" class="bg-red-600 text-white text-sm px-3 py-1.5 rounded-md hover:bg-red-700 transition flex-1">삭제</button>
        <button id="closeEditModal" class="github-btn flex-1">닫기</button>
      </div>
    </div>
  </div>

  <script>
    const menus = ${menusJson};
    const orders = ${ordersJson};
    let isMenuView = false;

    function renderMenus() {
      const grid = document.getElementById('menuGrid');
      grid.innerHTML = menus.map(m => 
        \`\`<div class="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 cursor-pointer transition group">
          <span class="text-xs text-slate-400 font-medium">\${m.category}</span>
          <h3 class="text-lg font-semibold mt-1">\${m.name}</h3>
          <button onclick="openOrderModal(\${m.id}, '\${m.category} / \${m.name}')" class="mt-3 w-full github-btn">선택하기</button>
        </div>\`\`
      ).join('');
    }

    function renderOrders() {
      const container = document.getElementById('ordersContainer');
      let html = '';

      if (!isMenuView) {
        // 사용자별 보기
        const byUser = {};
        orders.forEach(o => {
          if (!byUser[o.user_name]) byUser[o.user_name] = [];
          byUser[o.user_name].push(o);
        });
        Object.entries(byUser).forEach(([user, items]) => {
          html += \`<div class="mb-4"><div class="font-semibold text-slate-700 mb-2">\${user}</div>\`;
          items.forEach(o => {
            const menu = menus.find(m => m.id == o.menu_id);
            html += \`<div class="flex justify-between items-center px-3 py-2 bg-white rounded border border-slate-200 mb-2">
              <span class="text-sm">\${menu ? menu.category + ' / ' + menu.name : '알 수 없음'}</span>
              <button onclick="openEditModal(\${o.id})" class="text-xs text-slate-500 hover:text-red-600">관리</button>
            </div>\`;
          });
          html += \`</div>\`;
        });
      } else {
        // 메뉴별 보기
        const byMenu = {};
        orders.forEach(o => {
          if (!byMenu[o.menu_id]) byMenu[o.menu_id] = [];
          byMenu[o.menu_id].push(o);
        });
        Object.entries(byMenu).forEach(([menuId, items]) => {
          const menu = menus.find(m => m.id == menuId);
          html += \`<div class="mb-4"><div class="font-semibold text-slate-700 mb-2">\${menu ? menu.category + ' / ' + menu.name : '알 수 없음'}</div>\`;
          items.forEach(o => {
            html += \`<div class="flex justify-between items-center px-3 py-2 bg-white rounded border border-slate-200 mb-2">
              <span class="text-sm">\${o.user_name}</span>
              <button onclick="openEditModal(\${o.id})" class="text-xs text-slate-500 hover:text-red-600">관리</button>
            </div>\`;
          });
          html += \`</div>\`;
        });
      }
      container.innerHTML = html || '<p class="text-sm text-slate-400">선택된 내역이 없습니다.</p>';
    }

    function openOrderModal(menuId, menuName) {
      document.getElementById('modalMenuId').value = menuId;
      document.getElementById('modalMenuTitle').textContent = menuName;
      document.getElementById('orderUserName').value = '';
      document.getElementById('orderUserPwd').value = '';
      document.getElementById('orderModal').classList.remove('hidden');
      document.getElementById('orderModal').classList.add('flex');
    }

    document.getElementById('closeModal').onclick = () => {
      document.getElementById('orderModal').classList.add('hidden');
      document.getElementById('orderModal').classList.remove('flex');
    };

    document.getElementById('confirmOrder').onclick = async () => {
      const menuId = document.getElementById('modalMenuId').value;
      const name = document.getElementById('orderUserName').value;
      const pwd = document.getElementById('orderUserPwd').value;

      if (!name || !pwd || pwd.length !== 4) {
        alert('이름과 4자리 비밀번호를 입력하세요.');
        return;
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ menu_id: parseInt(menuId), user_name: name, user_pwd: pwd })
      });

      if (res.ok) {
        document.getElementById('orderModal').classList.add('hidden');
        document.getElementById('orderModal').classList.remove('flex');
        location.reload();
      } else {
        alert('주문 중 오류가 발생했습니다.');
      }
    };

    function openEditModal(orderId) {
      document.getElementById('editOrderId').value = orderId;
      document.getElementById('editUserPwd').value = '';
      document.getElementById('editModal').classList.remove('hidden');
      document.getElementById('editModal').classList.add('flex');
    }

    document.getElementById('closeEditModal').onclick = () => {
      document.getElementById('editModal').classList.add('hidden');
      document.getElement
