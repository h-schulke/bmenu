// public/app.js

let currentView = 'user'; // 'user' (사용자 -> 메뉴) or 'menu' (메뉴 -> 사용자)
let selectedMenuId = null;

// 초기화
document.addEventListener('DOMContentLoaded', async () => {
    await loadSiteTitle();
    await loadMenus();
    await loadOrders();

    document.getElementById('toggle-view').addEventListener('click', toggleView);
    document.getElementById('submit-order').addEventListener('click', submitOrder);
});

// 사이트 제목 가져오기
async function loadSiteTitle() {
    try {
        const res = await fetch('/api/settings');
        const data = await res.json();
        document.getElementById('site-title').innerText = data.site_title || 'bmenu';
    } catch (e) { console.error("Title load error", e); }
}

// 메뉴 목록 가져와서 렌더링
async function loadMenus() {
    const container = document.getElementById('menu-container');
    try {
        const res = await fetch('/api/menus');
        const menus = await res.json();
        
        container.innerHTML = menus.map(m => `
            <div onclick="openModal(${m.id}, '${m.category}/${m.name}')" 
                 class="p-3 gh-border rounded-md cursor-pointer hover:bg-gray-50 transition-colors flex justify-between">
                <span class="font-medium">${m.category}/${m.name}</span>
                <span class="text-gray-400 text-sm">선택 ➔</span>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = '<p class="text-red-500">메뉴를 불러오지 못했습니다.</p>';
    }
}

// 주문 내역 가져오기 및 렌더링
async function loadOrders() {
    const list = document.getElementById('order-list');
    const header = document.getElementById('order-header');
    
    try {
        const res = await fetch('/api/orders');
        const orders = await res.json();

        if (currentView === 'user') {
            header.innerHTML = `<th class="p-3 text-sm font-semibold">사용자</th><th class="p-3 text-sm font-semibold">메뉴</th>`;
            list.innerHTML = orders.map(o => `
                <tr>
                    <td class="p-3 text-sm">${o.user_name}</td>
                    <td class="p-3 text-sm">${o.menu_name}</td>
                </tr>
            `).join('');
        } else {
            header.innerHTML = `<th class="p-3 text-sm font-semibold">메뉴</th><th class="p-3 text-sm font-semibold">사용자</th>`;
            // 메뉴별 그룹화 로직
            const grouped = orders.reduce((acc, curr) => {
                acc[curr.menu_name] = acc[curr.menu_name] ? acc[curr.menu_name] + ', ' + curr.user_name : curr.user_name;
                return acc;
            }, {});
            
            list.innerHTML = Object.entries(grouped).map(([menu, users]) => `
                <tr>
                    <td class="p-3 text-sm">${menu}</td>
                    <td class="p-3 text-sm">${users}</td>
                </tr>
            `).join('');
        }
    } catch (e) {
        list.innerHTML = '<tr><td colspan="2" class="p-3 text-center text-gray-500">주문 내역이 없습니다.</td></tr>';
    }
}

// 뷰 토글 함수
function toggleView() {
    currentView = currentView === 'user' ? 'menu' : 'user';
    loadOrders();
}

// 모달 제어
function openModal(id, name) {
    selectedMenuId = id;
    document.getElementById('modal-menu-name').innerText = name;
    document.getElementById('order-modal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('order-modal').style.display = 'none';
    document.getElementById('user-name').value = '';
    document.getElementById('user-pw').value = '';
}

// 주문 제출
async function submitOrder() {
    const user_name = document.getElementById('user-name').value;
    const user_pw = document.getElementById('user-pw').value;

    if (!user_name || user_pw.length !== 4) {
        alert('이름과 4자리 비밀번호를 정확히 입력해주세요.');
        return;
    }

    try {
        const res = await fetch('/api/orders', {
            method: 'POST',
            body: JSON.stringify({ menu_id: selectedMenuId, user_name, user_pw }),
            headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
            alert('주문이 완료되었습니다!');
            closeModal();
            loadOrders();
        }
    } catch (e) {
        alert('주문 중 오류가 발생했습니다.');
    }
}
