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
    set('profileName', s.userName);
    set('profileColor', s.userColor || (typeof pickProfileColor==='function' ? pickProfileColor(s.userName||'Tecnico') : '#39b8ff'));
    const prev = document.getElementById('profilePhotoPreview');
    if(prev){
      if(s.userPhoto){ prev.style.backgroundImage = "url('" + s.userPhoto + "')"; prev.style.backgroundSize='cover'; prev.style.backgroundPosition='center'; prev.textContent=''; }
      else { prev.style.backgroundImage=''; prev.style.background = s.userColor || '#39b8ff'; prev.textContent = (typeof getInitials==='function' ? getInitials(s.userName||'') : '?'); }
    }
    const hint = document.getElementById('profilePhotoHint');
    if(hint) hint.textContent = s.userPhoto ? 'Foto salva. Você pode trocar ou remover.' : 'Sem foto: o app vai mostrar suas iniciais.';
    set('supabaseUrl', s.supabaseUrl);
    set('supabaseAnonKey', s.supabaseAnonKey);
    const se = document.getElementById('supabaseEnabled'); if(se) se.checked = !!s.supabaseEnabled;
    set('baileysApiUrl', s.baileysApiUrl);
    set('baileysApiToken', s.baileysApiToken);
    const be = document.getElementById('baileysEnabled'); if(be) be.checked = !!s.baileysEnabled;
    renderTechniciansPanel();
    renderSharedLocationsPanel();
    renderQuoteTemplatePanel();
  }

  function renderQuoteTemplatePanel(){
    const tpl = typeof getQuoteTemplate === 'function' ? getQuoteTemplate() : defaultQuoteTemplate();
    const setVal = (id, v) => { const el = document.getElementById(id); if(el) el.value = v == null ? '' : v; };
    const setChk = (id, on) => { const el = document.getElementById(id); if(el) el.checked = !!on; };
    setVal('qtValidity', tpl.validityDays);
    setVal('qtWarranty', tpl.warranty);
    setVal('qtDeadline', tpl.executionDeadline);
    QUOTE_SERVICES.forEach(s => { if(s.priceKey) setVal('qtS_' + s.priceKey, tpl.servicePrices[s.priceKey]); });
    QUOTE_MATERIALS.forEach(m => { if(m.priceKey) setVal('qtM_' + m.priceKey, tpl.materialPrices[m.priceKey]); });
    QUOTE_PROCEDURES.forEach((_, i) => setChk('qtProc_' + i, tpl.procedures.includes(i)));
    QUOTE_PAYMENTS.forEach(p => setChk('qtPay_' + p.key, tpl.payments.includes(p.key)));
  }

  function saveQuoteTemplateFromForm(){
    const num = (id) => { const n = Number((document.getElementById(id)?.value || '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
    const sp = {};
    const mp = {};
    QUOTE_SERVICES.forEach(s => { if(s.priceKey) sp[s.priceKey] = num('qtS_' + s.priceKey); });
    QUOTE_MATERIALS.forEach(m => { if(m.priceKey) mp[m.priceKey] = num('qtM_' + m.priceKey); });
    const procedures = QUOTE_PROCEDURES.map((_, i) => i).filter(i => !!document.getElementById('qtProc_' + i)?.checked);
    const payments = QUOTE_PAYMENTS.map(p => p.key).filter(k => !!document.getElementById('qtPay_' + k)?.checked);
    db.settings.quoteTemplate = normalizeQuoteTemplate({
      validityDays: document.getElementById('qtValidity')?.value,
      warranty: document.getElementById('qtWarranty')?.value || '',
      executionDeadline: document.getElementById('qtDeadline')?.value || '',
      servicePrices: sp,
      materialPrices: mp,
      procedures,
      payments
    });
    saveDB();
    showToast('Valores do template salvos. Eles serão usados nos próximos orçamentos.', 'success');
  }

  function showSettingsTab(tab){
    const isQuote = tab === 'quote';
    document.querySelectorAll('[data-settings-tab]').forEach(btn => {
      btn.classList.toggle('active', (btn.dataset.settingsTab === 'quote') === isQuote);
    });
    const general = document.getElementById('settingsGeneral');
    const quote = document.getElementById('settingsQuoteTab');
    if(general) general.classList.toggle('active', !isQuote);
    if(quote) quote.classList.toggle('active', isQuote);
    if(isQuote) renderQuoteTemplatePanel();
  }

  function saveSettingsFromForm(){
    db.settings.userName = (document.getElementById('settingsName')?.value || '').trim();
    db.settings.companyName = (document.getElementById('settingsCompany')?.value || '').trim();
    db.settings.businessPhone = (document.getElementById('settingsPhone')?.value || '').trim();
    db.settings.baseCity = (document.getElementById('settingsCity')?.value || '').trim();
    db.settings.defaultCity = db.settings.baseCity;
    db.settings.baseAddress = (document.getElementById('settingsAddress')?.value || '').trim();
    if(!db.settings.userColor) db.settings.userColor = (typeof pickProfileColor==='function'?pickProfileColor(db.settings.userName||'Tecnico'):'#39b8ff');
    if(String(db.settings.userName||'').trim()) db.settings.profileDone = true;
    saveDB();
    renderHome();
    updateProfileUI();
    showToast('Configurações salvas.', 'success');
  }

  function saveProfileFromSettings(){
    const name = (document.getElementById('profileName')?.value || '').trim();
    const color = (document.getElementById('profileColor')?.value || '').trim() || (typeof pickProfileColor==='function'?pickProfileColor(name||'Tecnico'):'#39b8ff');
    if(!name){ showToast('Informe seu nome.', 'error'); return; }
    db.settings.userName = name;
    db.settings.userColor = color;
    db.settings.profileDone = true;
    const sn = document.getElementById('settingsName'); if(sn && !sn.value.trim()) sn.value = name;
    saveDB();
    renderSettings();
    renderHome();
    updateProfileUI();
    render();
    showToast('Perfil salvo.', 'success');
  }

  function updateProfileUI(){
    try{
      const prof = (typeof getProfile==='function') ? getProfile() : {name: db.settings?.userName||'', photo: db.settings?.userPhoto||'', color: db.settings?.userColor||'#39b8ff'};
      const btn = document.getElementById('btnProfileAvatar');
      const img = document.getElementById('topbarAvatarImg');
      const fb = document.getElementById('topbarAvatarFallback');
      if(btn) btn.style.background = prof.photo ? 'transparent' : (prof.color || '#39b8ff');
      if(img){
        if(prof.photo){ img.src = prof.photo; img.style.display='block'; }
        else { img.removeAttribute('src'); img.style.display='none'; }
      }
      if(fb){ fb.style.display = prof.photo ? 'none' : 'flex'; fb.textContent = (typeof getInitials==='function' ? getInitials(prof.name||'') : '?'); }
      if(btn) btn.title = prof.name ? ('Perfil: ' + prof.name) : 'Meu perfil';
      const hero = document.getElementById('heroAvatar');
      if(hero){
        if(prof.photo){ hero.style.backgroundImage = "url('" + prof.photo + "')"; hero.style.backgroundSize='cover'; hero.style.backgroundPosition='center'; hero.textContent=''; }
        else { hero.style.backgroundImage=''; hero.style.background = prof.color || '#39b8ff'; hero.textContent = (typeof getInitials==='function' ? getInitials(prof.name||'') : '?'); }
      }
    }catch(e){ console.warn('updateProfileUI', e); }
  }

  function maybeShowProfileOnboarding(){
    const s = db.settings || {};
    const name = String(s.userName||'').trim();
    const done = !!s.profileDone;
    if(done && name) return;
    openProfileModal(true);
  }

  function openProfileModal(isOnboarding=false){
    const s = db.settings || {};
    const name = s.userName || '';
    const color = s.userColor || (typeof pickProfileColor==='function'?pickProfileColor(name||'Tecnico'):'#39b8ff');
    const photo = s.userPhoto || '';
    openModal({
      title: isOnboarding ? 'Bem-vindo ao Victor Refrigerações' : 'Meu perfil',
      subtitle: isOnboarding ? 'Para começar, informe seu nome. A foto é opcional — se não tiver, mostramos suas iniciais.' : 'Atualize seu nome, cor e foto.',
      content: `
        <div class="form-grid">
          <div class="field full" style="display:flex;gap:14px;align-items:center;">
            <div id="profileModalPreview" style="width:72px;height:72px;border-radius:22px;flex:0 0 72px;border:1px solid #2a3c50;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:24px;color:#08131d;background:${photo?`url('${esc(photo)}') center/cover no-repeat`:esc(color)}">${photo?'':escapeHtml(typeof getInitials==='function'?getInitials(name):'?')}</div>
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:16px;margin-bottom:4px">${escapeHtml(name || 'Seu nome')}</div>
              <div class="hint" style="margin:0">Essa identificação aparece no app e pode ser usada nos orçamentos/atendimentos.</div>
            </div>
          </div>
          <div class="field full"><label>Seu nome *</label><input class="input" id="pmName" value="${esc(name)}" placeholder="Ex.: Felipe"></div>
          <div class="field"><label>Cor do avatar</label><input class="input" id="pmColor" type="color" value="${esc(color)}" style="padding:6px;height:48px"></div>
          <div class="field"><label>Foto (opcional)</label><input class="input" id="pmPhoto" type="file" accept="image/*"></div>
          <div class="field full"><div class="row" style="gap:8px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" type="button" id="pmRemovePhoto"><i data-lucide="trash-2"></i>Remover foto</button>
            <span class="hint" style="margin:0">Se não escolher foto, serão usadas as iniciais (ex.: Felipe = FE).</span>
          </div></div>
        </div>`,
      footer: `
        ${isOnboarding ? '<button class="btn btn-ghost" id="pmSkip">Agora não</button>' : '<button class="btn btn-ghost" id="pmCancel">Cancelar</button>'}
        <button class="btn btn-primary" id="pmSave"><i data-lucide="save"></i>Salvar perfil</button>`
    });
    const prev = () => {
      const n = (document.getElementById('pmName')?.value||'').trim();
      const c = document.getElementById('pmColor')?.value || '#39b8ff';
      const pv = document.getElementById('profileModalPreview');
      const photoNow = db.settings.__tempProfilePhoto !== undefined ? db.settings.__tempProfilePhoto : db.settings.userPhoto;
      if(pv){
        if(photoNow){ pv.style.backgroundImage = `url('${photoNow}')`; pv.style.backgroundSize='cover'; pv.style.backgroundPosition='center'; pv.textContent=''; }
        else { pv.style.backgroundImage=''; pv.style.background=c; pv.textContent=(typeof getInitials==='function'?getInitials(n):'?'); }
      }
    };
    db.settings.__tempProfilePhoto = photo || '';
    document.getElementById('pmName')?.addEventListener('input', prev);
    document.getElementById('pmColor')?.addEventListener('input', prev);
    document.getElementById('pmPhoto')?.addEventListener('change', async (e)=>{
      const f = e.target.files && e.target.files[0]; if(!f) return;
      try{ db.settings.__tempProfilePhoto = await compressImageFile(f, 512, 0.82); prev(); showToast('Foto carregada.', 'success'); }
      catch(err){ console.error(err); showToast('Não foi possível carregar a foto.', 'error'); }
      e.target.value='';
    });
    document.getElementById('pmRemovePhoto')?.addEventListener('click', ()=>{ db.settings.__tempProfilePhoto=''; prev(); });
    const cancel = document.getElementById('pmCancel') || document.getElementById('pmSkip');
    if(cancel) cancel.onclick = () => { delete db.settings.__tempProfilePhoto; closeModal(); };
    document.getElementById('pmSave').onclick = () => {
      const n = (document.getElementById('pmName')?.value||'').trim();
      const c = document.getElementById('pmColor')?.value || '#39b8ff';
      if(!n){ showToast('Informe seu nome.', 'error'); return; }
      db.settings.userName = n;
      db.settings.userColor = c;
      db.settings.userPhoto = db.settings.__tempProfilePhoto || '';
      db.settings.profileDone = true;
      delete db.settings.__tempProfilePhoto;
      saveDB();
      closeModal();
      renderHome();
      renderSettings();
      updateProfileUI();
      showToast('Perfil salvo.', 'success');
    };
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


  /* ---------- Technicians ---------- */
  function renderTechniciansPanel(){
    const el = document.getElementById('techniciansList');
    if(!el) return;
    const list = Array.isArray(db.technicians) ? db.technicians : [];
    if(!list.length){
      el.innerHTML = `<div class="empty" style="padding:18px 10px"><div class="empty-icon"><i data-lucide="users"></i></div><div class="empty-title">Nenhum técnico cadastrado</div><div class="empty-text">Cadastre técnicos para identificar quem fez o atendimento e organizar a equipe.</div></div>`;
      refreshIcons(); return;
    }
    el.innerHTML = list.map(t => {
      const ini = escapeHtml((typeof getInitials==='function'?getInitials(t.name):'?'));
      const color = esc(t.color || '#39b8ff');
      const photo = t.photo ? `style="background-image:url('${esc(t.photo)}');background-size:cover;background-position:center"` : `style="background:${color};color:#08131d"`;
      return `<div class="list-item">
        <div class="li-icon" ${photo}>${t.photo?'':ini}</div>
        <div class="li-body">
          <div class="li-title">${escapeHtml(t.name||'Técnico')}</div>
          <div class="li-sub">${escapeHtml(t.phone||'Sem telefone')} ${t.role?('• '+escapeHtml(t.role)) : ''}</div>
        </div>
        <div class="li-meta" style="gap:6px">
          <button class="mini-btn" onclick="openTechnicianModal('${t.id}')" title="Editar"><i data-lucide="pencil"></i></button>
          <button class="mini-btn" onclick="sendTechnicianLocation('${t.id}')" title="Copiar/Enviar local"><i data-lucide="map-pin"></i></button>
          <button class="mini-btn" onclick="deleteTechnician('${t.id}')" title="Excluir"><i data-lucide="trash-2"></i></button>
        </div>
      </div>`;
    }).join('');
    refreshIcons();
  }

  function openTechnicianModal(id=null){
    const t = id ? (db.technicians||[]).find(x=>x.id===id) : null;
    const isEdit = !!t;
    const color = t?.color || (typeof pickProfileColor==='function'?pickProfileColor(t?.name||'Tecnico'):'#39b8ff');
    openModal({
      title: isEdit ? 'Editar técnico' : 'Novo técnico',
      subtitle: 'Defina nome, cor e foto (opcional). As iniciais aparecem quando não houver foto.',
      content: `
        <div class="form-grid">
          <div class="field full"><label>Nome *</label><input class="input" id="fTechName" value="${esc(t?.name||'')}" placeholder="Ex.: Felipe"></div>
          <div class="field"><label>Telefone / WhatsApp</label><input class="input" id="fTechPhone" value="${esc(t?.phone||'')}" placeholder="(11) 99999-9999"></div>
          <div class="field"><label>Função</label><input class="input" id="fTechRole" value="${esc(t?.role||'Técnico')}" placeholder="Técnico"></div>
          <div class="field"><label>Cor</label><input class="input" id="fTechColor" type="color" value="${esc(color)}" style="padding:6px;height:48px"></div>
          <div class="field"><label>Foto (opcional)</label><input class="input" id="fTechPhoto" type="file" accept="image/*"></div>
          <div class="field full"><div class="hint" id="fTechPhotoHint">${t?.photo ? 'Foto salva (se enviar outra, substitui).' : 'Sem foto: serão usadas as iniciais.'}</div></div>
        </div>`,
      footer: `${isEdit?'<button class="btn btn-danger" id="btnDelTech"><i data-lucide="trash-2"></i>Excluir</button>':''}<div style="flex:1"></div><button class="btn btn-ghost" id="btnCancelTech">Cancelar</button><button class="btn btn-primary" id="btnSaveTech"><i data-lucide="save"></i>Salvar</button>`
    });
    let photoData = t?.photo || '';
    document.getElementById('fTechPhoto')?.addEventListener('change', async (e)=>{
      const f=e.target.files && e.target.files[0]; if(!f) return;
      try{ photoData = await compressImageFile(f,512,0.82); const h=document.getElementById('fTechPhotoHint'); if(h) h.textContent='Nova foto carregada.'; showToast('Foto carregada.','success'); }catch(err){ showToast('Não foi possível carregar a foto.','error'); }
      e.target.value='';
    });
    document.getElementById('btnCancelTech').onclick = closeModal;
    if(isEdit) document.getElementById('btnDelTech').onclick = ()=>{ closeModal(); deleteTechnician(t.id); };
    document.getElementById('btnSaveTech').onclick = () => {
      const name = (document.getElementById('fTechName')?.value||'').trim();
      if(!name){ showToast('Informe o nome do técnico.', 'error'); return; }
      const payload = {
        name,
        phone: (document.getElementById('fTechPhone')?.value||'').trim(),
        role: (document.getElementById('fTechRole')?.value||'').trim() || 'Técnico',
        color: document.getElementById('fTechColor')?.value || (typeof pickProfileColor==='function'?pickProfileColor(name):'#39b8ff'),
        photo: photoData,
        updatedAt: nowISO()
      };
      if(isEdit) Object.assign(t, payload);
      else { db.technicians = Array.isArray(db.technicians)?db.technicians:[]; db.technicians.push({id:uid(), createdAt: nowISO(), ...payload}); }
      saveDB(); closeModal(); renderTechniciansPanel(); renderSettings(); showToast(isEdit?'Técnico atualizado.':'Técnico cadastrado.','success');
    };
  }

  function deleteTechnician(id){
    if(!confirmDialog('Excluir este técnico?')) return;
    db.technicians = (db.technicians||[]).filter(t=>t.id!==id);
    saveDB(); renderTechniciansPanel(); showToast('Técnico excluído.', 'success');
  }

  async function sendTechnicianLocation(id){
    const t = (db.technicians||[]).find(x=>x.id===id);
    if(!t) return;
    try{
      const pos = await getCurrentPosition();
      const link = `https://www.google.com/maps?q=${pos.lat},${pos.lng}`;
      const msg = `Localização atual (${db.settings?.userName||'Técnico'}): ${link}`;
      try { await navigator.clipboard.writeText(link); } catch(_) {}
      if(db.settings?.baileysEnabled && db.settings?.baileysApiUrl && t.phone){
        const ok = await sendWhatsAppMessage(t.phone, msg);
        showToast(ok ? 'Localização enviada pelo WhatsApp.' : 'Link copiado. Configure/teste a API Baileys para envio automático.', ok?'success':'warning');
      } else {
        showToast('Link da localização copiado. Cole no WhatsApp do técnico.', 'success');
      }
    }catch(e){ console.error(e); showToast('Não foi possível obter sua localização.', 'error'); }
  }

  /* ---------- Shared locations (WhatsApp/Baileys/manual) ---------- */
  function renderSharedLocationsPanel(){
    const el = document.getElementById('sharedLocationsList');
    if(!el) return;
    cleanupSharedLocations();
    const list = (db.sharedLocations||[]).slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
    if(!list.length){
      el.innerHTML = `<div class="empty" style="padding:16px 10px"><div class="empty-icon"><i data-lucide="map-pin"></i></div><div class="empty-title">Nenhuma localização recebida</div><div class="empty-text">Quando chegar uma localização pelo WhatsApp (Baileys) ou manualmente, ela aparece aqui por 48h.</div></div>`;
      refreshIcons(); return;
    }
    el.innerHTML = list.map(l => {
      const exp = l.expiresAt ? new Date(l.expiresAt) : null;
      const minsLeft = exp ? Math.max(0, Math.round((exp.getTime()-Date.now())/60000)) : null;
      const leftLabel = minsLeft==null ? '' : (minsLeft >= 60 ? `${Math.floor(minsLeft/60)}h ${minsLeft%60}min` : `${minsLeft} min`);
      const coords = (Number.isFinite(Number(l.lat)) && Number.isFinite(Number(l.lng))) ? `${Number(l.lat).toFixed(5)}, ${Number(l.lng).toFixed(5)}` : (l.address||'');
      return `<div class="list-item">
        <div class="li-icon cyan"><i data-lucide="map-pin"></i></div>
        <div class="li-body">
          <div class="li-title">${escapeHtml(l.label || l.from || 'Localização compartilhada')}</div>
          <div class="li-sub">${escapeHtml(coords || 'Sem coordenadas')} ${l.from?('• '+escapeHtml(l.from)) : ''}</div>
          <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">
            <span class="pill gray">expira em ${escapeHtml(leftLabel||'48h')}</span>
            <span class="pill blue">${escapeHtml(l.source||'manual')}</span>
          </div>
        </div>
        <div class="li-meta" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">
          <button class="mini-btn" onclick="openSharedLocation('${l.id}')" title="Abrir no mapa"><i data-lucide="navigation"></i></button>
          <button class="mini-btn" onclick="removeSharedLocation('${l.id}')" title="Remover"><i data-lucide="x"></i></button>
        </div>
      </div>`;
    }).join('');
    refreshIcons();
  }

  function renderSharedLocationsIfVisible(){
    const el = document.getElementById('sharedLocationsList');
    if(el) renderSharedLocationsPanel();
  }

  function saveSharedLocationManual(){
    const label = (document.getElementById('sharedLocLabel')?.value || '').trim();
    const raw = (document.getElementById('sharedLocInput')?.value || '').trim();
    if(!raw){ showToast('Cole um link/coordenada ou endereço.', 'error'); return; }
    const parsed = (typeof parseLocationInput==='function') ? parseLocationInput(raw) : null;
    const item = {
      label: label || parsed?.label || 'Local compartilhado',
      address: parsed?.address || raw,
      lat: Number.isFinite(Number(parsed?.lat)) ? Number(parsed.lat) : null,
      lng: Number.isFinite(Number(parsed?.lng)) ? Number(parsed.lng) : null,
      source: 'manual',
      from: label || '',
      createdAt: nowISO(),
      expiresAt: new Date(Date.now()+48*3600*1000).toISOString()
    };
    addSharedLocation(item);
    const a=document.getElementById('sharedLocLabel'); if(a) a.value='';
    const b=document.getElementById('sharedLocInput'); if(b) b.value='';
    renderSharedLocationsPanel();
    showToast('Localização salva por 48h.', 'success');
  }

  function openSharedLocation(id){
    const l = (db.sharedLocations||[]).find(x=>x.id===id);
    if(!l) return;
    if(Number.isFinite(Number(l.lat)) && Number.isFinite(Number(l.lng))){
      showScreen('route');
      setTimeout(()=>{ applyLocationToRoute({lat:Number(l.lat), lng:Number(l.lng), label:l.label || l.address || 'Local compartilhado'}, false); }, 150);
    } else if(l.address){
      showScreen('route');
      setTimeout(()=>{ const m=document.getElementById('routeDestinationManual'); if(m) m.value=l.address; showToast('Endereço preenchido. Calcule a rota.', 'success'); }, 150);
    }
  }

  function removeSharedLocation(id){
    db.sharedLocations = (db.sharedLocations||[]).filter(x=>x.id!==id);
    saveDB(); renderSharedLocationsPanel();
  }

  async function copyMyLocationLink(){
    try{
      const pos = await getCurrentPosition();
      const link = `https://www.google.com/maps?q=${pos.lat},${pos.lng}`;
      try { await navigator.clipboard.writeText(link); showToast('Link da sua localização copiado.', 'success'); }
      catch(_){ prompt('Copie o link:', link); }
    }catch(e){ showToast('Não foi possível obter sua localização.', 'error'); }
  }

  /* ---------- Supabase / Baileys integration scaffolding ---------- */
  function saveIntegrationsFromSettings(){
    db.settings.supabaseUrl = (document.getElementById('supabaseUrl')?.value||'').trim().replace(/\/$/, '');
    db.settings.supabaseAnonKey = (document.getElementById('supabaseAnonKey')?.value||'').trim();
    db.settings.supabaseEnabled = !!document.getElementById('supabaseEnabled')?.checked;
    db.settings.baileysApiUrl = (document.getElementById('baileysApiUrl')?.value||'').trim().replace(/\/$/, '');
    db.settings.baileysApiToken = (document.getElementById('baileysApiToken')?.value||'').trim();
    db.settings.baileysEnabled = !!document.getElementById('baileysEnabled')?.checked;
    saveDB();
    showToast('Integrações salvas.', 'success');
  }

  function supabaseHeaders(){
    const key = db.settings?.supabaseAnonKey || '';
    return { 'apikey': key, 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' };
  }
  function supabaseReady(){
    return !!(db.settings?.supabaseEnabled && db.settings?.supabaseUrl && db.settings?.supabaseAnonKey);
  }

  async function supabaseUpsert(table, rows){
    if(!supabaseReady()) throw new Error('Supabase não configurado.');
    const url = `${db.settings.supabaseUrl}/rest/v1/${encodeURIComponent(table)}?on_conflict=id`;
    const res = await fetch(url, { method:'POST', headers: { ...supabaseHeaders(), 'Prefer':'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) });
    if(!res.ok){ const t = await res.text().catch(()=> ''); throw new Error(`Supabase ${table}: ${res.status} ${t.slice(0,160)}`); }
    return true;
  }
  async function supabaseSelect(table){
    if(!supabaseReady()) throw new Error('Supabase não configurado.');
    const url = `${db.settings.supabaseUrl}/rest/v1/${encodeURIComponent(table)}?select=*`;
    const res = await fetch(url, { headers: supabaseHeaders() });
    if(!res.ok){ const t = await res.text().catch(()=> ''); throw new Error(`Supabase ${table}: ${res.status} ${t.slice(0,160)}`); }
    return await res.json();
  }

  function mergeById(localArr, remoteArr){
    const map = new Map();
    (Array.isArray(localArr)?localArr:[]).forEach(it=>{ if(it && it.id) map.set(it.id, {...it}); });
    (Array.isArray(remoteArr)?remoteArr:[]).forEach(it=>{
      if(!it || !it.id) return;
      const cur = map.get(it.id);
      if(!cur) { map.set(it.id, {...it}); return; }
      const lu = new Date(cur.updatedAt || cur.createdAt || 0).getTime();
      const ru = new Date(it.updatedAt || it.createdAt || 0).getTime();
      map.set(it.id, ru >= lu ? Object.assign({}, cur, it) : Object.assign({}, it, cur));
    });
    return Array.from(map.values());
  }

  async function maybeSyncSupabase(manual){
    if(!supabaseReady()) { if(manual) showToast('Configure Supabase URL + chave anon e ative a sincronização.', 'error'); return; }
    try{
      if(manual) showToast('Sincronizando com Supabase...', 'success');
      const clients = (db.clients||[]).map(c => ({...c, updatedAt: c.updatedAt || c.createdAt || nowISO()}));
      if(clients.length) await supabaseUpsert('clients', clients);
      for(const [table, rows] of [['technicians', db.technicians||[]], ['budgets', db.budgets||[]], ['services', db.services||[]], ['agenda', db.agenda||[]]]){
        if(Array.isArray(rows) && rows.length){ try { await supabaseUpsert(table, rows); } catch(e){ console.warn('sync table', table, e); } }
      }
      db.settings.lastSupabaseSyncAt = nowISO();
      saveDB();
      if(manual) showToast('Sincronização enviada ao Supabase.', 'success');
    }catch(e){ console.error(e); if(manual) showToast('Falha ao sincronizar: ' + (e.message||e), 'error'); }
  }

  async function pullSupabase(manual){
    if(!supabaseReady()) { if(manual) showToast('Configure Supabase URL + chave anon e ative a sincronização.', 'error'); return; }
    try{
      if(manual) showToast('Baixando dados do Supabase...', 'success');
      const remoteClients = await supabaseSelect('clients');
      if(Array.isArray(remoteClients)){
        db.clients = mergeById(db.clients, remoteClients).map(c => ({...c, equipments: Array.isArray(c.equipments)?c.equipments:[] }));
      }
      try { const t = await supabaseSelect('technicians'); if(Array.isArray(t)) db.technicians = mergeById(db.technicians, t); } catch(e){}
      try { const b = await supabaseSelect('budgets'); if(Array.isArray(b)) db.budgets = mergeById(db.budgets, b); } catch(e){}
      try { const sv = await supabaseSelect('services'); if(Array.isArray(sv)) db.services = mergeById(db.services, sv); } catch(e){}
      try { const a = await supabaseSelect('agenda'); if(Array.isArray(a)) db.agenda = mergeById(db.agenda, a); } catch(e){}
      db.settings.lastSupabasePullAt = nowISO();
      saveDB();
      render();
      renderSettings();
      if(manual) showToast('Dados baixados/mesclados do Supabase.', 'success');
    }catch(e){ console.error(e); if(manual) showToast('Falha ao baixar do Supabase: ' + (e.message||e), 'error'); }
  }

  async function sendWhatsAppMessage(phone, message){
    if(!db.settings?.baileysEnabled || !db.settings?.baileysApiUrl) return false;
    const base = db.settings.baileysApiUrl.replace(/\/$/,'');
    const token = db.settings.baileysApiToken || '';
    const endpoints = [
      { url: `${base}/message/sendText`, body: { number: phoneDigits(phone), text: message } },
      { url: `${base}/send-message`, body: { phone: phoneDigits(phone), message } }
    ];
    for(const ep of endpoints){
      try{
        const res = await fetch(ep.url, { method:'POST', headers: { 'Content-Type':'application/json', ...(token?{'Authorization':`Bearer ${token}`,'apikey':token}:{}) }, body: JSON.stringify(ep.body) });
        if(res.ok) return true;
      }catch(e){ /* try next */ }
    }
    return false;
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



