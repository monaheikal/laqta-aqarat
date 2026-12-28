/* لقطة للعقارات — كتالوج العقارات
   البيانات بتتقرا من شيت جوجل. لو الشيت ما فتحش، بتشتغل البيانات الاحتياطية اللي تحت. */

const SHEET_ID = '1oalhvIH-P8tkE02CLDwOtcvNIEiOxqB-pQiN8Iczu5c';
const SHEET_MAIN = 'عقارات';
const SHEET_SETTINGS = 'اعدادات';

const DEFAULT_SETTINGS = {
  company: 'لقطة للعقارات',
  whatsapp: '962700000000',
  phone: '07 0000 0000',
  demoNote: 'نسخة تجريبية للعرض — العقارات والأسعار هنا وهمية، ورقم الواتساب غير مفعّل.'
};

const FALLBACK_PROPERTIES = [
  {id:'p1', type:'سكني', title:'أرض سكنية على شارعين', region:'الحصن - حي الجراح', size:500, price:32000,
   desc:'أرض سكنية مفروزة، على شارعين 8 و6 متر، قريبة من المسجد والخدمات. جاهزة للبناء فوراً، تنظيم سكني ب.',
   images:['img/prop1.jpg','img/prop5.jpg'], lat:32.4925, lng:35.8803, status:'متاح'},
  {id:'p2', type:'زراعي', title:'أرض زراعية 4 دونم زيتون', region:'الحصن - طريق كفر عان', size:4000, price:45000,
   desc:'أربعة دونمات مزروعة زيتون، بئر ماء قريب، وصول مباشر من الطريق المعبد. مناسبة للزراعة أو الاستثمار.',
   images:['img/prop2.jpg','img/olive.jpg'], lat:32.4720, lng:35.9010, status:'متاح'},
  {id:'p3', type:'تجاري', title:'أرض تجارية على الشارع الرئيسي', region:'الحصن - وسط البلد', size:420, price:96000,
   desc:'أرض تجارية على الشارع الرئيسي، واجهة 12 متر، حولها محلات وخدمات وحركة يومية. مناسبة لمحل أو مبنى تجاري.',
   images:['img/com1.jpg'], lat:32.4895, lng:35.8785, status:'متاح'},
  {id:'p4', type:'زراعي', title:'أرض زراعية 3 دونم مع بئر', region:'الحصن - السرو', size:3000, price:38000,
   desc:'ثلاثة دونمات مزروعة، بئر ماء وخزان على الأرض، مسوّرة من ثلاث جهات، وطريق ترابي واصل لعندها.',
   images:['img/olive.jpg'], lat:32.5000, lng:35.8600, status:'متاح'},
  {id:'p5', type:'سكني', title:'أرض سكنية بإطلالة على البلد', region:'الحصن - الميدان', size:750, price:41000,
   desc:'أرض مرتفعة بإطلالة على البلد، مناسبة لبناء فيلا، الشارع أمامها 10 متر. إطلالة مفتوحة من الجهة الغربية.',
   images:['img/prop5.jpg'], lat:32.4880, lng:35.8850, status:'محجوز'},
  {id:'p6', type:'تجاري', title:'أرض تجارية على شارع الجامعة', region:'إربد - شارع الجامعة', size:600, price:120000,
   desc:'زاوية على شارع الجامعة، واجهتين، قريبة من الجامعة والمواصلات. منطقة تجارية حركة عالية.',
   images:['img/com2.jpg'], lat:32.5395, lng:35.8590, status:'متاح'}
];

const state = { all:[], settings:{...DEFAULT_SETTINGS}, type:'all', region:'all', area:'all', price:'all', sort:'new', q:'' };
let mapObj = null;

/* ---------- أدوات ---------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));

function csvUrl(sheet){
  return `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(sheet)}`;
}

function parseCsv(text){
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (quoted){
      if (c === '"' && text[i+1] === '"'){ cell += '"'; i++; }
      else if (c === '"'){ quoted = false; }
      else cell += c;
    } else {
      if (c === '"') quoted = true;
      else if (c === ','){ row.push(cell); cell = ''; }
      else if (c === '\n'){ row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c === '\r'){ /* تجاهل */ }
      else cell += c;
    }
  }
  if (cell.length || row.length){ row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ''));
}

const norm = s => String(s || '').replace(/[\u064B-\u0652]/g,'').replace(/[()（）]/g,' ').replace(/\s+/g,' ').trim();

function headerIndex(headers, candidates){
  const hs = headers.map(norm);
  for (const cand of candidates){
    const c = norm(cand);
    const i = hs.findIndex(h => h === c);
    if (i > -1) return i;
  }
  for (const cand of candidates){
    const c = norm(cand);
    const i = hs.findIndex(h => h.includes(c));
    if (i > -1) return i;
  }
  return -1;
}

function toNum(v){
  const n = Number(String(v || '').replace(/[^\d.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function rowsToProperties(rows){
  if (!rows.length) return [];
  const headers = rows[0];
  const idx = {
    id:    headerIndex(headers, ['id','كود','رقم العقار']),
    type:  headerIndex(headers, ['النوع','نوع العقار']),
    title: headerIndex(headers, ['العنوان','عنوان العقار','الاسم']),
    region:headerIndex(headers, ['المنطقة','المنطقه','المكان']),
    size:  headerIndex(headers, ['المساحة','المساحه']),
    price: headerIndex(headers, ['السعر']),
    desc:  headerIndex(headers, ['الوصف','تفاصيل']),
    lat:   headerIndex(headers, ['خط العرض','lat']),
    lng:   headerIndex(headers, ['خط الطول','lng']),
    status:headerIndex(headers, ['الحالة','الحاله'])
  };
  const imgCols = headers.map((h,i) => norm(h).startsWith('صورة') || norm(h).startsWith('صور') ? i : -1).filter(i => i > -1);

  return rows.slice(1).map((r, n) => {
    const get = i => (i > -1 && r[i] !== undefined) ? String(r[i]).trim() : '';
    const images = imgCols.map(i => get(i)).filter(Boolean);
    const p = {
      id: get(idx.id) || `row-${n+1}`,
      type: get(idx.type) || 'عقار',
      title: get(idx.title),
      region: get(idx.region),
      size: toNum(get(idx.size)),
      price: toNum(get(idx.price)),
      desc: get(idx.desc),
      images,
      lat: toNum(get(idx.lat)),
      lng: toNum(get(idx.lng)),
      status: get(idx.status) || 'متاح'
    };
    return p;
  }).filter(p => p.title);
}

async function loadData(){
  try{
    const res = await fetch(csvUrl(SHEET_MAIN), {cache:'no-store'});
    if (!res.ok) throw new Error('sheet ' + res.status);
    const text = await res.text();
    const props = rowsToProperties(parseCsv(text));
    if (!props.length) throw new Error('empty');
    state.all = props;
    document.documentElement.dataset.source = 'sheet';
  }catch(e){
    state.all = FALLBACK_PROPERTIES.map(p => ({...p, images:[...p.images]}));
    document.documentElement.dataset.source = 'fallback';
  }
  try{
    const res = await fetch(csvUrl(SHEET_SETTINGS), {cache:'no-store'});
    if (res.ok){
      const rows = parseCsv(await res.text());
      const map = {};
      rows.slice(1).forEach(r => { if (r[0]) map[norm(r[0])] = (r[1] || '').trim(); });
      if (map['اسم الشركة']) state.settings.company = map['اسم الشركة'];
      if (map['رقم الواتساب']) state.settings.whatsapp = map['رقم الواتساب'].replace(/[^\d+]/g,'');
      if (map['رقم للعرض']) state.settings.phone = map['رقم للعرض'];
      if (map['تنبيه النسخة التجريبية']) state.settings.demoNote = map['تنبيه النسخة التجريبية'];
    }
  }catch(e){ /* الإعدادات الافتراضية */ }
}

/* ---------- عرض ---------- */
const money = n => n == null ? '—' : Number(n).toLocaleString('en-US') + ' د.أ';
const areaTxt = n => n == null ? '—' : Number(n).toLocaleString('en-US') + ' م²';

function waLink(text){
  const num = String(state.settings.whatsapp).replace(/[^\d]/g,'');
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

function generalMessage(){
  return 'مرحباً لقطة للعقارات، شفت كتالوج الأراضي وحاب أستفسر عن الأراضي المتاحة.\n(الكتالوج نسخة تجريبية)';
}

function propMessage(p){
  return `مرحباً لقطة للعقارات، بستفسر عن: ${p.title} (كود ${p.id})\n`
       + `المنطقة: ${p.region}\nالمساحة: ${areaTxt(p.size)}\nالسعر: ${money(p.price)}\n`
       + `(من الكتالوج — نسخة تجريبية)`;
}

function applyFilters(){
  const q = norm(state.q).toLowerCase();
  let list = state.all.filter(p => {
    if (state.type !== 'all' && norm(p.type) !== norm(state.type)) return false;
    if (state.region !== 'all' && p.region !== state.region) return false;
    if (state.area !== 'all'){
      const [amin, amax] = state.area.split('-').map(Number);
      if (p.size == null || p.size < amin || p.size > amax) return false;
    }
    if (state.price !== 'all'){
      const [min, max] = state.price.split('-').map(Number);
      if (p.price == null || p.price < min || p.price > max) return false;
    }
    if (q){
      const hay = norm([p.title, p.region, p.desc, p.type].join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (state.sort === 'price-asc') list.sort((a,b) => (a.price||0) - (b.price||0));
  if (state.sort === 'price-desc') list.sort((a,b) => (b.price||0) - (a.price||0));
  if (state.sort === 'area-desc') list.sort((a,b) => (b.size||0) - (a.size||0));
  return list;
}

function cardHtml(p){
  const first = p.images[0] || '';
  const statusCls = norm(p.status) === 'محجوز' ? 'tag--status' : (norm(p.status) === 'مباع' ? 'tag--sold' : 'tag--status');
  return `
  <article class="card" data-id="${p.id}" tabindex="0" role="button" aria-label="${p.title}">
    <div class="card__media">
      ${first ? `<img src="${first}" alt="${p.title}" loading="lazy">` : ''}
      <div class="card__tags">
        <span class="tag">أرض ${p.type}</span>
        ${p.status && norm(p.status) !== 'متاح' ? `<span class="tag ${statusCls}">${p.status}</span>` : ''}
      </div>
      ${p.images.length > 1 ? `<span class="card__count">${p.images.length} صور</span>` : ''}
    </div>
    <div class="card__body">
      <h3 class="card__title">${p.title}</h3>
      <p class="card__region">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>
        ${p.region}
      </p>
      <div class="card__foot">
        <div class="price">${money(p.price)}<small>السعر المطلوب</small></div>
        <div class="size">${areaTxt(p.size)}</div>
      </div>
    </div>
  </article>`;
}

function render(){
  const list = applyFilters();
  const grid = $('#grid');
  grid.innerHTML = list.map(cardHtml).join('');
  $('#empty').hidden = list.length > 0;
  $('#count').textContent = list.length;
  $('#countWord').textContent = list.length === 1 ? 'أرض للبيع' : 'أراضٍ للبيع';
  $$('.card img').forEach(img => img.addEventListener('error', () => {
    img.closest('.card__media').style.background = '#E8E2D6';
    img.remove();
  }));
}

function fillRegions(){
  const sel = $('#region');
  const regions = [...new Set(state.all.map(p => p.region).filter(Boolean))];
  sel.innerHTML = '<option value="all">كل المناطق</option>' + regions.map(r => `<option value="${r}">${r}</option>`).join('');
}

/* ---------- تفاصيل العقار ---------- */
function openSheet(id){
  const p = state.all.find(x => String(x.id) === String(id));
  if (!p) return;
  $('#sheetTitle').textContent = p.title;
  $('#sheetRegion').textContent = p.region;
  $('#sheetDesc').textContent = p.desc || '';
  $('#sheetBadges').innerHTML =
    `<span class="tag">أرض ${p.type}</span>` +
    (p.status && norm(p.status) !== 'متاح' ? `<span class="tag tag--status">${p.status}</span>` : `<span class="tag tag--status">متاح</span>`);
  $('#specs').innerHTML =
    `<div class="spec"><span>السعر</span><strong>${money(p.price)}</strong></div>
     <div class="spec"><span>المساحة</span><strong>${areaTxt(p.size)}</strong></div>
     <div class="spec"><span>نوع الأرض</span><strong>${p.type}</strong></div>
     <div class="spec"><span>المنطقة</span><strong style="font-size:13px">${p.region}</strong></div>`;

  const gallery = $('#gallery');
  gallery.innerHTML = (p.images.length ? p.images : ['']).map(src =>
    src ? `<img src="${src}" alt="${p.title}" loading="lazy">` : '').join('');

  $('#waBtn').href = waLink(propMessage(p));
  const hasCoords = Number.isFinite(p.lat) && Number.isFinite(p.lng);
  $('#mapLink').style.display = hasCoords ? '' : 'none';
  if (hasCoords) $('#mapLink').href = `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;

  $('#shareBtn').onclick = async () => {
    const url = location.origin + location.pathname + '#' + encodeURIComponent(p.id);
    const text = `${p.title} — ${p.region} — ${money(p.price)}`;
    if (navigator.share){
      try{ await navigator.share({title: p.title, text, url}); }catch(e){}
    } else {
      try{ await navigator.clipboard.writeText(`${text}\n${url}`); $('#shareBtn').textContent = 'تم النسخ ✓'; }catch(e){}
    }
  };

  const sheet = $('#sheet');
  sheet.hidden = false;
  document.body.style.overflow = 'hidden';
  sheet.querySelector('.sheet__panel').scrollTop = 0;

  // الخريطة
  setTimeout(() => {
    if (!window.L) return;
    if (mapObj){ mapObj.remove(); mapObj = null; }
    const mapEl = $('#map');
    if (!hasCoords){ mapEl.innerHTML = '<div style="padding:16px;color:#6B7A74;font-size:13px">الموقع على الخريطة مش متحدد في الشيت لهذا العقار.</div>'; return; }
    mapObj = L.map(mapEl, {scrollWheelZoom:false, zoomControl:true}).setView([p.lat, p.lng], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap'
    }).addTo(mapObj);
    L.marker([p.lat, p.lng]).addTo(mapObj);
    setTimeout(() => mapObj && mapObj.invalidateSize(), 120);
  }, 60);
}

function closeSheet(){
  $('#sheet').hidden = true;
  document.body.style.overflow = '';
  if (mapObj){ mapObj.remove(); mapObj = null; }
}

/* ---------- التثبيت ---------- */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredPrompt = e;
  $('#installCard').hidden = false;
});

function setupInstall(){
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  if (isStandalone) return;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const card = $('#installCard');
  if (isIOS && !deferredPrompt){
    card.hidden = false;
    card.querySelector('p').textContent = 'على الآيفون: اضغط زر المشاركة ⤴ ثم «إضافة إلى الشاشة الرئيسية».';
    $('#installBtn').textContent = 'تمام';
    $('#installBtn').onclick = () => card.hidden = true;
    return;
  }
  $('#installBtn').onclick = async () => {
    if (!deferredPrompt){
      card.querySelector('p').textContent = 'من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».';
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    card.hidden = true;
  };
}

/* ---------- تشغيل ---------- */
async function init(){
  await loadData();

  // اسم الشركة والتنبيه
  $$('.brand__text strong').forEach(el => el.textContent = state.settings.company);
  if (state.settings.demoNote){
    $('#demoBar').lastElementChild.textContent = state.settings.demoNote;
    $('#demoNote').textContent = state.settings.demoNote;
  }
  document.title = `${state.settings.company} — أراضي للبيع في الحصن وإربد`;

  fillRegions();
  render();
  setupInstall();

  // أزرار الواتساب العامة
  const g = waLink(generalMessage());
  $('#fabWa').href = g;
  $('#ctaWa').href = g;
  $('#headerCall').href = 'tel:' + String(state.settings.whatsapp).replace(/[^\d+]/g,'');

  // فلترة
  $('#typeChips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    $$('.chip').forEach(c => c.classList.remove('is-active'));
    b.classList.add('is-active');
    state.type = b.dataset.type;
    render();
  });
  $('#region').addEventListener('change', e => { state.region = e.target.value; render(); });
  $('#area').addEventListener('change', e => { state.area = e.target.value; render(); });
  $('#price').addEventListener('change', e => { state.price = e.target.value; render(); });
  $('#sort').addEventListener('change', e => { state.sort = e.target.value; render(); });

  let t;
  $('#q').addEventListener('input', e => {
    clearTimeout(t);
    t = setTimeout(() => { state.q = e.target.value; render(); }, 140);
  });

  $('#resetFilters').addEventListener('click', () => {
    state.type='all'; state.region='all'; state.area='all'; state.price='all'; state.q=''; state.sort='new';
    $('#q').value=''; $('#region').value='all'; $('#area').value='all'; $('#price').value='all'; $('#sort').value='new';
    $$('.chip').forEach(c => c.classList.toggle('is-active', c.dataset.type === 'all'));
    render();
  });

  // فتح العقار
  $('#grid').addEventListener('click', e => {
    const card = e.target.closest('.card'); if (card) openSheet(card.dataset.id);
  });
  $('#grid').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' '){
      const card = e.target.closest('.card');
      if (card){ e.preventDefault(); openSheet(card.dataset.id); }
    }
  });
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });

  // رابط مباشر لعقار
  if (location.hash){
    const id = decodeURIComponent(location.hash.slice(1));
    if (state.all.some(p => String(p.id) === id)) setTimeout(() => openSheet(id), 300);
  }

  // Service worker (بيتسجل على طول — لو استنينا حدث load ممكن يكون فات)
  if ('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', init);
