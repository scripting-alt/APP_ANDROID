
  /* ==========================================================

     Victor Refrigerações - Gestão Profissional para Técnicos de Ar-Condicionado

     SPA + LocalStorage + MapLibre/OSRM/Nominatim

     ========================================================== */

  const STORAGE_KEY = 'climapro_v2';

  const LEGACY_KEY = 'climapro_v1';

  const PROFILE_COLORS = ['#39b8ff','#35d39a','#ffbf47','#ff6f6f','#a78bfa','#22d3ee','#f472b6','#fb923c','#4ade80','#60a5fa'];
  function pickProfileColor(name=''){
    let h = 0; const t = String(name||'Tecnico');
    for(let i=0;i<t.length;i++) h = ((h<<5)-h) + t.charCodeAt(i) | 0;
    return PROFILE_COLORS[Math.abs(h) % PROFILE_COLORS.length];
  }
  function getProfile(){
    const s = (db && db.settings) ? db.settings : {};
    const name = String(s.userName || '').trim();
    const color = s.userColor || pickProfileColor(name || 'Tecnico');
    return { name, color, photo: s.userPhoto || '', done: !!s.profileDone, company: s.companyName || '', phone: s.businessPhone || '' };
  }
  function getInitials(name=''){
    const parts = String(name||'').trim().split(/\s+/).filter(Boolean);
    if(!parts.length) return '?';
    const a = parts[0][0] || '';
    const b = parts.length > 1 ? (parts[parts.length-1][0] || '') : (parts[0][1] || '');
    return (a+b).toUpperCase();
  }
  function avatarHTML(name='', photo='', color='', cls='avatar', extraStyle=''){
    const ini = escapeHtml(getInitials(name));
    const bg = color || pickProfileColor(name);
    if(photo){
      return `<div class="${cls}" style="background-image:url('${esc(photo)}');background-size:cover;background-position:center;${extraStyle}"></div>`;
    }
    return `<div class="${cls}" style="background:${bg};color:#08131d;display:flex;align-items:center;justify-content:center;font-weight:900;${extraStyle}">${ini}</div>`;
  }



  const uid = () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,8);

  const todayISO = () => {

    const d = new Date();

    const off = d.getTimezoneOffset();

    return new Date(d.getTime() - off*60000).toISOString().slice(0,10);

  };

  const nowISO = () => new Date().toISOString();

  const escapeHtml = (str='') => String(str ?? '').replace(/[&<>"']/g, (ch) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const fmtDate = (iso) => {

    if(!iso) return '—';

    const p = String(iso).slice(0,10).split('-');

    if(p.length !== 3) return iso;

    return `${p[2]}/${p[1]}/${p[0]}`;

  };

  const fmtDateLong = (iso) => {

    if(!iso) return '—';

    const d = new Date(String(iso).slice(0,10) + 'T12:00:00');

    return d.toLocaleDateString('pt-BR', {weekday:'short', day:'2-digit', month:'short'});

  };

  const fmtMoney = (v) => Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

  const parseMoney = (v) => {

    if (v === null || v === undefined || v === '') return 0;

    if (typeof v === 'number') return v;

    const s = String(v).replace(/\s/g,'').replace('R$','');

    if (s.indexOf(',') > -1) return parseFloat(s.replace(/\./g,'').replace(',','.')) || 0;

    return parseFloat(s) || 0;

  };

  const phoneDigits = (s='') => String(s).replace(/\D/g,'');

  const whatsappLink = (phone) => {

    let d = phoneDigits(phone);

    if(!d) return null;

    if (d.length <= 11) d = '55' + d;

    return 'https://wa.me/' + d;

  };

  

  const esc = (s) => escapeHtml(s ?? '');

  const val = (id) => { const el = document.getElementById(id); return el ? el.value : ''; };

  const checked = (id) => { const el = document.getElementById(id); return !!(el && el.checked); };

  const safeNum = (v) => { if(v === '' || v === null || v === undefined) return null; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };

  const fmtDateTime = (iso) => { if(!iso) return '—'; const d = new Date(iso); if(isNaN(d.getTime())) return fmtDate(iso); return d.toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'}); };

  const categoryIcon = (cat) => iconForCategory(cat);

const initials = (name='') => {

    const parts = String(name).trim().split(/\s+/).filter(Boolean);

    if(!parts.length) return '?';

    return ((parts[0][0]||'') + (parts.length>1 ? parts[parts.length-1][0] : '')).toUpperCase();

  };

  const relativeDayLabel = (iso) => {

    if(!iso) return 'Sem data';

    const d = String(iso).slice(0,10);

    const t = todayISO();

    if (d === t) return 'Hoje';

    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);

    const toff = tomorrow.getTimezoneOffset();

    const tom = new Date(tomorrow.getTime()-toff*60000).toISOString().slice(0,10);

    if (d === tom) return 'Amanhã';

    const yest = new Date(); yest.setDate(yest.getDate()-1);

    const yoff = yest.getTimezoneOffset();

    const yes = new Date(yest.getTime()-yoff*60000).toISOString().slice(0,10);

    if (d === yes) return 'Ontem';

    return fmtDate(d);

  };

  const isPast = (iso) => {

    if(!iso) return false;

    return String(iso).slice(0,10) < todayISO();

  };

  const isToday = (iso) => String(iso||'').slice(0,10) === todayISO();

  const daysFromNow = (iso) => {

    if(!iso) return 9999;

    const a = new Date(todayISO()+'T00:00:00');

    const b = new Date(String(iso).slice(0,10)+'T00:00:00');

    return Math.round((b-a)/86400000);

  };

  const debounce = (fn, ms=250) => { let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; };

  const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

  // safeNum defined above

  const hasCoords = (obj) => obj && safeNum(obj.lat) !== null && safeNum(obj.lng) !== null;

  const fmtKm = (km) => {

    if(km === null || km === undefined || isNaN(km)) return '—';

    return km < 10 ? km.toFixed(1).replace('.',',') + ' km' : Math.round(km).toString() + ' km';

  };

  const fmtDuration = (min) => {

    if(min === null || min === undefined || isNaN(min)) return '—';

    const m = Math.round(min);

    if(m < 60) return m + ' min';

    const h = Math.floor(m/60); const r = m % 60;

    return h + 'h' + (r ? ' ' + r + 'min' : '');

  };



  /* ---------- Valores padrão do template de orçamento (PDF) ---------- */

  function defaultQuoteTemplate(){
    return {
      validityDays: 15,
      warranty: '',
      executionDeadline: '',
      servicePrices: {
        instalacao: 0, montagem: 0, higienizacao: 0, pontoEnergia: 0,
        cargaGas: 0, taxaVisita: 0, deslocamentoKm: 0
      },
      materialPrices: {
        tubulacaoCobre: 0, isolamentoTermico: 0, caboPP: 0,
        suporteCondensadora: 0, disjuntor: 0
      },
      procedures: [],
      payments: []
    };
  }

  function normalizeQuoteTemplate(raw){
    const def = defaultQuoteTemplate();
    const t = (raw && typeof raw === 'object') ? raw : {};
    const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : 0; };
    const sp = (t.servicePrices && typeof t.servicePrices === 'object') ? t.servicePrices : {};
    const mp = (t.materialPrices && typeof t.materialPrices === 'object') ? t.materialPrices : {};
    const out = {
      validityDays: t.validityDays === '' || t.validityDays === undefined || t.validityDays === null ? def.validityDays : Math.max(0, Math.round(num(t.validityDays))),
      warranty: String(t.warranty || ''),
      executionDeadline: String(t.executionDeadline || ''),
      servicePrices: {},
      materialPrices: {},
      procedures: Array.isArray(t.procedures) ? t.procedures.slice(0,6) : [],
      payments: Array.isArray(t.payments) ? t.payments.slice(0,4) : []
    };
    Object.keys(def.servicePrices).forEach(k => { out.servicePrices[k] = num(sp[k]); });
    Object.keys(def.materialPrices).forEach(k => { out.materialPrices[k] = num(mp[k]); });
    return out;
  }

  function getQuoteTemplate(){
    return normalizeQuoteTemplate(db && db.settings && db.settings.quoteTemplate);
  }

  function getDefaultData(){

    const today = new Date();

    const d = (offset) => {

      const dt = new Date(today);

      dt.setDate(dt.getDate()+offset);

      const off = dt.getTimezoneOffset();

      return new Date(dt.getTime()-off*60000).toISOString().slice(0,10);

    };

    const clients = [

      {

        id: uid(), name:'Mariana Costa', phone:'(11) 98765-4321', address:'Rua das Acácias, 245 - Apto 32', city:'São Paulo - SP',

        lat:-23.5614, lng:-46.6559,

        doc:'', notes:'Prefere atendimento pela manhã. Portaria libera acesso após 8h.', createdAt: d(-40),

        equipments:[

          {id:uid(), brand:'LG', model:'Dual Inverter S4-W12JA31A', btus:12000, type:'Split Inverter', serial:'LGNV12024A3321', location:'Sala', installDate:d(-35), warranty:d(330), notes:'Instalação com 3m de linha frigorígena. Dreno com bomba auxiliar.'},

          {id:uid(), brand:'Samsung', model:'WindFree AR12', btus:12000, type:'Split Inverter', serial:'SMWF12023B9981', location:'Quarto casal', installDate:d(-400), warranty:d(-35), notes:'Cliente relatou ruído leve na evaporadora no modo turbo.'}

        ]

      },

      {

        id: uid(), name:'Carlos Eduardo Lima', phone:'(11) 97654-2109', address:'Av. Brasil, 1020 - Sala 6', city:'Guarulhos - SP',

        lat:-23.4543, lng:-46.5337,

        doc:'12.345.678/0001-90', notes:'Escritório comercial. Atendimento fora do horário comercial aos sábados.', createdAt: d(-20),

        equipments:[

          {id:uid(), brand:'Daikin', model:'FTXM18Q', btus:18000, type:'Split Inverter', serial:'DK1800Q7782', location:'Sala de reunião', installDate:d(-18), warranty:d(347), notes:'Condensadora instalada na laje técnica.'}

        ]

      },

      {

        id: uid(), name:'Padaria Pão Quente', phone:'(11) 96543-8899', address:'Rua do Comércio, 88', city:'São Paulo - SP',

        lat:-23.5505, lng:-46.6333,

        doc:'45.987.321/0001-10', notes:'Equipamento trabalha muitas horas por dia. Priorizar manutenção preventiva.', createdAt: d(-90),

        equipments:[

          {id:uid(), brand:'Midea', model:'Xtreme Save Connect', btus:24000, type:'Split Inverter', serial:'MD2400XS5510', location:'Salão principal', installDate:d(-300), warranty:d(65), notes:'Ambiente com gordura no ar; limpeza de filtros quinzenal recomendada.'},

          {id:uid(), brand:'Carrier', model:'Cassete 36K', btus:36000, type:'Cassete', serial:'CR36CST0021', location:'Área de produção', installDate:d(-800), warranty:d(-435), notes:'Verificar bandeja de dreno a cada manutenção.'}

        ]

      },

      {

        id: uid(), name:'Ana Paula Ribeiro', phone:'(11) 95432-1100', address:'Rua Ipês, 77 - Casa 2', city:'São Bernardo do Campo - SP',

        lat:-23.6899, lng:-46.5646,

        doc:'321.654.987-00', notes:'Casa com dois gatos. Cliente pede higienização sem cheiro forte.', createdAt: d(-5),

        equipments:[

          {id:uid(), brand:'Fujitsu', model:'AOBG09JMCA', btus:9000, type:'Split', serial:'FJ900JMC441', location:'Quarto infantil', installDate:d(-5), warranty:d(360), notes:'Instalação nova. Tubulação embutida.'}

        ]

      }

    ];



    const c = (i)=>clients[i].id;

    const e = (ci,ei)=>clients[ci].equipments[ei].id;



    const services = [

      {id:uid(), code:'OS-1001', clientId:c(0), equipmentId:e(0,0), type:'Instalação de ar-condicionado', date:d(-35), description:'Instalação completa de split inverter 12.000 BTUs na sala. Fixação de suportes, passagem de tubulação, interligação elétrica, vácuo e teste de funcionamento.', materials:'Suporte condensadora, 3m tubulação 1/4 e 3/8, isolamento térmico, cabo PP 3x2,5mm, fita vinil.', value:850, status:'Concluído', notes:'Cliente orientado sobre limpeza de filtros.', photos:[], createdAt:d(-35)},

      {id:uid(), code:'OS-1002', clientId:c(2), equipmentId:e(2,0), type:'Higienização', date:d(-10), description:'Higienização completa da evaporadora com desmontagem parcial, lavagem de filtros e bandeja, limpeza de serpentina e verificação de dreno.', materials:'Lona de limpeza, detergente neutro, bactericida, saco coletor.', value:320, status:'Concluído', notes:'Ambiente com bastante gordura. Sugerida próxima limpeza em 90 dias.', photos:[], createdAt:d(-10)},

      {id:uid(), code:'OS-1003', clientId:c(2), equipmentId:e(2,1), type:'Manutenção preventiva', date:d(-2), description:'Revisão geral do cassete: medição de corrente, verificação de dreno, reaperto de conexões elétricas e teste de dreno.', materials:'Fita PVC, parafusos.', value:450, status:'Concluído', notes:'Bandeja com início de acúmulo de sujeira. Limpar novamente na próxima visita.', photos:[], createdAt:d(-2)},

      {id:uid(), code:'OS-1004', clientId:c(1), equipmentId:e(1,0), type:'Manutenção corretiva', date:d(0), description:'Atendimento por baixo rendimento. Verificação de pressão, teste de estanqueidade e inspeção elétrica.', materials:'Nitrogênio para teste (consumo).', value:280, status:'Em andamento', notes:'Aguardando confirmação do cliente para recarga se necessário.', photos:[], createdAt:d(0)},

      {id:uid(), code:'OS-1005', clientId:c(0), equipmentId:e(0,1), type:'Limpeza de dreno', date:d(2), description:'Verificar obstrução no dreno e ruído na evaporadora.', materials:'A definir.', value:180, status:'Pendente', notes:'Levar bomba de drenagem de teste.', photos:[], createdAt:d(-1)},

      {id:uid(), code:'OS-1006', clientId:c(3), equipmentId:e(3,0), type:'Instalação de ar-condicionado', date:d(5), description:'Instalação de split 9.000 BTUs no quarto infantil com acabamento em canaleta.', materials:'Canaleta 2m, suporte, tubulação 1/4 e 3/8, isolamento.', value:750, status:'Pendente', notes:'Confirmar com cliente posição da condensadora.', photos:[], createdAt:d(-3)}

    ];



    const agenda = [

      {id:uid(), title:'Manutenção corretiva - Escritório', type:'Visita técnica', date:d(0), time:'14:00', clientId:c(1), serviceId:null, location:'Av. Brasil, 1020 - Guarulhos', notes:'Levar manifold e detector de vazamento.', status:'Pendente'},

      {id:uid(), title:'Limpeza de dreno - Mariana Costa', type:'Manutenção', date:d(2), time:'09:30', clientId:c(0), serviceId:null, location:'Rua das Acácias, 245 - SP', notes:'Verificar ruído na evaporadora do quarto.', status:'Pendente'},

      {id:uid(), title:'Instalação Split 9.000 BTUs', type:'Instalação', date:d(5), time:'08:00', clientId:c(3), serviceId:null, location:'Rua Ipês, 77 - SBC', notes:'Levar furadeira SDS e canaletas.', status:'Pendente'},

      {id:uid(), title:'Preventiva trimestral - Padaria', type:'Manutenção preventiva', date:d(12), time:'07:30', clientId:c(2), serviceId:null, location:'Rua do Comércio, 88 - SP', notes:'Atender antes da abertura da loja.', status:'Pendente'},

      {id:uid(), title:'Retorno garantia - Mariana Costa', type:'Retorno', date:d(-8), time:'10:00', clientId:c(0), serviceId:null, location:'Rua das Acácias, 245 - SP', notes:'Revisão pós-instalação.', status:'Concluído'}

    ];



    const notes = [

      {id:uid(), title:'Medidas padrão de tubulação', category:'Instalação', body:'Conferir sempre no manual do fabricante. Como referência de campo (confirmar por modelo):\n- 7.000/9.000 BTUs: líquido 1/4" | sucção 3/8"\n- 12.000 BTUs: líquido 1/4" | sucção 3/8" ou 1/2" conforme fabricante\n- 18.000 BTUs: líquido 1/4" | sucção 1/2"\n- 24.000 BTUs: líquido 3/8" | sucção 5/8"\n\nNunca assumir sem checar a etiqueta/manual da unidade.', favorite:true, clientId:null, equipmentId:null, createdAt:d(-15), updatedAt:d(-15)},

      {id:uid(), title:'Checklist de instalação', category:'Instalação', body:'[ ] Confirmar tensão/local da alimentação\n[ ] Fixar suporte nivelado\n[ ] Flangear e torquear conexões\n[ ] Teste de estanqueidade (nitrogênio)\n[ ] Vácuo com vacuômetro\n[ ] Abrir válvulas e testar funcionamento\n[ ] Verificar dreno e isolamento\n[ ] Orientar cliente sobre filtros/garantia', favorite:true, clientId:null, equipmentId:null, createdAt:d(-12), updatedAt:d(-12)},

      {id:uid(), title:'Padaria - observar dreno do cassete', category:'Cliente', body:'Na última visita a bandeja do cassete estava com início de sujeira. Agendar preventiva e levar pastilha de limpeza/bomba de teste.', favorite:false, clientId:c(2), equipmentId:e(2,1), createdAt:d(-2), updatedAt:d(-2)},

      {id:uid(), title:'Orçamento de materiais para estoque', category:'Estoque', body:'Comprar: fita vinil, isolamento 1/4 e 3/8, porcas de flare, cabo PP 3x2,5, suporte 12k, gás R410A (verificar estoque atual antes).', favorite:false, clientId:null, equipmentId:null, createdAt:d(-6), updatedAt:d(-1)}

    ];



    const budgets = [

      {id:uid(), clientId:c(1), date:d(-7), description:'Manutenção corretiva + possível recarga de gás R410A', items:[

        {id:uid(), type:'Mão de obra', description:'Diagnóstico e manutenção corretiva', qty:1, unit:280, total:280},

        {id:uid(), type:'Material', description:'Recarga de gás R410A (estimativa)', qty:1, unit:220, total:220}

      ], laborTotal:280, materialsTotal:220, total:500, paid:280, status:'Parcial', notes:'Recarga pendente de aprovação.', createdAt:d(-7)},

      {id:uid(), clientId:c(3), date:d(-3), description:'Instalação de Split 9.000 BTUs com material', items:[

        {id:uid(), type:'Mão de obra', description:'Instalação padrão split', qty:1, unit:650, total:650},

        {id:uid(), type:'Material', description:'Kit instalação (tubulação 3m + suporte + cabo)', qty:1, unit:220, total:220},

        {id:uid(), type:'Material', description:'Canaleta 2m', qty:1, unit:60, total:60}

      ], laborTotal:650, materialsTotal:280, total:930, paid:0, status:'Pendente', notes:'Aguardando agendamento.', createdAt:d(-3)},

      {id:uid(), clientId:c(2), date:d(-10), description:'Higienização completa 24.000 BTUs', items:[

        {id:uid(), type:'Mão de obra', description:'Higienização completa com desmontagem parcial', qty:1, unit:320, total:320}

      ], laborTotal:320, materialsTotal:0, total:320, paid:320, status:'Pago', notes:'Pago via PIX.', createdAt:d(-10)}

    ];



    return {

      version: 2,

      _seq: 1006,

            settings: { userName: 'Técnico', companyName: '', businessPhone: '', baseCity: 'São Paulo - SP', baseAddress: '', userPhoto:'', userColor: pickProfileColor('Tecnico'), profileDone:false, supabaseUrl:'', supabaseAnonKey:'', supabaseEnabled:false, baileysApiUrl:'', baileysApiToken:'', baileysEnabled:false, quoteTemplate: defaultQuoteTemplate() },
      technicians: [],
      sharedLocations: [],
      budgetDocs: [],

      clients, services, agenda, notes, budgets

    };

  }



  /* ---------- Storage / State ---------- */

  let loadDBWarning = null;
  let loadDBSource = 'local';
  let storageReadOnlyReason = null;
  const IDB_DB_NAME = 'climapro_db';
  const IDB_STORE = 'kv';
  const IDB_KEY = 'main';

  let db = loadDB();

  function normalizeDB(data){ return migrateDB(data); }

  function defaultDB(){ return getDefaultData(); }

  function emptyDB(){
    return {
      version: 2,
      _seq: 1000,
      settings: {
        userName: '',
        companyName: '',
        businessPhone: '',
        baseCity: '',
        baseAddress: '',
        defaultCity: '',
        theme: 'dark',
        userPhoto: '',
        userColor: pickProfileColor('Tecnico'),
        profileDone: false,
        supabaseUrl: '',
        supabaseAnonKey: '',
        supabaseEnabled: false,
        baileysApiUrl: '',
        baileysApiToken: '',
        baileysEnabled: false,
        quoteTemplate: defaultQuoteTemplate()
      },
      clients: [],
      services: [],
      agenda: [],
      notes: [],
      budgets: [],
      technicians: [],
      sharedLocations: [],
      budgetDocs: []
    };
  }

  function isQuotaError(err){
    if(!err) return false;
    const name = String(err.name || '');
    const code = Number(err.code || 0);
    return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014;
  }

  function backupCorruptedRaw(raw, reason){
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g,'-');
      const key = 'climapro_backup_corrupt_' + stamp;
      const payload = JSON.stringify({ at: new Date().toISOString(), reason: String(reason || 'erro'), raw: String(raw || '') });
      localStorage.setItem(key, payload);
      return key;
    } catch (e) {
      try {
        const stamp = Date.now();
        const key = 'climapro_backup_corrupt_' + stamp;
        localStorage.setItem(key, String(raw || ''));
        return key;
      } catch (_) {
        return null;
      }
    }
  }

  function notifyStorageIssue(message, type='warning', timeout=5200){
    try { showToast(message, type, timeout); } catch (e) { console.warn(message, e); }
  }

  function idbOpen(){
    return new Promise((resolve, reject) => {
      if(!('indexedDB' in window)) return reject(new Error('IndexedDB indisponível'));
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const dbx = req.result;
        if(!dbx.objectStoreNames.contains(IDB_STORE)) dbx.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Falha ao abrir IndexedDB'));
    });
  }

  async function idbGet(key){
    try {
      const dbx = await idbOpen();
      return await new Promise((resolve, reject) => {
        const tx = dbx.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('Falha ao ler IndexedDB'));
      });
    } catch (e) {
      console.warn('idbGet falhou', e);
      return null;
    }
  }

  async function idbSet(key, value){
    try {
      const dbx = await idbOpen();
      return await new Promise((resolve, reject) => {
        const tx = dbx.transaction(IDB_STORE, 'readwrite');
        const store = tx.objectStore(IDB_STORE);
        const req = store.put(value, key);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error || new Error('Falha ao salvar IndexedDB'));
      });
    } catch (e) {
      console.warn('idbSet falhou', e);
      return false;
    }
  }

  function persistMirrorToIDB(data){
    try { idbSet(IDB_KEY, JSON.stringify(data)); } catch (e) { console.warn('mirror idb', e); }
  }

  function hasMeaningfulData(data){
    if(!data || typeof data !== 'object') return false;
    const a = Array.isArray(data.clients) ? data.clients.length : 0;
    const b = Array.isArray(data.services) ? data.services.length : 0;
    const c = Array.isArray(data.agenda) ? data.agenda.length : 0;
    const d = Array.isArray(data.notes) ? data.notes.length : 0;
    const e = Array.isArray(data.budgets) ? data.budgets.length : 0;
    return (a+b+c+d+e) > 0;
  }

  async function recoverFromIDBIfNeeded(){
    try {
      const rawLocal = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
      // Se já existe DB local com dados, não mexe.
      if(rawLocal){
        try {
          const parsedLocal = JSON.parse(rawLocal);
          const migLocal = migrateDB(parsedLocal);
          if(hasMeaningfulData(migLocal)) return false;
          // Local existe mas está vazio (instalação nova / reset). Só recupera se IDB tiver dados reais.
        } catch (_) {
          return false; // corrupção local: não sobrescrever
        }
      }

      const idbRaw = await idbGet(IDB_KEY);
      if(!idbRaw || typeof idbRaw !== 'string') return false;
      const parsed = JSON.parse(idbRaw);
      const migrated = migrateDB(parsed);
      if(!hasMeaningfulData(migrated)) return false;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      db = migrated;
      return true;
    } catch (e) {
      console.warn('recoverFromIDBIfNeeded falhou', e);
      return false;
    }
  }

  function loadDB(){

    try {

      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);

      if(!raw) {

        loadDBSource = 'empty';
        const seed = emptyDB();
        // Instalação nova: começa vazia (sem demo). Não marca como "corrompido".
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seed)); } catch (e) { console.warn('Não foi possível salvar DB inicial vazio.', e); }
        // Tenta espelho IDB (migração/backup futuro)
        persistMirrorToIDB(seed);
        // Recuperação assíncrona: se existir espelho IDB (versões futuras/migração), carrega depois.
        seed._freshInstall = true;
        return seed;

      }

      let parsed;
      try {
        parsed = JSON.parse(raw);
      } catch (parseErr) {
        const backupKey = backupCorruptedRaw(raw, parseErr && parseErr.message ? parseErr.message : 'JSON inválido');
        console.error('Erro ao ler JSON do banco local. Backup:', backupKey, parseErr);
        storageReadOnlyReason = 'corrupt';
        loadDBWarning = {
          type: 'corrupt',
          message: 'Encontrei um problema nos dados salvos. Seus dados antigos foram preservados em backup interno e o app abriu em modo seguro para NÃO sobrescrever nada.' + (backupKey ? (' (backup: ' + backupKey + ')') : '') + ' Exporte/recupere o backup antes de cadastrar novos dados.'
        };
        const safe = emptyDB();
        safe._loadWarning = loadDBWarning;
        safe.__corruptLoad = true;
        return safe;
      }

      const migrated = migrateDB(parsed);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
      } catch (saveErr) {
        console.warn('Não foi possível regravar DB migrado.', saveErr);
        loadDBWarning = {
          type: 'storage',
          message: isQuotaError(saveErr)
            ? 'O armazenamento do aparelho está cheio. O app abriu seus dados, mas pode não conseguir salvar novas alterações até liberar espaço.'
            : 'Não foi possível atualizar o armazenamento local. Seus dados foram carregados, mas revise o espaço do aparelho.'
        };
        migrated._loadWarning = loadDBWarning;
      }
      persistMirrorToIDB(migrated);
      return migrated;

    } catch (e) {

      console.error('Erro inesperado ao carregar dados locais.', e);
      const safe = emptyDB();
      loadDBWarning = {
        type: 'error',
        message: 'Não foi possível carregar os dados salvos com segurança. O app abriu sem sobrescrever seus dados automaticamente.'
      };
      safe._loadWarning = loadDBWarning;
      return safe;

    }

  }

  function saveDB(opts = {}){

    const force = !!opts.force;
    if(storageReadOnlyReason === 'corrupt' && !force){
      const msg = 'Proteção de dados ativa: os dados originais parecem corrompidos e foram preservados em backup. Para não sobrescrever, o app não vai salvar alterações automaticamente.';
      notifyStorageIssue(msg, 'error', 7000);
      return { ok: false, error: new Error('storage_readonly_corrupt'), readonly: true };
    }

    try {
      const payload = JSON.stringify(db);
      localStorage.setItem(STORAGE_KEY, payload);
      persistMirrorToIDB(db);
      if(force) storageReadOnlyReason = null;
      return { ok: true };
    } catch (e) {
      console.error('Erro ao salvar dados.', e);
      const msg = isQuotaError(e)
        ? 'Armazenamento cheio: não foi possível salvar agora. Exclua fotos antigas ou registros desnecessários e tente novamente.'
        : 'Não foi possível salvar as alterações neste aparelho.';
      notifyStorageIssue(msg, 'error', 6000);
      // tenta espelho no IndexedDB mesmo se localStorage falhar
      try { persistMirrorToIDB(db); } catch (_) {}
      return { ok: false, error: e, quota: isQuotaError(e) };
    }

  }

  function migrateDB(data){

    const base = getDefaultData();

    data = (data && typeof data === 'object') ? data : {};

    data.version = 2;

    data._seq = Number(data._seq) || 1006;

        const prevSettings = (data.settings && typeof data.settings === 'object') ? data.settings : {};
    data.settings = Object.assign({userName:'', companyName:'', businessPhone:'', baseCity:'', baseAddress:'', userPhoto:'', userColor:'', profileDone:false, supabaseUrl:'', supabaseAnonKey:'', supabaseEnabled:false, baileysApiUrl:'', baileysApiToken:'', baileysEnabled:false}, prevSettings);
    // preserve legacy keys if present
    if(prevSettings.defaultCity && !data.settings.baseCity) data.settings.baseCity = prevSettings.defaultCity;
    data.settings.defaultCity = data.settings.baseCity || data.settings.defaultCity || '';
    data.settings.userColor = data.settings.userColor || pickProfileColor(data.settings.userName || 'Tecnico');
    data.settings.quoteTemplate = normalizeQuoteTemplate(data.settings.quoteTemplate);
    const uname = String(data.settings.userName||'').trim();
    data.settings.profileDone = !!data.settings.profileDone || (!!uname && uname.toLowerCase() !== 'técnico' && uname.toLowerCase() !== 'tecnico');
    data.technicians = Array.isArray(data.technicians) ? data.technicians : [];
    data.sharedLocations = Array.isArray(data.sharedLocations) ? data.sharedLocations : [];
    data.budgetDocs = Array.isArray(data.budgetDocs) ? data.budgetDocs : [];

    data.clients = Array.isArray(data.clients) ? data.clients : [];

    data.services = Array.isArray(data.services) ? data.services : [];

    data.agenda = Array.isArray(data.agenda) ? data.agenda : [];

    data.notes = Array.isArray(data.notes) ? data.notes : [];

    data.budgets = Array.isArray(data.budgets) ? data.budgets : [];

    data.clients.forEach(c => {

      if(!Array.isArray(c.equipments)) c.equipments = [];

      c.lat = safeNum(c.lat);

      c.lng = safeNum(c.lng);

      c.address = c.address || '';

      c.city = c.city || '';

      c.name = c.name || 'Cliente';

    });

    data.services.forEach((s, idx) => {

      if(!s.code) s.code = 'OS-' + String(1000 + idx + 1).padStart(4,'0');

      if(!Array.isArray(s.photos)) s.photos = [];

    });

    data.budgets.forEach(b => { if(!Array.isArray(b.items)) b.items = []; });

    // bump seq based on existing service codes

    let maxSeq = data._seq;

    data.services.forEach(s => {

      const m = String(s.code||'').match(/(\d+)/);

      if(m) maxSeq = Math.max(maxSeq, Number(m[1]));

    });

    data._seq = maxSeq;

    return data;

  }

  function resetDemo(){

    db = getDefaultData();

    saveDB();

    render();

    showScreen('home');

    showToast('Dados de demonstração restaurados.', 'success');

  }



  function genServiceCode(){

    db._seq = Number(db._seq||1000) + 1;

    return 'OS-' + String(db._seq).padStart(4,'0');

  }

  function cleanupSharedLocations(){
    if(!db || !Array.isArray(db.sharedLocations)) return 0;
    const now = Date.now();
    const before = db.sharedLocations.length;
    db.sharedLocations = db.sharedLocations.filter(l => {
      if(l && l.removedAt) return false;
      const exp = l && l.expiresAt ? new Date(l.expiresAt).getTime() : 0;
      if(exp && exp < now) return false;
      return true;
    });
    return before - db.sharedLocations.length;
  }

  function addSharedLocation(loc){
    db.sharedLocations = Array.isArray(db.sharedLocations) ? db.sharedLocations : [];
    const item = Object.assign({
      id: uid(), createdAt: nowISO(), expiresAt: new Date(Date.now() + 48*3600*1000).toISOString(),
      source: 'manual', label: '', address:'', lat:null, lng:null, from:'', phone:'', technicianId:null, notes:'', removedAt:null
    }, loc||{});
    if(!item.expiresAt) item.expiresAt = new Date(Date.now() + 48*3600*1000).toISOString();
    db.sharedLocations.unshift(item);
    cleanupSharedLocations();
    saveDB();
    return item;
  }



