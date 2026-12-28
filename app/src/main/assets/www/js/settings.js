  /* ---------- Navigation / Events ---------- */

  /* ---------- Settings ---------- */

  function renderSettings(){

    const s = db.settings || {};

    const set = (id, v) => { const el=document.getElementById(id); if(el) el.value = v || ''; };

    set('settingsName', s.userName);

    set('settingsCompany', s.companyName);

    set('settingsPhone', s.businessPhone);

    set('settingsCity', s.baseCity || s.defaultCity);

    set('settingsAddress', s.baseAddress);

  }

  function saveSettingsFromForm(){

    db.settings.userName = (document.getElementById('settingsName')?.value || '').trim();

    db.settings.companyName = (document.getElementById('settingsCompany')?.value || '').trim();

    db.settings.businessPhone = (document.getElementById('settingsPhone')?.value || '').trim();

    db.settings.baseCity = (document.getElementById('settingsCity')?.value || '').trim();

    db.settings.defaultCity = db.settings.baseCity;

    db.settings.baseAddress = (document.getElementById('settingsAddress')?.value || '').trim();

    saveDB();

    renderHome();

    showToast('Configurações salvas.', 'success');

  }

  function exportBackup(){

    const data = JSON.stringify(db, null, 2);

    const blob = new Blob([data], {type:'application/json'});

    const a = document.createElement('a');

    a.href = URL.createObjectURL(blob);

    a.download = `victor-refrigeracoes-backup-${todayISO()}.json`;

    document.body.appendChild(a); a.click(); a.remove();

    setTimeout(()=>URL.revokeObjectURL(a.href), 500);

    showToast('Backup exportado.', 'success');

  }

    function importBackup(file){

    if(!file) return;

    const reader = new FileReader();

    reader.onload = () => {

      try{

        const parsed = JSON.parse(reader.result);

        if(!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.clients) || !Array.isArray(parsed.services)){

          showToast('Arquivo de backup inv\u00e1lido.', 'error'); return;

        }

        const migrated = normalizeDB(parsed);
        const prev = db;
        db = migrated;
        const res = saveDB({force:true});
        if(res && res.ok === false){
          db = prev;
          showToast('Backup lido, mas n\u00e3o foi poss\u00edvel salvar no armazenamento.', 'error');
          return;
        }

        render();

        showToast('Backup importado com sucesso.', 'success');

      }catch(err){

        console.error(err);

        showToast('N\u00e3o foi poss\u00edvel importar o backup.', 'error');

      }

    };

    reader.readAsText(file);

  }

  function clearAllData(){

    if(!confirmDialog('Apagar todos os dados do Victor Refrigerações neste navegador? Esta ação não pode ser desfeita.')) return;

    db = emptyDB();

    const res = saveDB({force:true});

    render();

    showScreen('home');

    if(res && res.ok === false){
      showToast('Os dados foram limpos na tela, mas o armazenamento não confirmou a gravação. Verifique o espaço do aparelho.', 'warning', 5000);
    } else {
      showToast('Todos os dados foram apagados.', 'success');
    }

  }

  function reloadDemoData(){

    if(!confirmDialog('Carregar dados de exemplo? Os dados atuais serão substituídos pelos dados de demonstração.')) return;

    db = normalizeDB(defaultDB());

    const res = saveDB({force:true});

    render();

    showScreen('home');

    if(res && res.ok === false){
      showToast('Os dados de exemplo foram carregados na tela, mas não foi possível salvar no armazenamento.', 'warning', 5000);
    } else {
      showToast('Dados de exemplo carregados.', 'success');
    }

  }

  /* ---------- Global Search ---------- */

  function renderGlobalSearch(query){

    const q = (query || '').toLowerCase().trim();

    const container = document.getElementById('globalSearchResults');

    const meta = document.getElementById('searchMeta');

    if(!container) return;

    if(!q){

      if(meta) meta.textContent = 'Digite para buscar em clientes, serviços, biblioteca e anotações.';

      container.innerHTML = `<div class="panel"><div class="panel-pad"><div class="subtle">Exemplos: “Marcos”, “Aspen”, “vácuo”, “preventiva”, “condensadora”.</div></div></div>`;

      refreshIcons(); return;

    }

    const clients = db.clients.filter(c => (`${c.name} ${c.phone} ${c.city} ${c.address}`).toLowerCase().includes(q)).slice(0,6);

    const services = db.services.filter(s => { const c=getClient(s.clientId); return (`${s.code} ${s.type} ${s.description} ${s.status} ${c?.name||''}`).toLowerCase().includes(q); }).slice(0,6);

    const notes = db.notes.filter(n => (`${n.title} ${n.body} ${n.category}`).toLowerCase().includes(q)).slice(0,6);

    const lib = LIBRARY.filter(it => (`${it.name} ${it.category} ${it.description}`).toLowerCase().includes(q)).slice(0,6);

    const total = clients.length + services.length + notes.length + lib.length;

    if(meta) meta.textContent = `${total} resultado(s) para “${query}”`;



    const section = (title, icon, inner, count) => `

      <div class="result-group">

        <div class="result-group-head"><h3><i data-lucide="${icon}"></i>${title}</h3><span class="pill gray">${count}</span></div>

        ${inner}

      </div>`;



    let html = '';

    if(clients.length){

      html += section('Clientes','users', `<div class="list">${clients.map(c => `

        <div class="list-item clickable" onclick="closeGlobalSearch(); openClientDetail('${c.id}')">

          <div class="li-icon"><i data-lucide="user"></i></div>

          <div class="li-body"><div class="li-title">${escapeHtml(c.name)}</div><div class="li-sub">${escapeHtml(c.city || c.phone || 'Cliente')}</div></div>

          <div class="li-meta"><span class="chevron"><i data-lucide="chevron-right"></i></span></div>

        </div>`).join('')}</div>`, clients.length);

    }

    if(services.length){

      html += section('Serviços','clipboard-list', `<div class="list">${services.map(s => { const c=getClient(s.clientId); return `

        <div class="list-item clickable" onclick="closeGlobalSearch(); openServiceModal('${s.id}')">

          <div class="li-icon ${s.status==='Concluído'?'green':s.status==='Em andamento'?'blue':'amber'}"><i data-lucide="${serviceIcon(s.type)}"></i></div>

          <div class="li-body"><div class="li-title">${escapeHtml(s.type)} • ${escapeHtml(c?.name || 'Cliente')}</div><div class="li-sub">${escapeHtml(fmtDate(s.date))} • ${escapeHtml(s.status)}</div></div>

          <div class="li-meta">${statusPill(s.status)}</div>

        </div>`; }).join('')}</div>`, services.length);

    }

    if(lib.length){

      html += section('Biblioteca técnica','book-open', `<div class="list">${lib.map(it => `

        <div class="list-item clickable" onclick="closeGlobalSearch(); openLibraryItem('${it.id}')">

          <div class="li-icon cyan"><i data-lucide="${it.icon || 'book-open'}"></i></div>

          <div class="li-body"><div class="li-title">${escapeHtml(it.name)}</div><div class="li-sub">${escapeHtml(it.category)}</div></div>

          <div class="li-meta"><span class="chevron"><i data-lucide="chevron-right"></i></span></div>

        </div>`).join('')}</div>`, lib.length);

    }

    if(notes.length){

      html += section('Anotações','notebook-pen', `<div class="notes-grid">${notes.map(noteCard).join('')}</div>`, notes.length);

    }

    container.innerHTML = html || `<div class="panel">${emptyState('search-x','Nenhum resultado','Tente outro termo de busca.')}</div>`;

    refreshIcons();

  }

  function openGlobalSearch(prefill=''){

    const ov = document.getElementById('searchOverlay');

    if(!ov) return;

    ov.classList.add('show','open');

    const input = document.getElementById('globalSearchInput');

    if(input){ if(typeof prefill === 'string') input.value = prefill; setTimeout(()=>input.focus(), 50); }

    renderGlobalSearch(input ? input.value : '');

  }

  function closeGlobalSearch(){

    const ov = document.getElementById('searchOverlay');

    if(ov){ ov.classList.remove('show','open'); }

  }



