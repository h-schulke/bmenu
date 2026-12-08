import { Hono } from 'hono'
import { cors } from 'hono/cors'

type Env = { DB: D1Database }
const app = new Hono<{ Bindings: Env }>()
app.use('*', cors())

async function q(db: D1Database, sql: string, p: any[] = []) {
  const s = db.prepare(sql); p.forEach((v, i) => s.bind(i + 1, v)); return (await s.all()).results
}
async function r(db: D1Database, sql: string, p: any[] = []) {
  const s = db.prepare(sql); p.forEach((v, i) => s.bind(i + 1, v)); return await s.run()
}
async function f(db: D1Database, sql: string, p: any[] = []) {
  const s = db.prepare(sql); p.forEach((v, i) => s.bind(i + 1, v)); return await s.first()
}

app.get('/api/setting', async (c) => {
  const row = await f(c.env.DB, "SELECT value FROM settings WHERE key='site_title'")
  return c.json({ site_title: row ? (row as any).value : 'B2Menu 음료 주문' })
})
app.post('/api/setting', async (c) => {
  const { site_title } = await c.req.json()
  await r(c.env.DB, "INSERT INTO settings(key,value) VALUES('site_title',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [site_title])
  return c.json({ ok: true })
})
app.get('/api/menus', async (c) => c.json(await q(c.env.DB, 'SELECT * FROM menus ORDER BY order_num ASC, id ASC')))
app.post('/api/menus', async (c) => {
  const { order_num, category, name } = await c.req.json()
  await r(c.env.DB, 'INSERT INTO menus(order_num,category,name) VALUES(?,?,?)', [order_num, category, name])
  return c.json({ ok: true })
})
app.put('/api/menus/:id', async (c) => {
  const { order_num, category, name } = await c.req.json()
  await r(c.env.DB, 'UPDATE menus SET order_num=?,category=?,name=? WHERE id=?', [order_num, category, name, c.req.param('id')])
  return c.json({ ok: true })
})
app.delete('/api/menus/:id', async (c) => {
  await r(c.env.DB, 'DELETE FROM menus WHERE id=?', [c.req.param('id')])
  return c.json({ ok: true })
})
app.get('/api/orders', async (c) => c.json(await q(c.env.DB, 'SELECT * FROM orders ORDER BY created_at DESC')))
app.post('/api/orders', async (c) => {
  const { menu_id, user_name, user_pwd } = await c.req.json()
  if (!menu_id || !user_name || !user_pwd || user_pwd.length !== 4) return c.json({ error: '이름과 4자리 비밀번호 입력' }, 400)
  await r(c.env.DB, 'INSERT INTO orders(menu_id,user_name,user_pwd) VALUES(?,?,?)', [menu_id, user_name, user_pwd])
  return c.json({ ok: true })
})
app.delete('/api/orders/:id', async (c) => {
  const { user_pwd } = await c.req.json()
  const o = await f(c.env.DB, 'SELECT user_pwd FROM orders WHERE id=?', [c.req.param('id')])
  if (!o || (o as any).user_pwd !== user_pwd) return c.json({ error: '비밀번호 불일치' }, 403)
  await r(c.env.DB, 'DELETE FROM orders WHERE id=?', [c.req.param('id')])
  return c.json({ ok: true })
})
function html(t: string, b: string) {
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${t}</title><script src="https://cdn.tailwindcss.com"></script><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet"><style>body{font-family:'Inter',system-ui,-apple-system,sans-serif;}.b{@apply bg-slate-900 text-white text-sm px-3 py-1.5 rounded-md hover:bg-slate-800;}.i{@apply block w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-slate-900 outline-none;}</style></head><body class="bg-white text-slate-900">${b}</body></html>`
}

app.get('/', async (c) => {
  const s = await f(c.env.DB, "SELECT value FROM settings WHERE key='site_title'")
  const title = s ? (s as any).value : 'B2Menu 음료 주문'
  const menus = await q(c.env.DB, 'SELECT * FROM menus ORDER BY order_num ASC, id ASC')
  const orders = await q(c.env.DB, 'SELECT * FROM orders ORDER BY created_at DESC')
  const mj = JSON.stringify(menus).replace(/"/g, '&quot;')
  const oj = JSON.stringify(orders).replace(/"/g, '&quot;')

  const body = `
  <div class="max-w-4xl mx-auto px-4 py-8">
    <header class="flex items-center justify-between mb-8 border-b pb-4">
      <div><h1 class="text-2xl font-bold">${title}</h1><p class="text-sm text-slate-500 mt-1">음료 메뉴를 선택해 주세요</p></div>
      <a href="/admin" class="text-sm text-slate-600 hover:text-slate-900 underline">관리자 페이지</a>
    </header>
    <section class="mb-8"><h2 class="text-lg font-semibold mb-4">메뉴 선택</h2><div id="g" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"></div></section>
    <section class="border border-slate-200 rounded-lg p-6 bg-slate-50">
      <div class="flex items-center justify-between mb-4"><h2 class="text-lg font-semibold">선택 내역</h2><button id="tv" class="b">메뉴별 보기</button></div>
      <div id="oc"></div>
    </section>
  </div>
  <div id="om" class="fixed inset-0 hidden items-center justify-center bg-black/40 z-50 backdrop-blur-sm">
    <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-200">
      <h3 class="text-lg font-bold mb-2" id="mt">메뉴 선택</h3>
      <p class="text-xs text-slate-500 mb-4">비밀번호를 통해 선택한 메뉴 수정/삭제가 가능합니다.</p>
      <input type="hidden" id="mid">
      <div class="space-y-3"><input type="text" id="un" placeholder="이름" class="i"><input type="password" id="up" maxlength="4" placeholder="4자리 비밀번호" class="i"></div>
      <div class="flex gap-2 mt-6"><button id="co" class="b flex-1">주문 완료</button><button id="cm" class="text-slate-500 hover:text-slate-900 text-sm">취소</button></div>
    </div>
  </div>
  <div id="em" class="fixed inset-0 hidden items-center justify-center bg-black/40 z-50 backdrop-blur-sm">
    <div class="bg-white rounded-lg shadow-xl p-6 w-full max-w-md border border-slate-200">
      <h3 class="text-lg font-bold mb-2">주문 수정/삭제</h3>
      <p class="text-sm text-slate-600 mb-4">4자리 비밀번호를 입력하세요.</p>
      <input type="hidden" id="eid"><input type="password" id="ep" maxlength="4" placeholder="비밀번호" class="i mb-4">
      <div class="flex gap-2"><button id="dob" class="bg-red-600 text-white text-sm px-3 py-1.5 rounded-md hover:bg-red-700 flex-1">삭제</button><button id="ce" class="b flex-1">닫기</button></div>
    </div>
  </div>
  <script>
    const menus=${mj}, orders=${oj}, isMV=false;
    function rm(){
      document.getElementById('g').innerHTML=menus.map(m=>'<div class="border border-slate-200 rounded-lg p-4 hover:bg-slate-50 cursor-pointer"><span class="text-xs text-slate-400">'+m.category+'</span><h3 class="text-lg font-semibold mt-1">'+m.name+'</h3><button onclick="om('+m.id+',\''+m.category+'/'+m.name+'\')" class="mt-3 w-full b">선택하기</button></div>').join('')
    }
    function ro(){
      const con=document.getElementById('oc'); let h='';
      if(!isMV){
        const bu={};
        orders.forEach(o=>{if(!bu[o.user_name])bu[o.user_name]=[];bu[o.user_name].push(o)});
        Object.entries(bu).forEach(([u,its])=>{
          h+='<div class="mb-4"><div class="font-semibold text-slate-700 mb-2">'+u+'</div>';
          its.forEach(o=>{
            const m=menus.find(x=>x.id==o.menu_id);
            h+='<div class="flex justify-between items-center px-3 py-2 bg-white rounded border border-slate-200 mb-2"><span class="text-sm">'+(m?m.category+' / '+m.name:'?')+'</span><button onclick="oe('+o.id+')" class="text-xs text-slate-500 hover:text-red-600">관리</button></div>';
          });
          h+='</div>';
        });
      } else {
        const bm={};
        orders.forEach(o=>{if(!bm[o.menu_id])bm[o.menu_id]=[];bm[o.menu_id].push(o)});
        Object.entries(bm).forEach(([mi,its])=>{
          const m=menus.find(x=>x.id==mi);
          h+='<div class="mb-4"><div class="font-semibold text-slate-700 mb-2">'+(m?m.category+' / '+m.name:'?')+'</div>';
          its.forEach(o=>{
            h+='<div class="flex justify-between items-center px-3 py-2 bg-white rounded border border-slate-200 mb-2"><span class="text-sm">'+o.user_name+'</span><button onclick="oe('+o.id+')" class="text-xs text-slate-500 hover:text-red-600">관리</button></div>';
          });
          h+='</div>';
        });
      }
      con.innerHTML=h||'<p class="text-sm text-slate-400">선택된 내역이 없습니다.</p>';
    }
    function om(id,name){
      document.getElementById('mid').value=id;
      document.getElementById('mt').textContent=name;
      document.getElementById('un').value='';
      document.getElementById('up').value='';
      document.getElementById('om').classList.remove('hidden');
      document.getElementById('om').classList.add('flex');
    }
    document.getElementById('cm').onclick=()=>{
      document.getElementById('om').classList.add('hidden');
      document.getElementById('om').classList.remove('flex');
    }
    document.getElementById('co').onclick=async()=>{
      const mid=document.getElementById('mid').value,un=document.getElementById('un').value,up=document.getElementById('up').value;
      if(!un||!up||up.length!==4){alert('이름과 4자리 비밀번호를 입력하세요.');return}
      const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({menu_id:parseInt(mid),user_name:un,user_pwd:up})});
      if(res.ok)location.reload();
    }
    function oe(id){
      document.getElementById('eid').value=id;
      document.getElementById('ep').value='';
      document.getElementById('em').classList.remove('hidden');
      document.getElementById('em').classList.add('flex');
    }
    document.getElementById('ce').onclick=()=>{
      document.getElementById('em').classList.add('hidden');
      document.getElementById('em').classList.remove('flex');
    }
    document.getElementById('dob').onclick=async()=>{
      const id=document.getElementById('eid').value,up=document.getElementById('ep').value;
      if(!up||up.length!==4){alert('4자리 비밀번호를 입력하세요.');return}
      const res=await fetch('/api/orders/'+id,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({user_pwd:up})});
      if(res.ok)location.reload();else alert('비밀번호 불일치');
    }
    document.getElementById('tv').onclick=()=>{
      isMV=!isMV;
      document.getElementById('tv').textContent=isMV?'사용자별 보기':'메뉴별 보기';
      ro();
    }
    rm();ro();
  </script>
  `
  return html('B2Menu', body)
})

app.get('/admin', async (c) => {
  const body = `
  <div class="max-w-2xl mx-auto px-4 py-8">
    <header class="flex items-center justify-between mb-8 border-b pb-4">
      <h1 class="text-2xl font-bold">관리자 페이지</h1>
      <a href="/" class="text-sm text-slate-600 hover:text-slate-900 underline">홈으로 이동</a>
    </header>
    <div id="ls" class="max-w-sm mx-auto mt-20 p-6 border border-slate-200 rounded-lg shadow-sm bg-white">
      <h2 class="text-lg font-bold mb-4">로그인</h2>
      <div class="space-y-3"><input type="text" id="ai" placeholder="아이디" class="i"><input type="password" id="ap" placeholder="비밀번호" class="i"><button id="alb" class="w-full b">로그인</button></div>
    </div>
    <div id="apn" class="hidden space-y-8">
          <div class="border border-slate-200 p-4 rounded-lg bg-white">
        <label class="block text-sm font-medium mb-2">사이트 제목</label>
        <div class="flex gap-2"><input type="text" id="sti" class="i"><button id="stb" class="b">저장</button></div>
      </div>
      <div class="border border-slate-200 p-4 rounded-lg bg-white">
        <h3 class="font-bold mb-4">메뉴 관리</h3><div id="mal" class="space-y-3 mb-4"></div>
        <div class="grid grid-cols-3 gap-2 mb-4"><input type="number" id="no" placeholder="순서" class="i"><input type="text" id="nc" placeholder="분류" class="i"><input type="text" id="nn" placeholder="이름" class="i"></div>
        <button id="amb" class="w-full b">새 메뉴 추가</button>
      </div>
    </div>
  </div>
  <script>
    const aid='admin',apw='init123';
    document.getElementById('alb').onclick=()=>{
      if(document.getElementById('ai').value===aid&&document.getElementById('ap').value===apw){
        document.getElementById('ls').classList.add('hidden');document.getElementById('apn').classList.remove('hidden');ld()
      }else alert('로그인 정보 불일치')
    }
    async function ld(){
      const st=await(await fetch('/api/setting')).json();document.getElementById('sti').value=st.site_title
      const ms=await(await fetch('/api/menus')).json();document.getElementById('mal').innerHTML=ms.map(m=>'<div class="flex items-center gap-2 p-2 border-b border-slate-100"><input type="number" value="'+m.order_num+'" onchange="um('+m.id+",'order_num',this.value)" class="w-16 i"><input type="text" value="'+m.category+'" onchange="um('+m.id+",'category',this.value)" class="flex-1 i"><input type="text" value="'+m.name+'" onchange="um('+m.id+",'name',this.value)" class="flex-1 i"><button onclick="dm('+m.id+')" class="text-red-500 text-xs">삭제</button></div>').join('')
    }
    document.getElementById('stb').onclick=async()=>{await fetch('/api/setting',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({site_title:document.getElementById('sti').value})});alert('저장')}
    document.getElementById('amb').onclick=async()=>{await fetch('/api/menus',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_num:parseInt(document.getElementById('no').value),category:document.getElementById('nc').value,name:document.getElementById('nn').value})});location.reload()}
    async function um(id,k,v){const ms=await(await fetch('/api/menus')).json();const m=ms.find(x=>x.id===id);await fetch('/api/menus/'+id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({...m,[k]:v})})}
    async function dm(id){if(confirm('삭제?')){await fetch('/api/menus/'+id,{method:'DELETE'});location.reload()}}
  </script>
  `
  return html('관리자 페이지', body)
})

export const onRequest = async (context) => {
  try {
    const response = await app.fetch(context.request, context.env, context.executionContext);
    
    // Hono의 Response 객체에서 본문과 헤더를 추출하여 
    // Cloudflare Pages가 100% 인식할 수 있는 표준 Response 객체로 새로 만듭니다.
    const body = await response.text();
    const headers = new Headers(response.headers);
    
    return new Response(body, {
      status: response.status,
      headers: headers
    });
  } catch (e) {
    console.error(e);
    return new Response("Internal Server Error", { status: 500 });
  }
};
