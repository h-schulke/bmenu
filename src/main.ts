async function loadMenu() {
  const res = await fetch('/api/menu');
  const data = await res.json();

  if (!data.success) {
    document.body.innerHTML = '<p>메뉴를 불러오는 데 실패했습니다.</p>';
    return;
  }

  const menuList = data.menu.map((item: any) => `
    <li>
      <strong>${item.name}</strong> - ${item.price}원<br>
      <small>${item.description}</small>
    </li>
  `).join('');

  document.body.innerHTML = `
    <h1>b2menu 메뉴</h1>
    <ul>${menuList}</ul>
  `;
}

loadMenu();
