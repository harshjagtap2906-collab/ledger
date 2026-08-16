const DB_NAME = 'stock-ledger-db';
const DB_VERSION = 1;
const STORE = 'materials';
let db = null;
let items = [];

function openDB(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      if(!database.objectStoreNames.contains(STORE)){
        database.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txStore(mode){
  return db.transaction(STORE, mode).objectStore(STORE);
}

function getAll(){
  return new Promise((resolve, reject) => {
    const req = txStore('readonly').getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function putItem(item){
  return new Promise((resolve, reject) => {
    const req = txStore('readwrite').put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function deleteFromDB(id){
  return new Promise((resolve, reject) => {
    const req = txStore('readwrite').delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function clearDB(){
  return new Promise((resolve, reject) => {
    const req = txStore('readwrite').clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function uid(){
  return 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);
}

const stampColors = [
  ['var(--stamp-1)','var(--stamp-1-bg)'],
  ['var(--stamp-2)','var(--stamp-2-bg)'],
  ['var(--stamp-3)','var(--stamp-3-bg)'],
  ['var(--stamp-4)','var(--stamp-4-bg)'],
  ['var(--stamp-5)','var(--stamp-5-bg)'],
];
function catColor(cat){
  let hash = 0;
  for(let i=0;i<cat.length;i++) hash = (hash*31 + cat.charCodeAt(i)) % 1000;
  return stampColors[hash % stampColors.length];
}

async function init(){
  try{
    db = await openDB();
    items = await getAll();
  }catch(e){
    document.getElementById('foot').textContent = 'Could not open local storage on this device/browser.';
    return;
  }
  render();

  if('serviceWorker' in navigator){
    try{ await navigator.serviceWorker.register('service-worker.js'); }catch(e){}
  }
}

async function addItem(name, cat, qty){
  const item = { id: uid(), name: name.trim(), category: (cat.trim() || 'Uncategorized'), qty: Math.max(0, Math.round(qty)) };
  items.push(item);
  await putItem(item);
  render();
}

async function updateItem(id, patch){
  const it = items.find(i => i.id === id);
  if(!it) return;
  Object.assign(it, patch);
  await putItem(it);
  render();
}

async function deleteItem(id){
  items = items.filter(i => i.id !== id);
  await deleteFromDB(id);
  render();
}

function getCategories(){
  const set = new Set(items.map(i => i.category));
  return Array.from(set).sort((a,b) => a.localeCompare(b));
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function render(){
  const cats = getCategories();
  const catFilter = document.getElementById('catFilter');
  const currentFilter = catFilter.value;
  catFilter.innerHTML = '<option value="">All categories</option>' + cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  catFilter.value = cats.includes(currentFilter) ? currentFilter : '';

  const catList = document.getElementById('catList');
  catList.innerHTML = cats.map(c => `<option value="${escapeHtml(c)}">`).join('');

  document.getElementById('statTotal').textContent = items.length;
  document.getElementById('statOut').textContent = items.filter(i => i.qty === 0).length;

  const search = document.getElementById('search').value.trim().toLowerCase();
  const catSel = catFilter.value;
  const sortBy = document.getElementById('sortBy').value;

  let visible = items.filter(i => {
    const matchesSearch = !search || i.name.toLowerCase().includes(search) || i.category.toLowerCase().includes(search);
    const matchesCat = !catSel || i.category === catSel;
    return matchesSearch && matchesCat;
  });

  visible.sort((a,b) => {
    if(sortBy === 'name') return a.name.localeCompare(b.name);
    if(sortBy === 'category') return a.category.localeCompare(b.category) || a.name.localeCompare(b.name);
    if(sortBy === 'qty-asc') return a.qty - b.qty;
    if(sortBy === 'qty-desc') return b.qty - a.qty;
    return 0;
  });

  const rowsEl = document.getElementById('rows');
  if(visible.length === 0){
    rowsEl.innerHTML = `<div class="empty"><div class="big">${items.length === 0 ? 'No materials yet' : 'Nothing matches'}</div>${items.length === 0 ? 'Add your first material above to start the ledger.' : 'Try a different search or category.'}</div>`;
  } else {
    rowsEl.innerHTML = visible.map(rowHtml).join('');
  }

  document.getElementById('foot').textContent = `${items.length} material${items.length === 1 ? '' : 's'} tracked · stored on this device`;

  attachRowHandlers();
}

function rowHtml(i){
  const [ink, bg] = catColor(i.category);
  return `
  <div class="row" data-id="${i.id}">
    <div class="mname"><input type="text" value="${escapeHtml(i.name)}" data-field="name" data-id="${i.id}"></div>
    <div class="colcat"><span class="catpill" style="color:${ink};background:${bg};">${escapeHtml(i.category)}</span></div>
    <div class="qtybox">
      <button data-act="dec" data-id="${i.id}" aria-label="Decrease quantity">−</button>
      <span class="n ${i.qty === 0 ? 'zero' : ''}">${i.qty}</span>
      <button data-act="inc" data-id="${i.id}" aria-label="Increase quantity">+</button>
    </div>
    <button class="delbtn" data-act="del" data-id="${i.id}">Remove</button>
  </div>`;
}

function attachRowHandlers(){
  document.querySelectorAll('.qtybox button').forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      const it = items.find(x => x.id === id);
      if(!it) return;
      const next = btn.dataset.act === 'inc' ? it.qty + 1 : Math.max(0, it.qty - 1);
      updateItem(id, { qty: next });
    };
  });
  document.querySelectorAll('.delbtn').forEach(btn => {
    btn.onclick = () => deleteItem(btn.dataset.id);
  });
  document.querySelectorAll('.mname input').forEach(inp => {
    inp.onchange = () => {
      const val = inp.value.trim();
      if(!val){ inp.value = items.find(x => x.id === inp.dataset.id).name; return; }
      updateItem(inp.dataset.id, { name: val });
    };
  });
}

document.getElementById('addBtn').onclick = () => {
  const nameEl = document.getElementById('fName');
  const catEl = document.getElementById('fCat');
  const qtyEl = document.getElementById('fQty');
  const errEl = document.getElementById('addErr');

  const name = nameEl.value.trim();
  const qty = parseInt(qtyEl.value, 10);

  if(!name){
    errEl.textContent = 'Enter a material name first.';
    errEl.style.display = 'block';
    nameEl.focus();
    return;
  }
  if(isNaN(qty) || qty < 0){
    errEl.textContent = 'Quantity must be zero or more.';
    errEl.style.display = 'block';
    qtyEl.focus();
    return;
  }
  errEl.style.display = 'none';
  addItem(name, catEl.value, qty);
  nameEl.value = '';
  catEl.value = '';
  qtyEl.value = '1';
  nameEl.focus();
};

['fName','fCat','fQty'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', e => { if(e.key === 'Enter') document.getElementById('addBtn').click(); });
});

document.getElementById('search').addEventListener('input', render);
document.getElementById('catFilter').addEventListener('change', render);
document.getElementById('sortBy').addEventListener('change', render);

document.getElementById('exportBtn').onclick = () => {
  const headers = ['Material', 'Category', 'Quantity'];
  const escapeCsv = (val) => {
    const s = String(val);
    if(/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [headers.join(',')];
  items.forEach(i => {
    lines.push([escapeCsv(i.name), escapeCsv(i.category), i.qty].join(','));
  });
  const csv = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'application/vnd.ms-excel' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0,10);
  a.href = url;
  a.download = `harsh-heaters-stock-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

document.getElementById('importBtn').onclick = () => {
  document.getElementById('importFile').click();
};

function parseCsv(text){
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(inQuotes){
      if(c === '"'){
        if(text[i+1] === '"'){ field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else {
      if(c === '"') inQuotes = true;
      else if(c === ','){ row.push(field); field = ''; }
      else if(c === '\n' || c === '\r'){
        if(c === '\r' && text[i+1] === '\n') i++;
        row.push(field); field = '';
        if(row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else field += c;
    }
  }
  if(field !== '' || row.length){ row.push(field); rows.push(row); }
  return rows;
}

document.getElementById('importFile').onchange = async (e) => {
  const file = e.target.files[0];
  if(!file) return;
  try{
    const text = await file.text();
    const isJson = file.name.toLowerCase().endsWith('.json');
    let incoming = [];

    if(isJson){
      const parsed = JSON.parse(text);
      if(!Array.isArray(parsed)) throw new Error('bad format');
      incoming = parsed.map(raw => ({
        name: String(raw.name || 'Unnamed'),
        category: String(raw.category || 'Uncategorized'),
        qty: Math.max(0, Math.round(Number(raw.qty) || 0))
      }));
    } else {
      const clean = text.replace(/^\uFEFF/, '');
      const rows = parseCsv(clean);
      if(rows.length === 0) throw new Error('empty file');
      const header = rows[0].map(h => h.trim().toLowerCase());
      const nameIdx = header.indexOf('material') >= 0 ? header.indexOf('material') : 0;
      const catIdx = header.indexOf('category') >= 0 ? header.indexOf('category') : 1;
      const qtyIdx = header.indexOf('quantity') >= 0 ? header.indexOf('quantity') : 2;
      const dataRows = /material|name/i.test(rows[0][0] || '') ? rows.slice(1) : rows;
      incoming = dataRows
        .filter(r => r.length && r[nameIdx] && r[nameIdx].trim())
        .map(r => ({
          name: r[nameIdx].trim(),
          category: (r[catIdx] || 'Uncategorized').trim() || 'Uncategorized',
          qty: Math.max(0, Math.round(Number(r[qtyIdx]) || 0))
        }));
    }

    if(incoming.length === 0) throw new Error('no rows found');

    const merge = confirm(`Import ${incoming.length} material(s). Click OK to merge with your current list, or Cancel to replace it entirely.`);
    if(!merge){
      await clearDB();
      items = [];
    }
    for(const raw of incoming){
      const item = { id: uid(), name: raw.name, category: raw.category, qty: raw.qty };
      items.push(item);
      await putItem(item);
    }
    render();
  }catch(err){
    alert('Could not read that file. Use a file exported from this app (.csv or .json).');
  }
  e.target.value = '';
};

if(!navigator.onLine){
  document.getElementById('statusTag').textContent = 'offline';
}
window.addEventListener('online', () => document.getElementById('statusTag').textContent = 'offline-ready');
window.addEventListener('offline', () => document.getElementById('statusTag').textContent = 'offline');

init();
