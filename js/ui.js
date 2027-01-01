  /* ---------- Navigation ---------- */

  const screens = ['home','clients','client-detail','services','library','library-detail','route','more','notes','agenda','finance','settings'];

  let currentScreen = 'home';

  let currentClientId = null;

  let currentLibraryItemId = null;

  let navStack = [];



  function showScreen(name, options={}){

    if(!screens.includes(name)) name = 'home';

    if(!options.fromBack && currentScreen && currentScreen !== name && !options.replace){

      if(['client-detail','library-detail','notes','agenda','finance','settings','route'].includes(name)){

        navStack.push({screen: currentScreen, clientId: currentClientId, libraryItemId: currentLibraryItemId});

      } else if (['home','clients','services','library','more'].includes(name)) {

        navStack = [];

      }

    }

    currentScreen = name;

    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));

    document.querySelectorAll('.nav-item[data-screen]').forEach(btn => {

      const active = btn.dataset.screen === name

        || (name === 'client-detail' && btn.dataset.screen === 'clients')

        || (name === 'library-detail' && btn.dataset.screen === 'library')

        || (['notes','agenda','finance','settings','route'].includes(name) && btn.dataset.screen === 'more');

      btn.classList.toggle('active', active);

    });

    document.querySelectorAll('.rail-btn[data-screen]').forEach(btn => {

      const active = btn.dataset.screen === name

        || (name === 'client-detail' && btn.dataset.screen === 'clients')

        || (name === 'library-detail' && btn.dataset.screen === 'library')

        || (['notes','agenda','finance','settings','route'].includes(name) && btn.dataset.screen === 'more');

      btn.classList.toggle('active', active);

    });

    updateHeader();

    renderScreen(name);

    document.getElementById('main').scrollTop = 0;

    refreshIcons();

    if(name === 'route') {

      setTimeout(()=>{ ensureMap(); map && map.resize(); }, 120);

    }

  }

  function goBack(fallback='home'){

    const prev = navStack.pop();

    if(prev){

      if(prev.screen === 'client-detail' && prev.clientId) { currentClientId = prev.clientId; }

      if(prev.screen === 'library-detail' && prev.libraryItemId) { currentLibraryItemId = prev.libraryItemId; }

      showScreen(prev.screen, {fromBack:true});

    } else {

      showScreen(fallback, {fromBack:true});

    }

  }



  function updateHeader(){

    const brand = document.getElementById('brandHome');

    const wrap = document.getElementById('pageTitleWrap');

    const title = document.getElementById('pageTitle');

    const sub = document.getElementById('pageSubtitle');

    const fab = document.getElementById('fab');

    const rootScreens = ['home','clients','services','library','more'];

    const isRoot = rootScreens.includes(currentScreen);

    brand.style.display = isRoot ? 'flex' : 'none';

    wrap.style.display = isRoot ? 'none' : 'block';



    const map = {

      'client-detail': ['Cliente', 'Detalhes e histórico completo'],

      'library-detail': ['Manual', 'Biblioteca técnica visual'],

      'notes': ['Anotações', 'Notas e lembretes técnicos'],

      'agenda': ['Agenda', 'Compromissos e visitas'],

      'finance': ['Financeiro', 'Orçamentos e pagamentos'],

      'settings': ['Configurações', 'Preferências e dados'],

      'route': ['Rotas & GPS', 'Mapa, distância e deslocamento']

    };

    if(map[currentScreen]){ title.textContent = map[currentScreen][0]; sub.textContent = map[currentScreen][1]; }



    fab.className = 'fab';

    fab.onclick = null;

    if(currentScreen === 'clients'){ fab.classList.add('show'); fab.onclick = () => openClientModal(); }

    else if(currentScreen === 'services'){ fab.classList.add('show'); fab.onclick = () => openServiceModal(); }

    else if(currentScreen === 'notes'){ fab.classList.add('show'); fab.onclick = () => openNoteModal(); }

    else if(currentScreen === 'agenda'){ fab.classList.add('show'); fab.onclick = () => openAgendaModal(); }

    else if(currentScreen === 'finance'){ fab.classList.add('show'); fab.onclick = () => openBudgetModal(); }

    else if(currentScreen === 'client-detail'){ fab.classList.add('show'); fab.onclick = () => openEquipmentModal(currentClientId); }

  }



  function renderScreen(name){

    switch(name){

      case 'home': renderHome(); break;

      case 'clients': renderClients(); break;

      case 'client-detail': renderClientDetail(); break;

      case 'services': renderServices(); break;

      case 'library': renderLibrary(); break;

      case 'library-detail': renderLibraryDetail(); break;

      case 'route': renderRoutePage(); setTimeout(()=>{ try{ if(typeof ensureMap==='function') ensureMap(); if(typeof map!=='undefined' && map && map.resize) map.resize(); }catch(e){} }, 120); break;

      case 'notes': renderNotes(); break;

      case 'agenda': renderAgenda(); break;

      case 'finance': renderFinance(); break;

      case 'settings': renderSettings(); checkForAppUpdate(false); break;

      case 'more': /* static */ break;

    }

  }

  function render(){ 

    try { renderScreen(currentScreen); } catch(e){ console.error('renderScreen error', e); }

    try { updateHeader(); } catch(e){ console.error('updateHeader error', e); }

    try { refreshIcons(); } catch(e){ console.error('refreshIcons error', e); }

  }



  /* ---------- Helpers ---------- */

  function getClient(id){ return db.clients.find(c => c.id === id) || null; }

  function getEquipment(clientId, equipmentId){

    const c = getClient(clientId);

    if(!c) return null;

    return (c.equipments||[]).find(e => e.id === equipmentId) || null;

  }

  function clientName(id){ const c = getClient(id); return c ? c.name : 'Cliente removido'; }

  function equipmentLabel(clientId, equipmentId){

    const e = getEquipment(clientId, equipmentId);

    if(!e) return 'Equipamento não informado';

    return `${e.brand} ${e.model} (${e.btus} BTUs)`;

  }

  function equipmentShort(e){

    if(!e) return '';

    return `${e.brand} ${e.model} • ${e.btus} BTUs`;

  }

  function statusPill(status){

    const statusMap = {

      'Concluído':'green', 'Pago':'green',

      'Pendente':'amber', 'Parcial':'amber',

      'Em andamento':'blue',

      'Cancelado':'red'

    };

    const cls = statusMap[status] || 'gray';

    return `<span class="pill ${cls}">${escapeHtml(status)}</span>`;

  }

  function serviceIcon(type){

    const t = (type||'').toLowerCase();

    if(t.includes('instala')) return 'hard-drive-download';

    if(t.includes('desinstala')) return 'hard-drive-upload';

    if(t.includes('higien')) return 'sparkles';

    if(t.includes('prevent')) return 'shield-check';

    if(t.includes('corret')) return 'wrench';

    if(t.includes('gás')||t.includes('gas')) return 'cylinder';

    if(t.includes('troca')) return 'replace';

    if(t.includes('dreno')) return 'droplets';

    return 'tool';

  }

  function agendaIcon(type){

    const t=(type||'').toLowerCase();

    if(t.includes('instala')) return 'hard-drive-download';

    if(t.includes('prevent')) return 'shield-check';

    if(t.includes('retorno')) return 'undo-2';

    if(t.includes('visita')) return 'map-pin';

    return 'calendar-clock';

  }

  function iconForCategory(cat){

    const m = {

      'Bombas de drenagem':'droplets',

      'Instalação de ar-condicionado':'air-vent',

      'Ferramentas e equipamentos':'wrench',

      'Componentes e peças':'cpu'

    };

    return m[cat] || 'book-open';

  }

  function sortByDateDesc(arr, field='date'){ return arr.slice().sort((a,b)=> String(b[field]||'').localeCompare(String(a[field]||'')) || String(b.createdAt||'').localeCompare(String(a.createdAt||''))); }

  function sortByDateAsc(arr, field='date'){ return arr.slice().sort((a,b)=> String(a[field]||'').localeCompare(String(b[field]||'')) || String(a.time||'').localeCompare(String(b.time||''))); }



  function showToast(message, type=''){

    const wrap = document.getElementById('toastWrap');

    const el = document.createElement('div');

    el.className = 'toast ' + (type||'');

    el.textContent = message;

    wrap.appendChild(el);

    setTimeout(()=>{ el.remove(); }, 3000);

  }



  const $ = (sel, root=document) => root.querySelector(sel);

  const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));



  const ICON_PATHS = {

    wind:'<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',

    search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',

    plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',

    house:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',

    users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',

    wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z"/>',

    "book-open":'<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',

    map:'<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',

    menu:'<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',

    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',

    "calendar-clock":'<path d="M16 14v2.2l1.6 1"/><path d="M16 2v4"/><path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5"/><path d="M3 10h5"/><path d="M8 2v4"/><circle cx="16" cy="16" r="6"/>',

    "circle-alert":'<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',

    "badge-check":'<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',

    database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>',

    "trending-up":'<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',

    "list-todo":'<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><rect x="3" y="4" width="6" height="6" rx="1"/>',

    route:'<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',

    "clock-3":'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16.5 12"/>',

    "calendar-check-2":'<path d="M8 2v4"/><path d="M16 2v4"/><path d="M21 14V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8"/><path d="M3 10h18"/><path d="m16 20 2 2 4-4"/>',

    "user-plus":'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/>',

    "clipboard-list":'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',

    navigation:'<polygon points="3 11 22 2 13 22 11 13 3 11"/>',

    "calendar-plus":'<path d="M16 19h6"/><path d="M16 2v4"/><path d="M19 16v6"/><path d="M21 12.598V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.5"/><path d="M3 10h18"/><path d="M8 2v4"/>',

    "chevron-right":'<path d="m9 18 6-6-6-6"/>',

    "arrow-left":'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',

    pencil:'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',

    trash:'<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',

    "trash-2":'<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',

    phone:'<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',

    mail:'<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',

    "map-pin":'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',

    "map-pinned":'<path d="M18 8c0 3.613-3.869 7.429-5.393 8.795a1 1 0 0 1-1.214 0C9.87 15.429 6 11.613 6 8a6 6 0 0 1 12 0"/><circle cx="12" cy="8" r="2"/><path d="M8.714 14h-3.71a1 1 0 0 0-.948.683l-2.004 6A1 1 0 0 0 3 22h18a1 1 0 0 0 .948-1.316l-2-6a1 1 0 0 0-.949-.684h-3.712"/>',

    clock:'<path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="10"/>',

    "check-circle-2":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',

    "calendar-days":'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',

    calendar:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',

    history:'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',

    "alert-triangle":'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',

    "triangle-alert":'<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',

    "file-text":'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',

    banknote:'<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',

    "circle-dollar-sign":'<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',

    "alert-circle":'<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',

    settings:'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',

    "settings-2":'<path d="M14 17H5"/><path d="M19 7h-9"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',

    "sticky-note":'<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',

    calculator:'<rect width="16" height="20" x="4" y="2" rx="2"/><line x1="8" x2="16" y1="6" y2="6"/><line x1="16" x2="16" y1="14" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/>',

    download:'<path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/>',

    upload:'<path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',

    "log-out":'<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',

    locate:'<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/>',

    "locate-fixed":'<line x1="2" x2="5" y1="12" y2="12"/><line x1="19" x2="22" y1="12" y2="12"/><line x1="12" x2="12" y1="2" y2="5"/><line x1="12" x2="12" y1="19" y2="22"/><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',

    crosshair:'<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',

    "refresh-cw":'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',

    "external-link":'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',

    star:'<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/>',

    "star-off":'<path d="m2 2 20 20"/><path d="M8.34 8.34 2 9.27l5 4.87L5.82 21 12 17.77 18.18 21l-.59-3.43"/><path d="M18.42 12.76 22 9.27l-6.91-1L12 2l-1.44 2.91"/>',

    image:'<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',

    camera:'<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',

    snowflake:'<path d="m10 20-1.25-2.5L6 18"/><path d="M10 4 8.75 6.5 6 6"/><path d="m14 20 1.25-2.5L18 18"/><path d="m14 4 1.25 2.5L18 6"/><path d="m17 21-3-6h-4"/><path d="m17 3-3 6 1.5 3"/><path d="M2 12h6.5L10 9"/><path d="m20 10-1.5 2 1.5 2"/><path d="M22 12h-6.5L14 15"/><path d="m4 10 1.5 2L4 14"/><path d="m7 21 3-6-1.5-3"/><path d="m7 3 3 6h4"/>',

    droplets:'<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',

    info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',

    x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',

    check:'<path d="M20 6 9 17l-5-5"/>',

    filter:'<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',

    "file-down":'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>',

    "more-vertical":'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',

    "circle-play":'<circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/>',

    "clipboard-check":'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',

    "hard-hat":'<path d="M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v2z"/><path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5"/><path d="M4 15v-3a6 6 0 0 1 6-6"/><path d="M14 6a6 6 0 0 1 6 6v3"/>',

    hash:'<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',

    "list-checks":'<path d="M13 5h8"/><path d="M13 12h8"/><path d="M13 19h8"/><path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/>',

    "message-circle":'<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',

    "notebook-pen":'<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4"/><path d="M2 10h4"/><path d="M2 14h4"/><path d="M2 18h4"/><path d="M21.378 5.626a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"/>',

    printer:'<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',

    "shield-alert":'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',

    "shield-check":'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',

    smartphone:'<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>',

    tag:'<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',

    user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',

    "user-circle":'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="10" r="3"/><path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"/>',

    wallet:'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',

    "wifi-off":'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',

    package:'<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><polyline points="3.29 7 12 12 20.71 7"/><path d="m7.5 4.27 9 5.15"/>',

    "hard-drive":'<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',

    gauge:'<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',

    "air-vent":'<path d="M18 17.5a2.5 2.5 0 1 1-4 2.03V12"/><path d="M6 12H4a2 2 0 1 1 0-4h1.5"/><path d="m9 11 .83-1A2 2 0 0 1 11.32 9H14"/><path d="M3 20h20"/><path d="M6 8a2 2 0 0 1 4 0v9"/><rect x="6" y="4" width="16" height="4" rx="1"/>',

    copy:'<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',

    save:'<path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7"/><path d="M7 3v4a1 1 0 0 0 1 1h7"/>',

    "loader-circle":'<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',

    eye:'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',

    "eye-off":'<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',

    "chevron-left":'<path d="m15 18-6-6 6-6"/>',

    "chevron-down":'<path d="m6 9 6 6 6-6"/>',

    "chevron-up":'<path d="m18 15-6-6-6 6"/>',

    "arrow-right":'<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',

    "grip-vertical":'<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>',

    "circle-plus":'<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/><path d="M12 8v8"/>',

    "circle-check":'<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',

    "circle-x":'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',

    ellipsis:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',

    "layout-dashboard":'<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',

    "receipt-text":'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M14 8H8"/><path d="M16 12H8"/><path d="M13 16H8"/>',

    building:'<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',

    "file-plus":'<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"/><path d="M14 2v5a1 1 0 0 0 1 1h5"/><path d="M9 15h6"/><path d="M12 18v-6"/>',

    "clipboard-paste":'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M9 14h6"/><path d="M12 17v-6"/>',

    "bookmark-plus":'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/><line x1="12" x2="12" y1="7" y2="13"/><line x1="15" x2="9" y1="10" y2="10"/>',

    "share-2":'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',

    "move-3d":'<path d="M5 3v16h16"/><path d="m5 19 6-6"/><path d="m2 6 3-3 3 3"/><path d="m18 16 3 3-3 3"/>',

    "rotate-ccw":'<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',

    "maximize-2":'<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',

    "minimize-2":'<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',

    "box":'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',

    "hand":'<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V5a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 9.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',

    "crosshair":'<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',

    "navigation":'<polygon points="3 11 22 2 13 22 11 13 3 11"/>'

  };

  function refreshIcons(root=document){

    try{

      (root.querySelectorAll('[data-lucide]')||[]).forEach(el => {

        const name = el.getAttribute('data-lucide');

        const inner = ICON_PATHS[name];

        if(inner){

          el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + inner + '</svg>';

          el.classList.add('lucide-icon');

        } else {

          el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20"><circle cx="12" cy="12" r="3"/></svg>';

        }

        el.removeAttribute('data-lucide');

      });

    }catch(e){ /* never block rendering */ }

  }



  function openModal({title, subtitle='', content='', footer='', wide=false}){

    document.getElementById('modalTitle').textContent = title;

    const sub = document.getElementById('modalSub');

    sub.textContent = subtitle;

    sub.style.display = subtitle ? 'block' : 'none';

    const sub2 = document.getElementById('modalSubtitle');

    if(sub2){ sub2.textContent = subtitle; sub2.style.display = subtitle ? 'block' : 'none'; }

    document.getElementById('modalBody').innerHTML = content;

    document.getElementById('modalFooter').innerHTML = footer;

    const overlay = document.getElementById('modalOverlay');

    overlay.classList.add('show');

    overlay.setAttribute('aria-hidden','false');

    const modal = overlay.querySelector('.modal');

    if(modal) modal.style.maxWidth = wide ? '980px' : '';

    document.body.style.overflow = 'hidden';

    refreshIcons();

  }

  function closeModal(){

    const overlay = document.getElementById('modalOverlay');

    overlay.classList.remove('show');

    overlay.setAttribute('aria-hidden','true');

    document.body.style.overflow = '';

  }

  function confirmDialog(arg){

    if(typeof arg === 'string'){

      return window.confirm(arg);

    }

    const {title='Confirmar', message='Deseja continuar?', confirmText='Confirmar', cancelText='Cancelar', danger=false, onConfirm} = arg || {};

    openModal({

      title,

      subtitle: '',

      content: `<p style="font-size:14px;color:#d7e3ef;line-height:1.75">${escapeHtml(message)}</p>`,

      footer: `

        <button class="btn btn-ghost" id="confirmCancel">${escapeHtml(cancelText)}</button>

        <button class="btn ${danger?'btn-danger':'btn-primary'}" id="confirmOk">${escapeHtml(confirmText)}</button>

      `

    });

    document.getElementById('confirmCancel').onclick = closeModal;

    document.getElementById('confirmOk').onclick = () => { closeModal(); onConfirm && onConfirm(); };

  }



  function emptyState(icon, title, text, actionHtml=''){

    return `

      <div class="empty">

        <div class="empty-icon"><i data-lucide="${icon}"></i></div>

        <div class="empty-title">${escapeHtml(title)}</div>

        <div class="empty-text">${escapeHtml(text)}</div>

        ${actionHtml ? `<div style="margin-top:6px">${actionHtml}</div>` : ''}

      </div>`;

  }



  /* ---------- Home ---------- */

  function renderHome(){
    const today = new Date();
    const dateStr = today.toLocaleDateString('pt-BR', {weekday:'long', day:'2-digit', month:'long', year:'numeric'});
    document.getElementById('homeDate').textContent = dateStr.charAt(0).toUpperCase() + dateStr.slice(1);
    const prof = (typeof getProfile === 'function') ? getProfile() : {name:(db.settings?.userName||''), color:'#39b8ff', photo:'', company:db.settings?.companyName||''};
    const name = (prof.name || '').trim();
    const first = (name.split(/\s+/)[0] || 'técnico');
    const hour = today.getHours();
    const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    document.getElementById('greetingText').textContent = `${greet}, ${name ? first : 'bem-vindo'}`;
    const company = prof.company ? ` ? ${prof.company}` : '';
    document.getElementById('heroSubtitle').textContent = name
      ? `Seu painel de gestão de instalações, manutenções e clientes de ar-condicionado${company}.`
      : `Toque em Configurações para colocar seu nome e foto. O app organiza clientes, serviços, rotas e orçamentos.`;



    const totalClients = db.clients.length;

    const done = db.services.filter(s => s.status === 'Concluído').length;

    const pending = db.services.filter(s => s.status !== 'Concluído').length;

    const upcoming = db.agenda.filter(a => a.status !== 'Concluído' && a.status !== 'Cancelado' && String(a.date||'') >= todayISO()).length;

    const todayCount = db.agenda.filter(a => a.status !== 'Concluído' && a.status !== 'Cancelado' && String(a.date||'') === todayISO()).length;



    document.getElementById('statClients').textContent = totalClients;

    document.getElementById('statDone').textContent = done;

    document.getElementById('statPending').textContent = pending;

    document.getElementById('statUpcoming').textContent = upcoming;

    document.getElementById('statClientsMeta').innerHTML = `<i data-lucide="database"></i><span>${totalClients === 1 ? 'cliente na base' : 'clientes na base'}</span>`;

    document.getElementById('statDoneMeta').innerHTML = `<i data-lucide="trending-up"></i><span>${done === 1 ? 'serviço concluído' : 'serviços concluídos'}</span>`;

    document.getElementById('statPendingMeta').innerHTML = `<i data-lucide="list-todo"></i><span>${pending === 1 ? 'aguardando execução' : 'aguardando execução'}</span>`;

    document.getElementById('statUpcomingMeta').innerHTML = `<i data-lucide="route"></i><span>${upcoming === 1 ? 'compromisso futuro' : 'compromissos futuros'}</span>`;



    document.getElementById('heroDayCount').textContent = todayCount;

    document.getElementById('heroDayLabel').textContent = todayCount === 1 ? 'agendamento para hoje' : 'agendamentos para hoje';



    const next = sortByDateAsc(db.agenda.filter(a => a.status !== 'Concluído' && a.status !== 'Cancelado' && String(a.date||'') >= todayISO()), 'date')[0];

    const pill = document.getElementById('heroPillNext');

    if(next){

      pill.innerHTML = `<i data-lucide="clock-3"></i><span>Próximo: ${escapeHtml(relativeDayLabel(next.date))}${next.time ? ' ' + escapeHtml(next.time) : ''}</span>`;

    } else {

      pill.innerHTML = `<i data-lucide="calendar-check-2"></i><span>Nenhum compromisso próximo</span>`;

    }

    document.getElementById('heroPillPending').innerHTML = `<i data-lucide="circle-alert"></i><span>${pending} ${pending===1?'pendência':'pendências'}</span>`;

    document.getElementById('heroPillPending').className = 'hero-pill ' + (pending ? 'warn' : 'good');

    document.getElementById('heroPillDone').innerHTML = `<i data-lucide="badge-check"></i><span>${done} ${done===1?'concluído':'concluídos'}</span>`;



    // Agenda list

    const agendaItems = sortByDateAsc(db.agenda.filter(a => a.status !== 'Concluído' && a.status !== 'Cancelado' && String(a.date||'') >= todayISO()), 'date').slice(0,4);

    const agendaEl = document.getElementById('homeAgendaList');

    if(!agendaItems.length){

      agendaEl.innerHTML = emptyState('calendar-days','Sem compromissos próximos','Agende uma instalação, visita técnica ou manutenção preventiva.', `<button class="btn btn-primary btn-sm" id="homeEmptyAgendaBtn"><i data-lucide="plus"></i>Agendar</button>`);

      setTimeout(()=>{ const b=document.getElementById('homeEmptyAgendaBtn'); if(b) b.onclick=()=>openAgendaModal(); },0);

    } else {

      agendaEl.innerHTML = agendaItems.map(a => {

        const c = getClient(a.clientId);

        const when = `${relativeDayLabel(a.date)}${a.time ? ' • ' + escapeHtml(a.time) : ''}`;

        return `

          <div class="list-item clickable" onclick="openAgendaFromHome('${a.id}')">

            <div class="li-icon purple"><i data-lucide="${agendaIcon(a.type)}"></i></div>

            <div class="li-body">

              <div class="li-title">${escapeHtml(a.title || a.type || 'Compromisso')}</div>

              <div class="li-sub">${escapeHtml(when)}${c ? ' • ' + escapeHtml(c.name) : ''}</div>

            </div>

            <div class="li-meta">${statusPill(a.status || 'Pendente')}</div>

          </div>`;

      }).join('');

    }



    // Recent services

    const recent = sortByDateDesc(db.services).slice(0,5);

    const recentEl = document.getElementById('homeRecentList');

    if(!recent.length){

      recentEl.innerHTML = emptyState('wrench','Nenhum serviço registrado','Registre seu primeiro atendimento para acompanhar o histórico.', `<button class="btn btn-primary btn-sm" id="homeEmptyServiceBtn"><i data-lucide="plus"></i>Registrar serviço</button>`);

      setTimeout(()=>{ const b=document.getElementById('homeEmptyServiceBtn'); if(b) b.onclick=()=>openServiceModal(); },0);

    } else {

      recentEl.innerHTML = recent.map(s => {

        const c = getClient(s.clientId);

        return `

          <div class="list-item clickable" onclick="openServiceModal('${s.id}')">

            <div class="li-icon ${s.status==='Concluído'?'green':s.status==='Em andamento'?'blue':'amber'}"><i data-lucide="${serviceIcon(s.type)}"></i></div>

            <div class="li-body">

              <div class="li-title">${escapeHtml(s.type)}</div>

              <div class="li-sub">${escapeHtml(c ? c.name : 'Cliente removido')} • ${escapeHtml(fmtDate(s.date))}${s.code ? ' • ' + escapeHtml(s.code) : ''}</div>

            </div>

            <div class="li-meta">${statusPill(s.status)}</div>

          </div>`;

      }).join('');

    }

  }

  function openAgendaFromHome(id){ openAgendaModal(id); }



  /* ---------- SVG Illustrations (manual images/diagrams) ---------- */

  function manualSVG(kind){

    const k = (kind||'generic').toLowerCase();

    const common = (inner) => `

      <svg class="manual-svg" viewBox="0 0 240 180" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ilustração técnica">

        <defs>

          <linearGradient id="gBlue" x1="0" x2="1"><stop offset="0%" stop-color="#43c1ff"/><stop offset="100%" stop-color="#1a8ad3"/></linearGradient>

          <linearGradient id="gPanel" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="#24384d"/><stop offset="100%" stop-color="#162232"/></linearGradient>

          <linearGradient id="gGreen" x1="0" x2="1"><stop offset="0%" stop-color="#57e2ad"/><stop offset="100%" stop-color="#20b67f"/></linearGradient>

          <filter id="softGlow"><feGaussianBlur stdDeviation="2" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>

        </defs>

        <rect x="0" y="0" width="240" height="180" rx="18" fill="#101923"/>

        <g opacity=".25" stroke="#2a3f56">

          <path d="M0 150h240M0 120h240M0 90h240M0 60h240M0 30h240M30 0v180M60 0v180M90 0v180M120 0v180M150 0v180M180 0v180M210 0v180"/>

        </g>

        ${inner}

      </svg>`;



    if(k.includes('pump') || k.includes('dreno') || k.includes('mini-orange') || k.includes('mini-aqua') || k.includes('maxi-orange')){

      return common(`

        <rect x="28" y="38" width="120" height="34" rx="8" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <rect x="36" y="44" width="58" height="22" rx="4" fill="#0f1822" stroke="#35506a"/>

        <path d="M44 55h42" stroke="#43c1ff" stroke-width="2" stroke-linecap="round"/>

        <path d="M44 60h28" stroke="#43c1ff" stroke-width="2" stroke-linecap="round" opacity=".6"/>

        <rect x="112" y="45" width="28" height="20" rx="4" fill="#132030" stroke="#4b6a85"/>

        <circle cx="126" cy="55" r="5" fill="none" stroke="#7fd2ff"/>

        <path d="M160 60h32c8 0 12-6 12-12V34" fill="none" stroke="#57e2ad" stroke-width="3" stroke-linecap="round"/>

        <path d="M204 34v-6" stroke="#57e2ad" stroke-width="3" stroke-linecap="round"/>

        <path d="M28 76h120" stroke="#7fd2ff" stroke-width="2"/>

        <rect x="58" y="86" width="64" height="44" rx="10" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <rect x="66" y="94" width="48" height="10" rx="3" fill="#0f1822" stroke="#35506a"/>

        <circle cx="90" cy="116" r="8" fill="#132030" stroke="#43c1ff" stroke-width="1.5"/>

        <path d="M90 111v10M85 116h10" stroke="#43c1ff" stroke-width="1.5" stroke-linecap="round"/>

        <path d="M90 130v20" stroke="#8ad8ff" stroke-width="4" stroke-linecap="round"/>

        <path d="M84 146l6 8 6-8" fill="none" stroke="#8ad8ff" stroke-width="2"/>

        <text x="152" y="108" fill="#9cc9e8" font-size="8" font-family="Inter, sans-serif">Evaporadora</text>

        <text x="132" y="134" fill="#7ee2b8" font-size="8" font-family="Inter, sans-serif">Saída dreno</text>

        <text x="44" y="168" fill="#9fb3c8" font-size="8" font-family="Inter, sans-serif">Reservatório / bomba</text>

      `);

    }



    if(k.includes('split') || k.includes('evaporadora') || k.includes('condensadora') || k.includes('instala')){

      return common(`

        <rect x="24" y="34" width="110" height="40" rx="8" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <rect x="32" y="42" width="72" height="24" rx="4" fill="#0f1822" stroke="#35506a"/>

        <path d="M40 54h56" stroke="#43c1ff" stroke-width="2" opacity=".7"/>

        <path d="M110 48h16M110 58h16" stroke="#6fa6c8" stroke-width="2"/>

        <text x="43" y="29" fill="#9cc9e8" font-size="8" font-family="Inter, sans-serif">Evaporadora</text>



        <rect x="154" y="78" width="58" height="58" rx="10" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <circle cx="183" cy="107" r="18" fill="#101a24" stroke="#67b7e6" stroke-width="1.5"/>

        <circle cx="183" cy="107" r="4" fill="#67b7e6"/>

        <path d="M183 89v6M183 119v6M165 107h6M195 107h6M170 94l4 4M192 116l4 4M196 94l-4 4M174 116l-4 4" stroke="#67b7e6" stroke-width="1.5" stroke-linecap="round"/>

        <text x="155" y="72" fill="#9cc9e8" font-size="8" font-family="Inter, sans-serif">Condensadora</text>



        <path d="M134 60c20 0 20 30 30 40" fill="none" stroke="#43c1ff" stroke-width="3" stroke-linecap="round"/>

        <path d="M134 66c16 0 16 28 26 38" fill="none" stroke="#57e2ad" stroke-width="3" stroke-linecap="round"/>

        <path d="M86 74v48" fill="none" stroke="#8ad8ff" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 3"/>

        <text x="150" y="52" fill="#9fb3c8" font-size="7" font-family="Inter, sans-serif">Tubulação</text>

        <text x="58" y="132" fill="#8ad8ff" font-size="7" font-family="Inter, sans-serif">Dreno</text>

        <rect x="150" y="146" width="70" height="10" rx="3" fill="#1b2a3a" stroke="#35506a"/>

        <text x="156" y="169" fill="#9fb3c8" font-size="7" font-family="Inter, sans-serif">Fixação / base</text>

      `);

    }



    if(k.includes('vacuo') || k.includes('manifold') || k.includes('gauge')){

      return common(`

        <circle cx="78" cy="72" r="28" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <circle cx="78" cy="72" r="22" fill="#101a24" stroke="#35506a"/>

        <path d="M78 72l14-10" stroke="#57e2ad" stroke-width="2.5" stroke-linecap="round"/>

        <path d="M60 86a24 24 0 0 1 36 0" fill="none" stroke="#43c1ff" stroke-width="2"/>

        <text x="68" y="82" fill="#9cc9e8" font-size="7" font-family="Inter">LOW</text>



        <circle cx="148" cy="72" r="28" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <circle cx="148" cy="72" r="22" fill="#101a24" stroke="#35506a"/>

        <path d="M148 72l10 14" stroke="#ffbf47" stroke-width="2.5" stroke-linecap="round"/>

        <path d="M130 86a24 24 0 0 1 36 0" fill="none" stroke="#ffbf47" stroke-width="2"/>

        <text x="136" y="82" fill="#ffd57d" font-size="7" font-family="Inter">HIGH</text>



        <rect x="98" y="98" width="30" height="34" rx="6" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <path d="M106 106h14M106 114h14M106 122h14" stroke="#6fa6c8" stroke-width="1.5"/>

        <path d="M78 100v10l20 10M148 100v10l-20 10" stroke="#8ad8ff" stroke-width="3" fill="none"/>

        <path d="M113 132v18" stroke="#57e2ad" stroke-width="3"/>

        <rect x="58" y="150" width="110" height="14" rx="5" fill="#182536" stroke="#35506a"/>

        <text x="74" y="160" fill="#9cc9e8" font-size="7" font-family="Inter, sans-serif">Manifold / bomba de vácuo</text>

      `);

    }



    if(k.includes('eletric') || k.includes('placa') || k.includes('capacitor') || k.includes('sensor') || k.includes('ferramenta')){

      return common(`

        <rect x="52" y="36" width="136" height="92" rx="10" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

        <rect x="62" y="46" width="34" height="24" rx="4" fill="#101a24" stroke="#43c1ff"/>

        <rect x="104" y="46" width="24" height="24" rx="4" fill="#101a24" stroke="#57e2ad"/>

        <rect x="136" y="46" width="42" height="24" rx="4" fill="#101a24" stroke="#ffbf47"/>

        <circle cx="76" cy="96" r="10" fill="#101a24" stroke="#7fd2ff"/>

        <circle cx="76" cy="96" r="3" fill="#7fd2ff"/>

        <path d="M96 88h28M96 96h40M96 104h22" stroke="#6fa6c8" stroke-width="2" stroke-linecap="round"/>

        <path d="M150 90l12 12M162 90l-12 12" stroke="#ffbf47" stroke-width="1.8" stroke-linecap="round"/>

        <path d="M30 144h180" stroke="#35506a" stroke-width="2"/>

        <rect x="84" y="136" width="72" height="20" rx="6" fill="#182536" stroke="#4b6a85"/>

        <text x="95" y="149" fill="#9cc9e8" font-size="7" font-family="Inter, sans-serif">Componente / teste</text>

      `);

    }



    // generic

    return common(`

      <rect x="44" y="34" width="152" height="92" rx="12" fill="url(#gPanel)" stroke="#7fd2ff" stroke-width="1.5"/>

      <path d="M64 58h70M64 74h52M64 90h84M64 106h40" stroke="#7fb6da" stroke-width="2.2" stroke-linecap="round"/>

      <circle cx="160" cy="84" r="20" fill="#101a24" stroke="#43c1ff" stroke-width="1.5"/>

      <path d="M160 74v12l8 6" stroke="#57e2ad" stroke-width="2" stroke-linecap="round"/>

      <rect x="78" y="140" width="84" height="16" rx="6" fill="#182536" stroke="#35506a"/>

      <text x="93" y="151" fill="#9cc9e8" font-size="7" font-family="Inter, sans-serif">Guia técnico visual</text>

    `);

  }





  /* ---------- Library Data (visual manuals) ---------- */

  const LIBRARY = [

    { id:'bomba-aspen', category:'Bombas de drenagem', name:'Bombas Aspen (visão geral)', icon:'droplets', imageKind:'pump', diagramKind:'pump',

      description:'Bombas de drenagem removem a água de condensado quando o dreno por gravidade não é possível. A Aspen possui linhas compactas e de maior capacidade; a escolha depende da vazão e da altura manométrica exigidas pela instalação.',

      specs:[['Aplicação','Remoção de condensado de evaporadoras'],['Tipo','Mini e maxi (varia por modelo)'],['Acionamento','Boia/sensor de nível (conforme modelo)'],['Alimentação','Conforme etiqueta/manual do modelo'],['Vazão / recalque','Pendente de documentação (varia por modelo)']],

      install:['Desligue a alimentação elétrica antes de qualquer intervenção.','Posicione o reservatório nivelado e acessível para manutenção.','Conecte a entrada do dreno da evaporadora ao reservatório.','Conecte a descarga no trajeto recomendado, evitando sifões e dobras.','Faça a ligação elétrica conforme o esquema do modelo (alimentação e alarme, se houver).','Teste com água limpa para confirmar acionamento, vazão e estanqueidade.'],

      use:['Use apenas para condensado de água limpa.','Mantenha a mangueira de descarga livre e bem fixada.','Verifique periodicamente o acionamento da boia/sensor.'],

      care:['Limpe reservatório, boia e entradas conforme o ambiente.','Não opere a bomba a seco.','Mantenha acesso para inspeção.'],

      problems:[['Bomba não liga','Sem alimentação, boia travada ou sensor sujo.'],['Vazamento','Mangueira solta/rachada ou reservatório desnivelado.'],['Ruído excessivo','Vibração, fixação ruim ou sujeira no mecanismo.'],['Não bombeia','Obstrução, ar na linha ou altura acima da capacidade.']],

      solutions:['Conferir tensão e conexões pelo manual do modelo.','Limpar reservatório, boia e filtros.','Desobstruir e reorganizar a descarga.','Confirmar se o modelo atende a vazão/altura da instalação.'],

      manualNote:'Especificações de vazão, altura manométrica, nível de ruído e esquema elétrico variam por modelo. Consulte o manual oficial da Aspen para o modelo exato.' },

    { id:'mini-orange', category:'Bombas de drenagem', name:'Aspen Mini Orange', icon:'droplets', imageKind:'pump', diagramKind:'pump',

      description:'Minibomba Aspen compacta, muito aplicada em splits e fan coils de pequeno porte. O desempenho e as conexões variam conforme a versão (ex.: Silence/Elite).',

      specs:[['Fabricante','Aspen Pumps'],['Linha','Mini Orange'],['Aplicação típica','Splits / unidades compactas (conforme modelo)'],['Alimentação','Pendente de documentação (varia por versão)'],['Vazão máxima','Pendente de documentação (varia por versão)'],['Recalque máximo','Pendente de documentação (varia por versão)']],

      install:['Instale o corpo da bomba protegido e o reservatório nivelado.','Conecte entrada de condensado e descarga com mangueiras bem fixadas.','Faça a ligação elétrica seguindo o diagrama da versão instalada.','Execute teste com água para validar acionamento e estanqueidade.'],

      use:['Mantenha a descarga sem dobras.','Evite esmagamento ou aquecimento da mangueira.'],

      care:['Higienize reservatório e sensor periodicamente.','Inspecione mangueiras quanto a ressecamento.'],

      problems:[['Desarme por alarme','Descarga obstruída ou falha de bombeamento.'],['Gotejamento na evaporadora','Bomba não acionou ou entrada mal conectada.']],

      solutions:['Desobstruir descarga e limpar sensor/boia.','Rever ligações elétricas e nivelamento.','Confirmar capacidade do modelo para a aplicação.'],

      manualNote:'Não inventar especificações: consulte a ficha técnica/manual da versão Mini Orange instalada.' },

    { id:'mini-aqua', category:'Bombas de drenagem', name:'Aspen Mini Aqua', icon:'droplets', imageKind:'pump', diagramKind:'pump',

      description:'Minibomba de perfil compacto para locais com espaço limitado. A posição de montagem e os limites de desempenho dependem da versão.',

      specs:[['Fabricante','Aspen Pumps'],['Linha','Mini Aqua'],['Aplicação típica','Evaporadoras com espaço reduzido'],['Alimentação','Pendente de documentação (varia por versão)'],['Vazão máxima','Pendente de documentação (varia por versão)'],['Ruído','Pendente de documentação (varia por versão)']],

      install:['Posicione conforme orientação do fabricante (respeitar posição de montagem).','Conecte dreno de entrada e linha de descarga com fixação segura.','Ligue alimentação e alarme conforme o esquema do modelo.','Teste com água e verifique ausência de vazamentos.'],

      use:['Usar quando o dreno por gravidade não for viável.','Garantir acesso para limpeza.'],

      care:['Higienizar reservatório e checar boia/sensor.','Verificar lodo/alga na linha.'],

      problems:[['Água retornando','Sifão/obstrução na descarga.'],['Intermitência','Sensor sujo ou conexão frouxa.']],

      solutions:['Refazer rota da descarga evitando retenções.','Limpar sensor e reapertar conexões.','Validar especificações no manual da versão instalada.'],

      manualNote:'Pendente de documentação do modelo específico. Use o manual oficial da Aspen correspondente.' },

    { id:'maxi-orange', category:'Bombas de drenagem', name:'Aspen Maxi Orange', icon:'droplets', imageKind:'pump', diagramKind:'pump',

      description:'Bomba para aplicações com maior demanda de vazão ou altura manométrica, como cassetes, dutados ou linhas longas.',

      specs:[['Fabricante','Aspen Pumps'],['Linha','Maxi Orange'],['Aplicação típica','Cassetes, dutados e maior recalque'],['Alimentação','Pendente de documentação (varia por versão)'],['Vazão máxima','Pendente de documentação (varia por versão)'],['Recalque máximo','Pendente de documentação (varia por versão)']],

      install:['Instale em base firme e nivelada, próxima ao ponto de coleta.','Dimensione a descarga conforme distância e altura de recalque.','Execute ligação elétrica e intertravamento de alarme quando previsto.','Teste com volume de água suficiente para acionar a boia.'],

      use:['Ideal quando minibombas não atendem a altura/vazão.','Respeitar o limite de recalque do modelo.'],

      care:['Fazer manutenção preventiva periódica.','Inspecionar válvula de retenção (se houver).'],

      problems:[['Não alcança o ponto de descarte','Altura acima da capacidade do modelo.'],['Aciona alarme da evaporadora','Nível alto por obstrução ou falha de fiação.']],

      solutions:['Confirmar recalque real e selecionar modelo compatível.','Revisar alarme e desobstruir descarga.','Consultar diagrama elétrico do manual.'],

      manualNote:'Consulte o datasheet/manual oficial do modelo Maxi Orange para obter vazão, recalque e esquema elétrico corretos.' },

    { id:'drenagem-sistemas', category:'Bombas de drenagem', name:'Sistemas de drenagem e boas práticas', icon:'pipe', imageKind:'pump', diagramKind:'split',

      description:'A drenagem correta evita gotejamento, mau cheiro e danos. Priorize gravidade; quando não for possível, use bomba dimensionada corretamente.',

      specs:[['Tipo','Gravidade ou bomba'],['Materiais comuns','Mangueira/PVC/isolamento (conforme projeto)'],['Caimento','Contínuo, sem contraqueda (seguir manual/projeto)'],['Pontos críticos','Sifões, barrigas, falta de acesso para limpeza']],

      install:['Prefira dreno por gravidade sempre que houver desnível suficiente.','Garanta caimento contínuo até o descarte, sem "barrigas".','Evite emendas desnecessárias e fixe as conexões.','Isole o dreno quando houver risco de condensação externa.','Quando usar bomba, preveja acesso para limpeza e teste.'],

      use:['Teste o dreno com água após instalação/manutenção.','Oriente o cliente sobre sinais de entupimento.'],

      care:['Higienize bandeja e linha periodicamente.','Use produtos compatíveis.'],

      problems:[['Gotejamento','Dreno entupido, sem caimento ou desconectado.'],['Retorno de água','Ponto baixo formando sifão.'],['Mau cheiro','Biofilme/sujeira na bandeja ou linha.']],

      solutions:['Desobstruir e limpar bandeja.','Refazer traçado com caimento contínuo.','Aplicar higienização e definir preventiva.'],

      manualNote:'Parâmetros de diâmetro e caimento devem seguir o manual do fabricante do equipamento e boas práticas de instalação.' },

    { id:'drenagem-ligacao', category:'Bombas de drenagem', name:'Instalação e ligação elétrica de bomba de dreno', icon:'plug-zap', imageKind:'eletric', diagramKind:'eletric',

      description:'A ligação elétrica deve seguir o diagrama do modelo da bomba e do equipamento. Muitas bombas possuem contato de alarme para segurança.',

      specs:[['Alimentação','Conforme modelo (confirmar etiqueta/manual)'],['Contatos','Alimentação e alarme/segurança (quando houver)'],['Proteção','Desligar disjuntor antes de intervir'],['Ferramentas','Multímetro/alicate, ferramentas isoladas']],

      install:['Desenergize o circuito e confirme ausência de tensão.','Identifique terminais de alimentação e alarme no manual.','Conecte a alimentação na tensão correta.','Interligue o contato de alarme ao circuito indicado pelo fabricante do A/C (se aplicável).','Organize cabos com proteção mecânica.','Teste enchendo o reservatório até acionar bomba e alarme.'],

      use:['Nunca ligar em tensão diferente da especificada.','Manter conexões firmes e isoladas.'],

      care:['Revisar conexões em preventivas.','Verificar aquecimento/carbonização.'],

      problems:[['Não energiza','Fusível/disjuntor, ligação incorreta, cabo rompido.'],['Desarme indevido','Contato de alarme invertido ou mal configurado.']],

      solutions:['Medir tensão/continuidade com instrumento adequado.','Corrigir bornes conforme diagrama.','Refazer emendas defeituosas.'],

      manualNote:'Sempre seguir o esquema elétrico oficial do modelo da bomba e do fabricante do ar-condicionado.' },

    { id:'drenagem-manutencao', category:'Bombas de drenagem', name:'Limpeza e manutenção de sistemas de drenagem', icon:'brush-cleaning', imageKind:'pump', diagramKind:'pump',

      description:'Rotina de limpeza previne entupimentos e transbordamentos. A frequência depende do uso e do ambiente.',

      specs:[['Periodicidade','Definir conforme uso/ambiente'],['Itens a limpar','Filtro, bandeja, mangueira, reservatório, boia'],['Produtos','Compatíveis com plásticos e serpentina'],['EPI','Luvas/óculos conforme produto e ambiente']],

      install:['Desligue o equipamento e proteja a área.','Remova sujeira solta da bandeja/reservatório.','Lave com produto adequado e enxágue.','Desobstrua mangueiras (sopro/aspiração/fluxo de água).','Remonte e teste o escoamento com água.'],

      use:['Registre a data da limpeza no histórico.','Recomende intervalo de preventiva.'],

      care:['Não perfure bandeja/mangueiras.','Evitar produtos agressivos não recomendados.'],

      problems:[['Entupimento recorrente','Biofilme, falta de caimento, falta de preventiva.'],['Boia travando','Resíduos no reservatório.']],

      solutions:['Aumentar frequência de limpeza e revisar traçado.','Instalar/limpar acessórios conforme necessidade.'],

      manualNote:'Siga as orientações do fabricante do equipamento e dos produtos de limpeza utilizados.' },

    { id:'drenagem-problemas', category:'Bombas de drenagem', name:'Solução de problemas em drenagem', icon:'circle-alert', imageKind:'pump', diagramKind:'pump',

      description:'Guia visual para diagnóstico rápido de falhas comuns em drenagem por gravidade ou com bomba.',

      specs:[['Sintomas','Gotejamento, alarme, transbordo, ruído, mau cheiro'],['Ferramentas','Lanterna, soprador/aspirador, multímetro, recipiente'],['Teste básico','Verter água e observar fluxo completo'],['Registro','Documentar causa raiz na OS']],

      install:['Identifique se o sistema é por gravidade ou com bomba.','Verifique caimento, obstruções e conexões.','Teste com água limpa e observe o fluxo completo.'],

      use:['Sempre testar após a correção.'],

      care:['Registrar a causa raiz no histórico do cliente.'],

      problems:[['Goteja na evaporadora','Bandeja trincada, dreno entupido, unidade desnivelada.'],['Bomba cicla sem parar','Entrada constante de água, boia com defeito, retorno na descarga.'],['Desliga por segurança','Alarme atuando por nível alto.']],

      solutions:['Nivelar evaporadora, limpar bandeja/dreno e testar.','Checar retenção/rota da descarga e estado da boia.','Corrigir causa do nível alto antes de religar.'],

      manualNote:'Em caso de dúvida sobre o diagrama de alarme, consultar manual do modelo específico.' },



    { id:'inst-split', category:'Instalação de ar-condicionado', name:'Instalação de Split Hi-Wall', icon:'air-vent', imageKind:'split', diagramKind:'split',

      description:'Procedimento visual de referência para instalação de ar-condicionado split. Sempre prevalecem as instruções do fabricante e normas técnicas aplicáveis.',

      specs:[['Tipo','Split Hi-Wall'],['Ferramentas','Furadeira, flangeador, torquímetro, bomba de vácuo, manifold, nível'],['Vácuo','Realizar conforme manual/ferramenta (vacuômetro)'],['Alimentação','Conforme etiqueta do equipamento'],['Dreno','Com caimento contínuo e teste com água']],

      install:['Avaliar local: estrutura, distância, alimentação elétrica e ponto de dreno.','Fixar placa da evaporadora nivelada e fazer furo com caimento.','Instalar suporte da condensadora em local ventilado e firme.','Passar tubulação, dreno e interligação elétrica com proteção.','Flangear conexões com qualidade e aplicar torque adequado.','Realizar teste de estanqueidade conforme procedimento técnico.','Fazer vácuo com vacuômetro e teste de subida (holding).','Abrir válvulas/liberar fluido conforme manual e testar funcionamento.','Verificar corrente, temperaturas, dreno e acabamento final.'],

      use:['Orientar cliente sobre limpeza de filtros e uso do controle.','Registrar modelo, série, metragem e vácuo na OS.'],

      care:['Evitar curvas acentuadas e amassamentos na tubulação.','Garantir isolamento térmico contínuo.','Proteger conexões expostas quando necessário.'],

      problems:[['Vazamento de água','Dreno sem caimento, unidade desnivelada ou obstrução.'],['Baixo rendimento','Vazamento, vácuo insuficiente, obstrução de ar.'],['Vibração/ruído','Suporte frouxo, tubulação encostando, desalinhamento.']],

      solutions:['Rever nível, caimento e teste de dreno.','Conferir estanqueidade, vácuo e parâmetros elétricos/térmicos.','Reapertar fixações e corrigir pontos de contato.'],

      manualNote:'Torques, bitolas, limite de distância/altura e carga adicional variam por fabricante/modelo. Consulte o manual do equipamento.' },

    { id:'inst-inverter', category:'Instalação de ar-condicionado', name:'Instalação de Split Inverter', icon:'cpu', imageKind:'split', diagramKind:'split',

      description:'A instalação inverter segue os princípios do split convencional, com atenção extra à qualidade elétrica, aterramento, comunicação e vácuo.',

      specs:[['Tipo','Split Inverter'],['Atenção elétrica','Alimentação estável, disjuntor/cabo conforme manual'],['Aterramento','Recomendado/obrigatório conforme fabricante'],['Vácuo','Etapa crítica (sensível à umidade/contaminação)'],['Comunicação','Interligação conforme diagrama do modelo']],

      install:['Seguir os passos da instalação de split convencional.','Confirmar seção de cabos e proteção conforme manual.','Garantir aterramento adequado e bornes firmes.','Evitar emendas indevidas na interligação.','Realizar vácuo rigoroso e teste de estanqueidade.','Testar operação e verificar parâmetros elétricos/térmicos.'],

      use:['Orientar cliente que variação de rotação é normal.','Recomendar rede elétrica adequada/proteção contra surtos quando pertinente.'],

      care:['Não pular etapa de vácuo.','Não usar cabos subdimensionados.','Evitar conexões frouxas.'],

      problems:[['Erro elétrico/comunicação','Ligação incorreta, falta de aterramento, queda de tensão.'],['Baixo desempenho','Vazamento, vácuo insuficiente, dimensionamento incorreto.']],

      solutions:['Revisar diagrama elétrico e aterramento.','Refazer estanqueidade/vácuo se necessário.','Consultar código de erro no manual do fabricante.'],

      manualNote:'Parâmetros elétricos e limites de instalação são específicos por modelo. Consulte o manual oficial.' },

    { id:'inst-condensadora', category:'Instalação de ar-condicionado', name:'Instalação da condensadora', icon:'fan', imageKind:'split', diagramKind:'split',

      description:'A condensadora deve ficar em local ventilado, com fixação segura e espaço para manutenção, respeitando distâncias mínimas do fabricante.',

      specs:[['Local','Ventilado, firme, com acesso de manutenção'],['Fixação','Suporte/estrutura compatível com o peso'],['Vibração','Coxins/isoladores quando recomendado'],['Distâncias mínimas','Pendente de documentação (manual do modelo)']],

      install:['Verificar capacidade da estrutura e usar suporte compatível.','Garantir espaço para entrada/saída de ar conforme manual.','Nivelar e fixar com buchas/parafusos adequados.','Conectar tubulação e interligação elétrica com folga de serviço.','Evitar recirculação de ar quente e obstruções.'],

      use:['Manter área externa livre de objetos.','Evitar locais com corrosão severa quando possível.'],

      care:['Reapertar fixações periodicamente.','Limpar serpentina conforme necessidade.'],

      problems:[['Superaquecimento','Recirculação de ar, sujeira, falta de ventilação.'],['Vibração excessiva','Suporte frouxo, falta de coxim, tubulação tensionada.']],

      solutions:['Melhorar ventilação e limpar serpentina.','Revisar fixação e desacoplar vibrações.'],

      manualNote:'As distâncias mínimas de instalação variam por fabricante. Não adotar medida fixa sem consultar o manual.' },

    { id:'inst-evaporadora', category:'Instalação de ar-condicionado', name:'Instalação da evaporadora', icon:'air-vent', imageKind:'split', diagramKind:'split',

      description:'A evaporadora deve ser instalada nivelada, com bom fluxo de ar e dreno com caimento adequado.',

      specs:[['Nivelamento','Essencial para evitar gotejamento'],['Fluxo de ar','Sem obstruções na entrada/saída'],['Dreno','Caimento contínuo e teste com água'],['Afastamentos','Conforme manual do modelo']],

      install:['Fixar placa de montagem nivelada e firme.','Fazer furação com caimento para o lado do dreno.','Conectar dreno antes de fixar totalmente (quando aplicável).','Evitar esmagar tubulação/dreno na curva.','Fixar evaporadora e testar dreno com água.','Vedar passagem para evitar infiltração de ar/água.'],

      use:['Manter filtros limpos.','Orientar cliente sobre sinais de entupimento.'],

      care:['Higienizar filtros e bandeja periodicamente.','Checar nivelamento se houver gotejamento.'],

      problems:[['Gotejamento','Desnível, dreno obstruído ou desconectado.'],['Ruído','Peças mal encaixadas, turbina suja, fixação frouxa.']],

      solutions:['Renivelar, desobstruir e testar dreno.','Revisar encaixes e limpeza interna.'],

      manualNote:'Consulte o manual para distâncias mínimas e procedimento específico do modelo.' },

    { id:'inst-tubulacao', category:'Instalação de ar-condicionado', name:'Dimensionamento de tubulação frigorígena', icon:'ruler', imageKind:'split', diagramKind:'split',

      description:'Diâmetros, comprimento máximo, desnível e carga adicional são definidos pelo fabricante. Tubulação fora de especificação compromete desempenho e vida útil.',

      specs:[['Diâmetros (líq/sucção)','Pendente de documentação (depende do modelo)'],['Comprimento máximo','Pendente de documentação (manual)'],['Desnível máximo','Pendente de documentação (manual)'],['Carga adicional','Pendente de documentação (manual)']],

      install:['Consultar etiqueta/manual para diâmetros e limites.','Usar cobre para refrigeração, limpo e desidratado.','Cortar com cortador e remover rebarbas corretamente.','Proteger contra umidade/sujeira durante passagem.','Isolar linhas conforme recomendação.','Minimizar curvas e comprimento sem forçar o tubo.'],

      use:['Registrar metragem real instalada na OS.'],

      care:['Evitar amassamentos e atrito com estrutura.','Fixar para reduzir vibração.'],

      problems:[['Rendimento ruim','Tubulação fora de especificação ou excesso de curvas.'],['Retorno de óleo comprometido','Traçado inadequado em desníveis.']],

      solutions:['Adequar projeto aos limites do fabricante.','Corrigir traçado e dimensionamento conforme manual.'],

      manualNote:'Não usar tabela genérica sem validar o manual do modelo. Este item exige consulta ao fabricante.' },

    { id:'inst-isolamento', category:'Instalação de ar-condicionado', name:'Isolamento térmico', icon:'layers', imageKind:'split', diagramKind:'split',

      description:'O isolamento evita condensação, perda de capacidade e gotejamentos. Deve ser contínuo, bem vedado e com espessura adequada.',

      specs:[['Material comum','Espuma elastomérica (elastômero)'],['Aplicação','Linha de sucção e pontos críticos de condensação'],['Espessura','Pendente de documentação (depende do ambiente)'],['Acabamento','Fita/proteção UV quando exposto']],

      install:['Aplicar sobre tubos limpos e secos.','Garantir continuidade em curvas e emendas.','Vedar juntas para evitar entrada de ar úmido.','Proteger isolamento exposto ao sol/intempéries.'],

      use:['Inspecionar pontos de emenda e válvulas de serviço.'],

      care:['Substituir trechos ressecados ou danificados.','Evitar compressão excessiva.'],

      problems:[['Suor na tubulação','Isolamento ausente, fino ou com falhas.'],['Gotejamento no forro','Falha de vedação no isolamento.']],

      solutions:['Refazer isolamento com vedação completa.','Corrigir pontos críticos em curvas e conexões.'],

      manualNote:'Espessura e tipo devem seguir boas práticas e especificação do fabricante/projeto.' },

    { id:'inst-dreno', category:'Instalação de ar-condicionado', name:'Instalação de dreno', icon:'droplets', imageKind:'pump', diagramKind:'split',

      description:'O dreno conduz o condensado para descarte adequado. Falhas de caimento e vedação são causas comuns de retorno de água.',

      specs:[['Tipo','Gravidade (preferencial) ou assistido por bomba'],['Teste','Escoamento com água após instalação'],['Isolamento','Quando houver risco de condensação externa'],['Traçado','Sem sifões/barrigas']],

      install:['Definir rota com caimento contínuo até o descarte.','Evitar pontos baixos que formem sifão.','Conectar firmemente na saída da evaporadora.','Fixar a mangueira para não movimentar.','Testar despejando água na bandeja.'],

      use:['Orientar cliente a avisar ao primeiro sinal de gotejamento.'],

      care:['Incluir limpeza de dreno na manutenção preventiva.'],

      problems:[['Vazamento','Sem caimento, obstrução, conexão frouxa.'],['Retorno de água','Sifonamento por traçado incorreto.']],

      solutions:['Corrigir caimento e conexões.','Desobstruir e retestar com água.'],

      manualNote:'Siga o diâmetro e orientações do manual do equipamento.' },

    { id:'inst-vacuo', category:'Instalação de ar-condicionado', name:'Vácuo no sistema', icon:'gauge', imageKind:'vacuo', diagramKind:'vacuo',

      description:'O vácuo remove ar e umidade do sistema antes da liberação do fluido refrigerante. É etapa crítica para desempenho e vida útil do compressor.',

      specs:[['Ferramentas','Bomba de vácuo, manifold, mangueiras, vacuômetro digital'],['Medição','Em mícrons, preferencialmente com vacuômetro no sistema'],['Teste de estanqueidade','Antes do vácuo, conforme procedimento técnico'],['Meta de vácuo','Pendente de documentação (seguir fabricante/procedimento)']],

      install:['Confirmar estanqueidade antes de evacuar.','Conectar vacuômetro o mais próximo possível do sistema.','Retirar núcleos de válvula quando o procedimento permitir.','Evacuar até o nível recomendado pelo fabricante.','Realizar teste de subida (holding test).','Se houver subida anormal, investigar vazamento/umidade e repetir.','Isolar e abrir válvulas/liberar fluido conforme manual.'],

      use:['Registrar vácuo atingido e resultado do teste de subida na OS.'],

      care:['Trocar óleo da bomba de vácuo conforme uso.','Usar mangueiras/conexões em bom estado.'],

      problems:[['Vácuo não desce','Vazamento, umidade, óleo contaminado, mangueiras ruins.'],['Vácuo sobe no teste','Vazamento ou umidade residual.']],

      solutions:['Verificar conexões e estanqueidade.','Trocar óleo da bomba e revisar mangueiras.','Aumentar tempo de evacuação quando houver umidade (avaliação técnica).'],

      manualNote:'O valor alvo de mícron e tempo de hold devem seguir o manual/ferramenta e boas práticas do setor.' },



    { id:'tool-bomba-vacuo', category:'Ferramentas e equipamentos', name:'Bomba de vácuo', icon:'gauge', imageKind:'vacuo', diagramKind:'vacuo',

      description:'Equipamento usado para remover ar e umidade do sistema frigorífico antes da carga/liberação de fluido refrigerante.',

      specs:[['Função','Evacuação do sistema'],['Parâmetros','Vazão (CFM/m³/h), estágios, vácuo final'],['Acessórios','Óleo, mangueiras, vacuômetro'],['Valores típicos','Pendente de documentação (varia por modelo)']],

      install:['Verificar nível e condição do óleo antes do uso.','Conectar mangueiras curtas e em bom estado.','Usar vacuômetro para medir o vácuo real.'],

      use:['Ligar a bomba antes de abrir para o sistema (conforme procedimento).','Evacuar até o nível recomendado e fazer teste de subida.','Isolar o sistema antes de desligar a bomba.'],

      care:['Trocar óleo regularmente.','Armazenar com tampas fechadas.','Evitar sugar líquidos/refrigerante para a bomba.'],

      problems:[['Não atinge vácuo profundo','Óleo contaminado, vazamento, mangueiras ruins.'],['Retorno de óleo','Desligamento sem isolar.']],

      solutions:['Substituir óleo e revisar conexões.','Isolar antes de desligar.'],

      manualNote:'Consulte o manual do modelo para vazão, óleo recomendado e manutenção.' },

    { id:'tool-manifold', category:'Ferramentas e equipamentos', name:'Manifold', icon:'gauge-circle', imageKind:'vacuo', diagramKind:'vacuo',

      description:'Conjunto de manômetros e válvulas para medir pressões, pressurizar, evacuar e auxiliar na carga/recuperação de refrigerante.',

      specs:[['Função','Medição e controle de acesso ao sistema'],['Tipos','Analógico ou digital'],['Compatibilidade','Depende do gás e conexões'],['Classe/precisão','Pendente de documentação (varia por modelo)']],

      install:['Confirmar compatibilidade com o fluido refrigerante.','Inspecionar mangueiras, gaxetas e engates.'],

      use:['Manter válvulas fechadas ao conectar.','Purgar mangueiras quando o procedimento exigir.','Não misturar gases sem descontaminação adequada.'],

      care:['Guardar com tampas nas conexões.','Calibrar/substituir se houver leituras inconsistentes.'],

      problems:[['Leitura errada','Manômetro descalibrado ou vazamento.'],['Vazamento na conexão','Gaxeta danificada ou engate frouxo.']],

      solutions:['Trocar gaxetas e revisar conexões.','Substituir/calibrar manômetros.'],

      manualNote:'Verifique compatibilidade de pressão (especialmente para R410A) e conexões no manual do fabricante.' },

    { id:'tool-vacuometro', category:'Ferramentas e equipamentos', name:'Vacuômetro digital', icon:'activity', imageKind:'vacuo', diagramKind:'vacuo',

      description:'Instrumento que mede vácuo profundo em mícrons, permitindo validar evacuação e teste de subida (holding test).',

      specs:[['Função','Medição de vácuo profundo'],['Unidade','Mícrons'],['Faixa/precisão','Pendente de documentação (varia por modelo)'],['Sensor','Sensível a óleo/umidade']],

      install:['Conectar diretamente na linha de serviço quando possível.','Evitar mangueiras longas/ruins que afetem a leitura.'],

      use:['Acompanhar queda de mícrons durante evacuação.','Isolar o sistema e observar estabilidade.'],

      care:['Manter sensor limpo e protegido.','Não expor a pressão acima do limite do instrumento.'],

      problems:[['Leitura travada/instável','Sensor contaminado por óleo/umidade.'],['Não liga','Bateria fraca ou dano interno.']],

      solutions:['Limpar sensor conforme manual.','Substituir bateria e verificar conexões.'],

      manualNote:'Siga o procedimento de limpeza e faixa de operação do fabricante do vacuômetro.' },

    { id:'tool-recolhedora', category:'Ferramentas e equipamentos', name:'Recolhedora de gás', icon:'cylinder', imageKind:'vacuo', diagramKind:'vacuo',

      description:'Máquina para recuperar fluido refrigerante do sistema para cilindro adequado, permitindo manutenção segura.',

      specs:[['Função','Recuperação/remoção de refrigerante'],['Compatibilidade','Depende do modelo e do gás'],['Cilindro','Apropriado, identificado e dentro do limite'],['Taxa de recuperação','Pendente de documentação (varia por modelo)']],

      install:['Verificar compatibilidade com o gás e estado das mangueiras.','Conectar manifold, recolhedora e cilindro conforme manual.'],

      use:['Purgar ar das mangueiras conforme procedimento.','Recuperar para cilindro adequado, respeitando limite de enchimento.','Registrar quantidade recuperada quando aplicável.'],

      care:['Limpar filtro de entrada e manter manutenção em dia.','Não misturar gases no mesmo cilindro.'],

      problems:[['Recuperação lenta','Filtro sujo, alta temperatura, restrição.'],['Desliga por alta pressão','Cilindro quente/cheio ou bloqueio.']],

      solutions:['Limpar filtro, revisar conexões e condições do cilindro.','Usar cilindro adequado e observar limite de peso.'],

      manualNote:'Siga as normas de segurança e o manual do equipamento para o gás utilizado.' },

    { id:'tool-flangeador', category:'Ferramentas e equipamentos', name:'Flangeador', icon:'disc', imageKind:'eletric', diagramKind:'eletric',

      description:'Ferramenta para conformar a extremidade do tubo de cobre (flare), garantindo assentamento correto na conexão.',

      specs:[['Função','Conformação de flare'],['Medidas comuns','1/4", 3/8", 1/2", 5/8", 3/4" (varia)'],['Tipo','Excêntrico ou convencional'],['Requisito','Flare uniforme, sem trincas']],

      install:['Cortar o tubo com cortador apropriado.','Escarear e remover rebarbas sem deixar resíduos.'],

      use:['Posicionar o tubo na altura correta na matriz.','Conformar o flare de forma uniforme.','Não aplicar óleo na superfície do flare (boas práticas).'],

      care:['Manter ferramenta limpa e sem folgas.','Guardar em estojo.'],

      problems:[['Flare trincado','Altura errada ou ferramenta desgastada.'],['Vazamento na conexão','Flare irregular, sujo ou mal apertado.']],

      solutions:['Refazer o flare corretamente.','Limpar assentamento e aplicar torque adequado.'],

      manualNote:'Consulte o manual da ferramenta para ajuste de altura e medidas suportadas.' },

    { id:'tool-cortador', category:'Ferramentas e equipamentos', name:'Cortador de tubos', icon:'scissors', imageKind:'eletric', diagramKind:'eletric',

      description:'Ferramenta para cortar tubos de cobre de forma limpa e perpendicular, facilitando um bom flangeamento.',

      specs:[['Função','Corte de tubo de cobre'],['Capacidade','Depende do modelo'],['Resultado esperado','Corte limpo e perpendicular'],['Lâmina','Substituível (conforme modelo)']],

      install:['Ajustar a lâmina ao tubo sem apertar excessivamente.'],

      use:['Girar o cortador e apertar gradualmente a cada volta.','Escarear/remover rebarbas após o corte.'],

      care:['Substituir lâmina quando desgastada.','Manter roletes limpos.'],

      problems:[['Tubo ovalizado','Aperto excessivo durante o corte.'],['Corte irregular','Lâmina gasta ou avanço desigual.']],

      solutions:['Apertar aos poucos e trocar lâmina quando necessário.','Refazer corte se o tubo deformar.'],

      manualNote:'Verifique a faixa de diâmetros suportada no manual do modelo.' },

    { id:'tool-alicate-amperimetro', category:'Ferramentas e equipamentos', name:'Alicate amperímetro', icon:'zap', imageKind:'eletric', diagramKind:'eletric',

      description:'Instrumento para medição de corrente, tensão e outras grandezas elétricas. Essencial para diagnóstico seguro em climatização.',

      specs:[['Função','Medição elétrica (A, V, Ω etc.)'],['Tipo','True RMS recomendado para inverter'],['Segurança','Categoria CAT conforme aplicação'],['Faixas','Pendente de documentação (varia por modelo)']],

      install:['Inspecionar pontas de prova e estado do instrumento.'],

      use:['Selecionar escala correta antes de medir.','Medir corrente em um condutor por vez.','Usar EPI e práticas de segurança elétrica.'],

      care:['Trocar bateria e manter cabos em bom estado.','Não medir além da faixa especificada.'],

      problems:[['Leitura incorreta','Escala errada ou instrumento inadequado para carga inverter.'],['Sem leitura','Bateria/fusível interno.']],

      solutions:['Ajustar escala/modo correto.','Revisar fusível/bateria conforme manual.'],

      manualNote:'Consulte o manual para categoria de segurança (CAT), faixas e proteção.' },

    { id:'tool-detector-vazamento', category:'Ferramentas e equipamentos', name:'Detector de vazamento', icon:'radar', imageKind:'eletric', diagramKind:'eletric',

      description:'Equipamento para localizar vazamentos de fluido refrigerante em conexões, válvulas e tubulações.',

      specs:[['Função','Detecção de vazamento de refrigerante'],['Tipos','Eletrônico, ultrassom, fluorescente'],['Sensibilidade','Pendente de documentação (varia por modelo)'],['Compatibilidade','Verificar gases suportados']],

      install:['Calibrar/aquecer o sensor conforme instrução do fabricante.'],

      use:['Varrer lentamente as áreas de conexão e pontos suspeitos.','Confirmar com segundo método quando necessário.'],

      care:['Substituir sensor quando indicado.','Armazenar protegido de contaminantes.'],

      problems:[['Falso positivo','Contaminação, detergentes ou ambiente saturado.'],['Não detecta','Sensor vencido, sensibilidade baixa, varredura rápida.']],

      solutions:['Limpar área, recalibrar e refazer varredura lenta.','Confirmar com teste de estanqueidade por pressão controlada.'],

      manualNote:'Sempre seguir o manual do detector e procedimentos seguros de teste de estanqueidade.' },



    { id:'comp-capacitores', category:'Componentes e peças', name:'Capacitores', icon:'battery-charging', imageKind:'eletric', diagramKind:'eletric',

      description:'Capacitores armazenam e liberam energia para auxiliar partida e/ou operação de motores (compressor e ventiladores). Devem ser substituídos por equivalente de mesma capacitância e tensão adequada.',

      specs:[['Função','Partida/operação de motores'],['Tipos comuns','Partida e permanente (run)'],['Capacitância (µF)','Conforme equipamento/peça original'],['Tensão (V)','Conforme equipamento/peça original'],['Teste','Com capacímetro']],

      install:['Desligar energia e descarregar o capacitor com segurança.','Registrar a fiação/terminais antes de remover (foto ajuda).','Instalar capacitor com mesma capacitância e tensão igual/superior conforme especificação.','Fixar adequadamente para evitar vibração.'],

      use:['Usar apenas capacitor adequado ao motor/circuito.','Conferir aperto dos terminais.'],

      care:['Inspecionar estufamento, vazamento ou aquecimento.','Manter conexões limpas e firmes.'],

      problems:[['Motor não parte','Capacitor aberto/perda de capacitância.'],['Aquecimento/ruído','Capacitor fora de especificação ou motor com problema.']],

      solutions:['Medir capacitância com capacímetro.','Substituir por peça equivalente e verificar causa (ventilação/motor).'],

      manualNote:'Capacitância e tensão exatas devem ser obtidas da peça original ou manual do equipamento.' },

    { id:'comp-sensores', category:'Componentes e peças', name:'Sensores (temperatura/NTC)', icon:'thermometer', imageKind:'eletric', diagramKind:'eletric',

      description:'Sensores monitoram temperatura (ambiente, serpentina, descarga etc.) e enviam sinal à placa eletrônica. Falhas podem causar erros e mau funcionamento.',

      specs:[['Função','Leitura de temperatura/condição'],['Tipos comuns','NTC (10k/20k/50k etc.) — depende do modelo'],['Curva resistência x temperatura','Pendente de documentação (específica por fabricante)'],['Localização','Ambiente, serpentina, descarga etc.']],

      install:['Desenergizar o equipamento.','Instalar no mesmo ponto/encaixe original.','Garantir bom contato térmico quando aplicável.','Conectar plug/terminal corretamente na placa.'],

      use:['Evitar dobrar excessivamente o bulbo/cabo.','Manter sensor fixo no alojamento correto.'],

      care:['Inspecionar oxidação em conectores.','Verificar isolamento do cabo.'],

      problems:[['Erro de sensor','Sensor aberto/curto, mau contato, leitura fora da faixa.'],['Ciclo irregular','Sensor mal posicionado ou fora de especificação.']],

      solutions:['Medir resistência e comparar com tabela do fabricante.','Revisar conector/posicionamento e substituir se necessário.'],

      manualNote:'A curva de resistência (kΩ x °C) varia por fabricante/modelo. Consulte o manual de serviço.' },

    { id:'comp-placas', category:'Componentes e peças', name:'Placas eletrônicas', icon:'cpu', imageKind:'eletric', diagramKind:'eletric',

      description:'A placa eletrônica comanda o funcionamento do equipamento (sensores, motores, compressor, comunicação). Diagnóstico deve ser feito com referência no manual.',

      specs:[['Função','Controle e comando do sistema'],['Tipos','Placa evaporadora, condensadora, inversora'],['Tensão de alimentação','Conforme modelo'],['Compatibilidade','Específica por modelo/versão']],

      install:['Desenergizar e aguardar descarga de capacitores (especialmente inverter).','Confirmar código/versão exata da placa compatível.','Transferir conexões uma a uma (fotos/etiquetas ajudam).','Verificar isolação e fixação para evitar curto/vibração.'],

      use:['Corrigir a causa da falha antes de trocar (curto, surto, umidade).','Proteger contra surtos quando indicado.'],

      care:['Manter placa seca e limpa.','Verificar conectores frouxos e sinais de queimado.'],

      problems:[['Não liga','Fusível, alimentação, fonte da placa.'],['Comandos erráticos','Mau contato, umidade, dano em componentes.']],

      solutions:['Conferir alimentação/entradas e saídas conforme esquema.','Inspecionar trilhas e conectores; substituir por peça compatível.'],

      manualNote:'Nunca substituir por placa "parecida" sem confirmar compatibilidade. Consulte manual/part number.' },

    { id:'comp-compressores', category:'Componentes e peças', name:'Compressores', icon:'cog', imageKind:'eletric', diagramKind:'split',

      description:'O compressor bombeia o fluido refrigerante no ciclo. Substituição exige procedimentos corretos de limpeza, vácuo e carga, além de correção da causa raiz.',

      specs:[['Função','Compressão do fluido refrigerante'],['Tipos','Rotativo, scroll, alternativo, inverter (varia)'],['Fluido/óleo','Conforme fabricante/modelo'],['Dados elétricos','Pendente de documentação (modelo específico)']],

      install:['Confirmar diagnóstico (não condenar sem testes).','Recuperar fluido e retirar compressor com segurança.','Corrigir causa da falha (contaminação, elétrica, retorno de líquido).','Seguir procedimento de brasagem (com proteção de nitrogênio quando aplicável).','Trocar filtro secador e avaliar limpeza do sistema.','Evacuar corretamente e carregar fluido conforme especificação.'],

      use:['Operar dentro das condições especificadas.','Monitorar corrente e pressões na partida.'],

      care:['Manter sistema limpo, seco e estanque.','Garantir ventilação adequada da condensadora.'],

      problems:[['Não parte','Elétrica, capacitor, placa, proteção térmica, travamento.'],['Baixa eficiência','Desgaste interno, carga incorreta, restrição.']],

      solutions:['Realizar testes elétricos e de pressão antes da troca.','Após troca, garantir vácuo profundo e carga correta.'],

      manualNote:'Modelo, óleo e fluidos são específicos. Consulte a etiqueta e o manual do fabricante.' },

    { id:'comp-valvulas', category:'Componentes e peças', name:'Válvulas de serviço', icon:'circle-dot', imageKind:'split', diagramKind:'split',

      description:'Válvulas de serviço (Schrader/serviço na condensadora) permitem acesso ao sistema para medição, vácuo e carga. Devem ser estanques e protegidas.',

      specs:[['Função','Acesso ao circuito frigorígeno'],['Tipos comuns','Schrader, válvulas de serviço 2/3 vias'],['Tamanhos','Conforme linha/equipamento'],['Vedação','Tampas e núcleos em bom estado']],

      install:['Manter tampas de proteção sempre instaladas.','Usar ferramenta adequada para núcleo Schrader.','Conferir estanqueidade após intervenção.'],

      use:['Conectar mangueiras com cuidado para não danificar o núcleo.','Fechar corretamente após procedimentos.'],

      care:['Substituir núcleos/gaxetas danificados.','Evitar sujeira na porta de serviço.'],

      problems:[['Vazamento na válvula','Núcleo defeituoso, tampa sem vedação, assento danificado.'],['Dificuldade de acesso','Obstrução ou válvula travada.']],

      solutions:['Trocar núcleo Schrader e testar com detector/espuma.','Usar tampa com vedação adequada.'],

      manualNote:'Tipos e posições variam por modelo. Consulte o manual do equipamento.' },

    { id:'comp-tubulacoes', category:'Componentes e peças', name:'Tubulações de cobre', icon:'minus', imageKind:'split', diagramKind:'split',

      description:'Tubos de cobre conduzem o fluido refrigerante entre evaporadora e condensadora. Devem ser próprios para refrigeração e instalados sem contaminação.',

      specs:[['Material','Cobre para refrigeração'],['Diâmetros','Definidos pelo fabricante do equipamento'],['Estado','Limpo, desidratado, sem amassados'],['Isolamento','Necessário conforme linha/aplicação']],

      install:['Selecionar bitolas conforme manual do equipamento.','Cortar, escarear e proteger contra sujeira/umidade.','Evitar amassamentos e vibração por contato com estruturas.','Isolar corretamente.'],

      use:['Respeitar limites de comprimento e desnível do fabricante.'],

      care:['Inspecionar pontos de atrito e corrosão.','Manter fixação adequada.'],

      problems:[['Vazamento','Furo por atrito, flare mal feito, corrosão.'],['Restrição','Amassamento ou dobra excessiva.']],

      solutions:['Corrigir trecho danificado e refazer conexões.','Rever suporte e proteção mecânica.'],

      manualNote:'Diâmetros e limites devem seguir o manual do modelo específico.' },

    { id:'comp-conexoes', category:'Componentes e peças', name:'Conexões e flare', icon:'link', imageKind:'eletric', diagramKind:'eletric',

      description:'Conexões unem trechos de tubulação e equipamentos. A qualidade do flange (flare) e o torque correto são fundamentais para evitar vazamentos.',

      specs:[['Tipos comuns','Flare, solda, porca, união'],['Medidas','Compatíveis com a tubulação'],['Torque','Pendente de documentação (conforme fabricante/bitola)'],['Vedação','Assentamento limpo e sem danos']],

      install:['Usar porcas e flanges em bom estado.','Fazer flare uniforme e sem trincas.','Apertar com torque recomendado pelo fabricante.','Testar estanqueidade após montagem.'],

      use:['Evitar reapertos excessivos que deformem o flare.'],

      care:['Proteger roscas e superfícies de assentamento.','Substituir peças danificadas.'],

      problems:[['Vazamento no flare','Flare trincado, sujo, torque inadequado.'],['Porca espanada','Ferramenta incorreta ou desalinhamento.']],

      solutions:['Refazer flare e usar chave adequada (preferencialmente torquímetro).','Substituir porca/conexão danificada.'],

      manualNote:'Valores de torque variam por bitola e fabricante. Consulte o manual.' },

    { id:'comp-isolamentos', category:'Componentes e peças', name:'Isolamentos térmicos', icon:'layers', imageKind:'split', diagramKind:'split',

      description:'Isolamentos térmicos para linhas frigoríficas e drenos reduzem troca de calor e evitam condensação. Escolha conforme diâmetro e aplicação.',

      specs:[['Material comum','Elastômero expandido'],['Formato','Tubo esponjoso, fita, manta'],['Diâmetros','Compatíveis com a tubulação'],['Espessura','Pendente de documentação (depende do projeto/ambiente)']],

      install:['Aplicar sobre tubulação limpa e seca.','Vedar juntas e emendas completamente.','Proteger contra UV quando instalado externamente.'],

      use:['Cobrir toda a extensão necessária, incluindo conexões críticas.'],

      care:['Substituir trechos ressecados ou abertos.','Verificar após manutenções.'],

      problems:[['Condensação externa','Emendas abertas, espessura insuficiente.'],['Degradação','Exposição ao sol sem proteção.']],

      solutions:['Revedar com fita adequada e complementar isolamento.','Aplicar proteção UV/pintura compatível quando indicado.'],

      manualNote:'Escolha espessura e tipo conforme recomendação do fabricante e condições do local.' }

  ];



  /* ---------- Library UI ---------- */

  function getLibraryCategories(){

    const cats = [];

    LIBRARY.forEach(item => { if(!cats.includes(item.category)) cats.push(item.category); });

    return cats;

  }



  function renderLibrary(){

    const q = (document.getElementById('librarySearch').value || '').toLowerCase().trim();

    const container = document.getElementById('libraryContent');

    const cats = getLibraryCategories();



    if(q){

      const results = LIBRARY.filter(it => {

        const blob = `${it.name} ${it.category} ${it.description} ${it.install.join(' ')} ${it.problems.map(p=>p.join(' ')).join(' ')}`.toLowerCase();

        return blob.includes(q);

      });

      if(!results.length){

        container.innerHTML = `<div class="panel">${emptyState('search','Nenhum item encontrado','Tente buscar por "bomba", "vácuo", "split", "capacitor" etc.')}</div>`;

        refreshIcons();

        return;

      }

      container.innerHTML = `

        <div class="panel">

          <div class="list">

            ${results.map(it => `

              <div class="list-item clickable" data-lib-id="${it.id}" onclick="openLibraryItem('${it.id}')">

                <div class="li-icon"><i data-lucide="${it.icon || 'book-open'}"></i></div>

                <div class="li-body">

                  <div class="li-title">${escapeHtml(it.name)}</div>

                  <div class="li-sub">${escapeHtml(it.category)}</div>

                </div>

                <div class="li-meta"><span class="chevron"><i data-lucide="chevron-right"></i></span></div>

              </div>`).join('')}

          </div>

        </div>`;

      refreshIcons();

      return;

    }



    container.innerHTML = `

      <div class="lib-cats">

        ${cats.map(cat => {

          const items = LIBRARY.filter(i => i.category === cat);

          return `

            <div class="lib-cat" data-category="${escapeHtml(cat)}">

              <div class="lib-cat-head">

                <div class="lib-cat-icon"><i data-lucide="${iconForCategory(cat)}"></i></div>

                <div>

                  <div class="lib-cat-title">${escapeHtml(cat)}</div>

                  <div class="lib-cat-count">${items.length} itens com guia visual</div>

                </div>

              </div>

              <div class="lib-items">

                ${items.map(it => `

                  <button class="lib-item-link" data-lib-id="${it.id}" onclick="openLibraryItem('${it.id}')">

                    <span><i data-lucide="${it.icon || 'file-text'}"></i><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(it.name)}</span></span>

                    <i data-lucide="chevron-right" style="width:16px;height:16px;color:#71839a;flex:0 0 16px"></i>

                  </button>

                `).join('')}

              </div>

            </div>`;

        }).join('')}

      </div>`;

    refreshIcons();

  }



  function openLibraryItem(id){

    currentLibraryItemId = id;

    showScreen('library-detail');

  }



  function diagramFor(kind){

    // reuse manualSVG for consistent visuals; wrap in larger frame

    return manualSVG(kind).replace('viewBox="0 0 240 180"', 'viewBox="0 0 240 180"');

  }





  function build3DManual(kind){

    // Simple offline 3D "exploded" model made with CSS3D (no CDN / works in WebView)

    const k = String(kind||'').toLowerCase();

    const common = {

      title: 'Modelo 3D interativo',

      parts: [

        {id:'estrutura', label:'Estrutura / carcaça', color:'#2a4a66', w:180,h:120,d:80,x:0,y:20,z:0,rx:0,ry:0,info:'Visão geral da estrutura. Gire o modelo para ver frente, lados e parte interna.'},

        {id:'valvula', label:'Válvula / registro', color:'#ffbf47', w:48,h:34,d:34,x:95,y:-25,z:25,rx:0,ry:0,info:'Válvula/registro: controla passagem de fluido/gás. Abra/feche conforme procedimento.'},

        {id:'canos', label:'Canos / tubulação', color:'#57e2ad', w:150,h:14,d:14,x:0,y:80,z:15,rx:0,ry:0,info:'Canos/tubulação: verifique vedação, vibração, dobras e vazamentos.'},

        {id:'conectores', label:'Conectores', color:'#3a7ca5', w:90,h:26,d:30,x:-10,y:-50,z:35,rx:0,ry:0,info:'Conectores: confira travas, polaridade e oxidação antes de encaixar.'},

        {id:'parafusos', label:'Parafusos / fixação', color:'#9fb3c8', w:70,h:18,d:18,x:70,y:-10,z:30,rx:0,ry:0,info:'Parafusos/fixação: aperto firme sem exagero para não espanar rosca/plástico.'},

        {id:'cabos', label:'Cabos', color:'#43c1ff', w:120,h:14,d:14,x:-20,y:60,z:45,rx:0,ry:0,info:'Cabos: verifique continuidade, isolamento e conectores bem firmes.'},

        {id:'fonte', label:'Fonte / placa', color:'#fbbf24', w:100,h:55,d:20,x:10,y:10,z:45,rx:0,ry:0,info:'Fonte/placa: antes de medir, desligue energia e descarregue capacitores quando aplicável.'},

        {id:'pinos', label:'Pinos / terminais', color:'#ff8e72', w:80,h:18,d:18,x:-35,y:5,z:70,rx:0,ry:0,info:'Pinos/terminais: procure folga, aquecimento, carbono e mau contato.'}

      ]

    };



    const maps = {

      drain: [

        {id:'carcaca', label:'Corpo da bomba', color:'#2e5d86', w:180,h:70,d:90,x:0,y:25,z:0,info:'Corpo da bomba: base onde ficam motor e reservatório.'},

        {id:'entrada', label:'Entrada de dreno', color:'#57e2ad', w:80,h:20,d:20,x:-110,y:15,z:20,info:'Entrada: mangueira do dreno da evaporadora. Mantenha sem sujeira.'},

        {id:'saida', label:'Saída/descarga', color:'#43c1ff', w:90,h:20,d:20,x:120,y:-10,z:10,info:'Saída/descarga: tubo para fora. Evite sifão e dobras.'},

        {id:'sensor', label:'Sensor/boia', color:'#fbbf24', w:70,h:18,d:30,x:-20,y:-35,z:35,info:'Sensor/boia: detecta nível de água e aciona/desliga a bomba.'},

        {id:'conectores', label:'Conectores', color:'#ffbf47', w:70,h:24,d:24,x:60,y:-45,z:35,info:'Conectores elétricos: ligação alimentação/alarme conforme manual.'},

        {id:'parafusos', label:'Parafusos/tampa', color:'#b7c7d8', w:90,h:12,d:50,x:0,y:-70,z:0,info:'Parafusos/tampa: retire com cuidado para limpeza do reservatório.'}

      ],

      vacuometro: [

        {id:'visor', label:'Visor digital', color:'#1f6aa1', w:150,h:70,d:30,x:0,y:-10,z:20,info:'Visor: mostra vácuo (microns). Proteja contra óleo/umidade.'},

        {id:'sensor', label:'Sensor de vácuo', color:'#57e2ad', w:50,h:28,d:28,x:95,y:25,z:20,info:'Sensor: parte sensível; mantenha limpo e tampado quando guardar.'},

        {id:'conector', label:'Conector de entrada', color:'#9fd7ff', w:45,h:30,d:30,x:130,y:25,z:0,info:'Conector: rosquear corretamente para evitar entrada de ar falso.'},

        {id:'placa', label:'Placa eletrúnica', color:'#fbbf24', w:120,h:55,d:12,x:0,y:0,z:-10,info:'Placa/fonte interna: responsável pela leitura e alimentação.'},

        {id:'pilhas', label:'Compartimento bateria', color:'#ff8e72', w:80,h:30,d:40,x:-70,y:45,z:0,info:'Bateria/fonte: verifique contato dos pinos e polaridade.'},

        {id:'parafusos', label:'Parafusos traseiros', color:'#b7c7d8', w:90,h:12,d:60,x:0,y:75,z:-10,info:'Parafusos: só abrir se necessário e com equipamento desligado.'}

      ],

      placa: [

        {id:'placa', label:'Placa eletrúnica', color:'#1f7a5c', w:180,h:120,d:10,x:0,y:0,z:0,info:'Placa: componentes eletrúnicos de comando.'},

        {id:'conectores', label:'Conectores', color:'#43c1ff', w:140,h:18,d:20,x:0,y:-45,z:20,info:'Conectores: encaixes de chicote/sensores. Confira trava e posição.'},

        {id:'pinos', label:'Pinos/terminais', color:'#ffbf47', w:120,h:12,d:12,x:0,y:-20,z:28,info:'Pinos/terminais: pontos de contato e medição.'},

        {id:'capacitor', label:'Capacitor', color:'#2f6ea3', w:34,h:60,d:34,x:-70,y:20,z:20,info:'Capacitor: descarregar antes de tocar/medir.'},

        {id:'fusivel', label:'Fusível/proteção', color:'#ff8e72', w:40,h:16,d:16,x:70,y:35,z:20,info:'Fusível/proteção: verifica curto/sobrecarga.'},

        {id:'parafusos', label:'Parafusos de fixação', color:'#b7c7d8', w:160,h:12,d:80,x:0,y:75,z:-5,info:'Fixação: mantenha placa isolada e bem presa.'}

      ],

      manifold: [

        {id:'bloco', label:'Bloco/manifold', color:'#355f86', w:160,h:50,d:60,x:0,y:25,z:0,info:'Corpo do manifold: distribui pressão para as mangueiras.'},

        {id:'valvula_alta', label:'Válvula alta', color:'#ff6b6b', w:34,h:60,d:34,x:-55,y:-15,z:30,info:'Válvula de alta: controla lado de alta pressão.'},

        {id:'valvula_baixa', label:'Válvula baixa', color:'#57e2ad', w:34,h:60,d:34,x:55,y:-15,z:30,info:'Válvula de baixa: controla lado de baixa/sucção.'},

        {id:'manometro_alta', label:'Manômetro alta', color:'#ff9d7a', w:55,h:55,d:10,x:-70,y:-70,z:15,info:'Manômetro de alta pressão.'},

        {id:'manometro_baixa', label:'Manômetro baixa', color:'#7fd2ff', w:55,h:55,d:10,x:70,y:-70,z:15,info:'Manômetro de baixa pressão.'},

        {id:'mangueiras', label:'Mangueiras/conectores', color:'#fbbf24', w:160,h:14,d:14,x:0,y:75,z:30,info:'Mangueiras/conectores: verifique O-rings, engates e vazamentos.'}

      ]

    };



    let parts = common.parts;

    if(k.includes('pump') || k.includes('dreno') || k.includes('mini') || k.includes('maxi') || k.includes('bomba')) parts = maps.drain;

    else if(k.includes('vacuo') || k.includes('vacuometro')) parts = maps.vacuometro;

    else if(k.includes('placa') || k.includes('controle') || k.includes('eletric') || k.includes('inv')) parts = maps.placa;

    else if(k.includes('manifold') || k.includes('manometro') || k.includes('gas') || k.includes('refriger')) parts = maps.manifold;

    else if(k.includes('split') || k.includes('ar') || k.includes('evap') || k.includes('cond')) {

      parts = [

        {id:'gabinete', label:'Gabinete', color:'#2a4a66', w:210,h:90,d:70,x:0,y:30,z:0,info:'Gabinete/estrutura da unidade.'},

        {id:'serpentina', label:'Serpentina/trocador', color:'#43c1ff', w:170,h:55,d:35,x:0,y:10,z:-10,info:'Serpentina: troca de calor. Mantenha limpa.'},

        {id:'valvula', label:'Válvula de serviço', color:'#ffbf47', w:40,h:28,d:28,x:95,y:50,z:35,info:'Válvula de serviço: acesso para manifold/vácuo/carga.'},

        {id:'canos', label:'Tubos/canos', color:'#57e2ad', w:120,h:12,d:12,x:110,y:20,z:10,info:'Tubos de cobre: sucção/descarga e interligação.'},

        {id:'conector', label:'Conectores elétricos', color:'#9fd7ff', w:70,h:20,d:20,x:-80,y:-10,z:40,info:'Conectores elétricos: borne/plug com trava.'},

        {id:'cabo', label:'Cabo/fiação', color:'#fbbf24', w:120,h:10,d:10,x:-110,y:15,z:35,info:'Cabo de alimentação/comando: seção correta e bem fixado.'},

        {id:'placa', label:'Placa/fonte', color:'#ff8e72', w:80,h:45,d:10,x:-55,y:-5,z:15,info:'Placa eletrúnica/fonte de comando.'},

        {id:'parafusos', label:'Parafusos/fixação', color:'#b7c7d8', w:140,h:10,d:50,x:0,y:85,z:0,info:'Parafusos de fixação da tampa/suportes.'}

      ];

    }



    return { title: 'Modelo 3D interativo (offline)', parts };

  }



  function mount3DManual(containerId, kind){

    const root = document.getElementById(containerId);

    if(!root) return;

    const model = build3DManual(kind);

    root.innerHTML = `

      <div class="viewer3d-wrap" id="${containerId}_wrap">

        <div class="viewer3d-stage">

          <div class="viewer3d-world" id="${containerId}_world"></div>

        </div>

        <div class="viewer3d-label">

          <span class="chip"><i data-lucide="move-3d"></i>Arraste para girar</span>

          <span class="chip">Pinça/scroll: zoom</span>

          <span class="chip">Toque nas peças</span>

        </div>

      </div>

      <div class="viewer3d-toolbar">

        <button class="btn btn-ghost" id="${containerId}_reset"><i data-lucide="rotate-ccw"></i>Resetar</button>

        <button class="btn btn-ghost" id="${containerId}_explode"><i data-lucide="maximize-2"></i>Explodir</button>

        <button class="btn btn-ghost" id="${containerId}_assemble"><i data-lucide="minimize-2"></i>Montar</button>

      </div>

      <div class="viewer3d-parts" id="${containerId}_parts"></div>

      <div class="viewer3d-note" id="${containerId}_note">Selecione uma peça para ver detalhes de posição/função.</div>

    `;

    const world = document.getElementById(containerId + '_world');

    const partsWrap = document.getElementById(containerId + '_parts');

    const note = document.getElementById(containerId + '_note');

    const wrap = document.getElementById(containerId + '_wrap');

    let rotX = -18, rotY = 28, zoom = 1, exploded = 0.35;

    let active = null;



    function render(){

      world.style.transform = `rotateX(${rotX}deg) rotateY(${rotY}deg) scale(${zoom})`;

      world.innerHTML = '';

      model.parts.forEach((p, idx) => {

        const el = document.createElement('div');

        el.className = 'viewer3d-part' + (active===p.id?' active':'');

        el.style.width = p.w+'px';

        el.style.height = p.h+'px';

        el.style.background = `linear-gradient(180deg, ${p.color}, rgba(10,16,23,.65))`;

        const ex = (p.x||0) * (1+exploded);

        const ey = (p.y||0) * (1+exploded);

        const ez = (p.z||0) * (1+exploded);

        el.style.transform = `translate3d(${ex}px, ${ey}px, ${ez}px) rotateX(${p.rx||0}deg) rotateY(${p.ry||0}deg)`;

        el.style.left = `calc(50% - ${p.w/2}px)`;

        el.style.top = `calc(50% - ${p.h/2}px)`;

        el.innerHTML = `<div>${escapeHtml(p.label)}</div>`;

        el.onclick = (ev)=>{ ev.stopPropagation(); active = p.id; note.innerHTML = `<b>${escapeHtml(p.label)}</b><br>${escapeHtml(p.info||'')}`; render(); renderParts(); };

        world.appendChild(el);

      });

    }

    function renderParts(){

      partsWrap.innerHTML = model.parts.map(p=>`<button class="part-btn ${active===p.id?'active':''}" data-part="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`).join('');

      partsWrap.querySelectorAll('[data-part]').forEach(btn=>{

        btn.onclick = ()=>{

          active = btn.getAttribute('data-part');

          const part = model.parts.find(x=>x.id===active);

          if(part) note.innerHTML = `<b>${escapeHtml(part.label)}</b><br>${escapeHtml(part.info||'')}`;

          render(); renderParts();

        };

      });

    }

    render(); renderParts();

    refreshIcons(root);



    // drag rotate

    let dragging=false, lastX=0, lastY=0;

    const onDown = (x,y)=>{ dragging=true; lastX=x; lastY=y; wrap.classList.add('dragging'); };

    const onMove = (x,y)=>{ if(!dragging) return; const dx=x-lastX, dy=y-lastY; lastX=x; lastY=y; rotY += dx*0.5; rotX -= dy*0.5; rotX=Math.max(-80,Math.min(80,rotX)); render(); };

    const onUp = ()=>{ dragging=false; wrap.classList.remove('dragging'); };

    wrap.addEventListener('mousedown', e=>onDown(e.clientX,e.clientY));

    window.addEventListener('mousemove', e=>onMove(e.clientX,e.clientY));

    window.addEventListener('mouseup', onUp);

    wrap.addEventListener('touchstart', e=>{ if(e.touches[0]) onDown(e.touches[0].clientX,e.touches[0].clientY); }, {passive:true});

    wrap.addEventListener('touchmove', e=>{ if(e.touches[0]) onMove(e.touches[0].clientX,e.touches[0].clientY); }, {passive:true});

    wrap.addEventListener('touchend', onUp);

    wrap.addEventListener('wheel', e=>{ e.preventDefault(); zoom += (e.deltaY<0?0.08:-0.08); zoom=Math.max(0.5,Math.min(1.8,zoom)); render(); }, {passive:false});



    document.getElementById(containerId+'_reset').onclick = ()=>{ rotX=-18; rotY=28; zoom=1; exploded=0.35; active=null; note.textContent='Selecione uma peça para ver detalhes de posição/função.'; render(); renderParts(); };

    document.getElementById(containerId+'_explode').onclick = ()=>{ exploded=Math.min(1.4, exploded+0.2); render(); };

    document.getElementById(containerId+'_assemble').onclick = ()=>{ exploded=Math.max(0, exploded-0.2); render(); };

  }

  function renderLibraryDetail(){

    const it = LIBRARY.find(x => x.id === currentLibraryItemId);

    const el = document.getElementById('libraryDetailContent');

    if(!it){

      el.innerHTML = `<div class="panel">${emptyState('book-x','Item não encontrado','O item selecionado não está disponível.')}</div>`;

      refreshIcons();

      return;

    }

    const related = LIBRARY.filter(x => x.category === it.category && x.id !== it.id).slice(0,6);

    el.innerHTML = `

      <div class="manual-layout">

        <div>

          <div class="manual-hero">

            <div class="manual-hero-top" style="display:block">

              <div class="manual-cat"><i data-lucide="${iconForCategory(it.category)}" style="width:14px;height:14px"></i>${escapeHtml(it.category)}</div>

              <div class="manual-title">${escapeHtml(it.name)}</div>

              <p class="manual-desc">${escapeHtml(it.description)}</p>

              <div class="chips" style="margin-top:14px;margin-bottom:14px">

                <span class="chip"><i data-lucide="box"></i>Modelo 3D interativo</span>

                <span class="chip"><i data-lucide="hand"></i>Arraste para girar</span>

                <span class="chip"><i data-lucide="shield-check"></i>Seguir manual do fabricante</span>

              </div>

              <div class="manual-visual viewer-3d" id="manual3DContainer"></div>

              <div style="margin-top:10px;font-size:12px;color:#9db0c2;line-height:1.6">Dica: toque/arraste para girar. Use <b>Explodir</b> para ver posição de válvula, canos, parafusos, conectores, cabo, fonte e pinos. Modelo 3D ilustrativo offline para apoio técnico.</div>

            </div>

          </div>



          <div class="info-grid">

            <div class="info-block">

              <h3><i data-lucide="list-checks"></i>Especificações / dados</h3>

              <div class="spec-list">

                ${it.specs.map(([k,v]) => `

                  <div class="spec-row">

                    <div class="spec-k">${escapeHtml(k)}</div>

                    <div class="spec-v">${escapeHtml(v)}</div>

                  </div>`).join('')}

              </div>

            </div>



            <div class="info-block">

              <h3><i data-lucide="hard-hat"></i>Passo a passo (instalação/aplicação)</h3>

              <div class="step-list">

                ${it.install.map((s, i) => `

                  <div class="step">

                    <div class="step-n">${i+1}</div>

                    <div class="step-text">${escapeHtml(s)}</div>

                  </div>`).join('')}

              </div>

            </div>



            <div class="info-block">

              <h3><i data-lucide="circle-play"></i>Modo de utilização</h3>

              <ul>${it.use.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>

            </div>



            <div class="info-block">

              <h3><i data-lucide="shield-alert"></i>Cuidados importantes</h3>

              <ul>${it.care.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>

            </div>



            <div class="info-block">

              <h3><i data-lucide="triangle-alert"></i>Problemas comuns</h3>

              <div class="spec-list">

                ${it.problems.map(([p,c]) => `

                  <div style="padding:10px 0;border-bottom:1px dashed #263244">

                    <div style="font-weight:700;color:#f1f5f9;font-size:13px;margin-bottom:4px">${escapeHtml(p)}</div>

                    <div style="font-size:12px;color:#c2cfdb;line-height:1.65">${escapeHtml(c)}</div>

                  </div>`).join('')}

              </div>

            </div>



            <div class="info-block">

              <h3><i data-lucide="wrench"></i>Soluções recomendadas</h3>

              <ul>${it.solutions.map(s => `<li>${escapeHtml(s)}</li>`).join('')}</ul>

            </div>

          </div>



          <div class="section" style="margin-top:14px">

            <div class="info-block">

              <h3><i data-lucide="file-text"></i>Manual / documentação</h3>

              <div class="pending-box">

                <strong>Referência técnica (verificar modelo):</strong><br>

                ${escapeHtml(it.manualNote || 'Consulte o manual oficial do fabricante para o modelo exato.')}

              </div>

              <div style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap">

                <button class="btn btn-secondary btn-sm" onclick="copyManualSummary('${it.id}')"><i data-lucide="copy"></i>Copiar resumo</button>

                <button class="btn btn-ghost btn-sm" onclick="createNoteFromLibrary('${it.id}')"><i data-lucide="notebook-pen"></i>Criar anotação</button>

                <button class="btn btn-ghost btn-sm" onclick="window.print()"><i data-lucide="printer"></i>Imprimir / PDF</button>

              </div>

            </div>

          </div>

        </div>



        <div style="display:flex;flex-direction:column;gap:14px">

          <div class="diagram-card">

            <div class="diagram-head">

              <h3><i data-lucide="image"></i>Diagrama visual</h3>

              <span class="pill blue">Ilustrativo</span>

            </div>

            <div class="diagram-body">

              ${manualSVG(it.diagramKind || it.imageKind || 'generic')}

              <div class="diagram-caption">Ilustração de referência para apoio em campo. Confirme medidas, ligações e procedimentos no manual do fabricante do modelo específico.</div>

              <div class="diagram-legend">

                <span class="legend-item"><span class="legend-dot" style="background:#43c1ff"></span>Componente/linha</span>

                <span class="legend-item"><span class="legend-dot" style="background:#57e2ad"></span>Fluxo/saída</span>

                <span class="legend-item"><span class="legend-dot" style="background:#ffbf47"></span>Atenção/medição</span>

              </div>

            </div>

          </div>



          <div class="diagram-card">

            <div class="diagram-head">

              <h3><i data-lucide="clipboard-check"></i>Checklist rápido</h3>

            </div>

            <div class="diagram-body">

              <div class="step-list">

                ${it.install.slice(0,5).map((s,i)=>`

                  <div class="step" style="padding:8px 0">

                    <div class="step-n" style="background:rgba(53,211,154,.12);color:#7ce8be">${i+1}</div>

                    <div class="step-text" style="font-size:12px">${escapeHtml(s)}</div>

                  </div>`).join('')}

              </div>

            </div>

          </div>



          ${related.length ? `

          <div class="panel">

            <div class="panel-pad" style="padding-bottom:10px">

              <div style="font-size:14px;font-weight:800;margin-bottom:4px">Itens relacionados</div>

              <div class="subtle">Mais conteúdos desta categoria</div>

            </div>

            <div class="list">

              ${related.map(r => `

                <div class="list-item clickable" onclick="openLibraryItem('${r.id}')">

                  <div class="li-icon gray"><i data-lucide="${r.icon || 'book-open'}"></i></div>

                  <div class="li-body">

                    <div class="li-title">${escapeHtml(r.name)}</div>

                    <div class="li-sub">${escapeHtml(r.category)}</div>

                  </div>

                  <div class="li-meta"><span class="chevron"><i data-lucide="chevron-right"></i></span></div>

                </div>`).join('')}

            </div>

          </div>` : ''}

        </div>

      </div>

    `;

    try { mount3DManual('manual3DContainer', it.imageKind || it.diagramKind || it.category || 'generic'); } catch(e){ console.warn('3D manual', e); const c=document.getElementById('manual3DContainer'); if(c) c.innerHTML = manualSVG(it.imageKind || it.diagramKind || 'generic'); }

    refreshIcons();

  }



  function copyManualSummary(id){

    const it = LIBRARY.find(x=>x.id===id); if(!it) return;

    const text = [

      `${it.name} (${it.category})`,

      '',

      it.description,

      '',

      'Passos principais:',

      ...it.install.slice(0,6).map((x,i)=>`${i+1}. ${x}`),

      '',

      'Cuidados:',

      ...it.care.map(x=>'- '+x),

      '',

      'Problemas comuns:',

      ...it.problems.map(p=>`- ${p[0]}: ${p[1]}`),

      '',

      'Observação: ' + (it.manualNote || 'Consultar manual do fabricante.')

    ].join('\n');

    navigator.clipboard?.writeText(text).then(()=>showToast('Resumo copiado.', 'success')).catch(()=>{

      const ta = document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); showToast('Resumo copiado.', 'success');

    });

  }

  function createNoteFromLibrary(id){

    const it = LIBRARY.find(x=>x.id===id); if(!it) return;

    openNoteModal(null, null, {

      title: `Referência: ${it.name}`,

      category: 'Instalação',

      body: `${it.description}\n\nPassos principais:\n- ${it.install.slice(0,5).join('\n- ')}\n\nPontos de atenção:\n- ${it.care.join('\n- ')}\n\nObservação: ${it.manualNote || 'Consultar manual do fabricante.'}`

    });

  }



