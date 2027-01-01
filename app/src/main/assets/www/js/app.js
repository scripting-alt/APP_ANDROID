  /* ---------- Modals / CRUD ---------- */

  function openClientModal(clientId=null){

    const c = clientId ? getClient(clientId) : null;

    const isEdit = !!c;

    openModal({

      title: isEdit ? 'Editar cliente' : 'Novo cliente',

      subtitle: isEdit ? 'Atualize os dados do cliente. Localização é opcional.' : 'Cadastre o cliente. A localização é opcional e pode ser preenchida depois.',

      wide: true,

      content: `

        <div class="form-grid">

          <div class="field full"><label>Nome *</label><input class="input" id="fClientName" value="${esc(c?.name)}" placeholder="Nome do cliente"></div>

          <div class="field"><label>Telefone / WhatsApp</label><input class="input" id="fClientPhone" value="${esc(c?.phone)}" placeholder="(11) 99999-9999"></div>

          <div class="field"><label>Data de cadastro</label><input class="input" id="fClientCreatedAt" type="date" value="${esc((c?.createdAt || todayISO()).slice(0,10))}"></div>

          <div class="field full"><label>Endereço / referência</label><input class="input" id="fClientAddress" value="${esc(c?.address)}" placeholder="Rua, número, bairro (opcional)"></div>

          <div class="field"><label>Cidade / UF</label><input class="input" id="fClientCity" value="${esc(c?.city || db.settings.defaultCity || db.settings.baseCity || '')}" placeholder="São Paulo - SP"></div>

          <div class="field"><label>Localização (opcional)</label>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-sm" type="button" id="btnUseMyLocationClient"><i data-lucide="locate-fixed"></i>Usar minha localização</button>
              <button class="btn btn-ghost btn-sm" type="button" id="btnGeocodeClient"><i data-lucide="map-pin"></i>Buscar pelo endereço</button>
              <button class="btn btn-ghost btn-sm" type="button" id="btnClearClientCoords"><i data-lucide="x"></i>Limpar</button>
            </div>
            <div class="hint" id="clientCoordsHint">${(c && hasCoords(c)) ? `GPS salvo: ${Number(c.lat).toFixed(5)}, ${Number(c.lng).toFixed(5)}` : 'Sem GPS salvo. Você pode cadastrar só com nome/telefone e definir a localização depois.'}</div>
          </div>

          <input type="hidden" id="fClientLat" value="${c?.lat ?? ''}">
          <input type="hidden" id="fClientLng" value="${c?.lng ?? ''}">

          <div class="field full"><label>Observações</label><textarea class="input" id="fClientNotes" placeholder="Observações sobre o cliente, acesso, preferência de horário etc.">${esc(c?.notes)}</textarea></div>

        </div>`,

      footer: `

        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteClientModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}

        <div style="flex:1"></div>

        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>

        <button class="btn btn-primary" id="btnSaveClient"><i data-lucide="save"></i>Salvar cliente</button>`

    });



    document.getElementById('btnCancelModal').onclick = closeModal;

    if(isEdit) document.getElementById('btnDeleteClientModal').onclick = () => { closeModal(); deleteClient(c.id); };

    const setClientCoordsHint = () => {
      const lat = safeNum(val('fClientLat'));
      const lng = safeNum(val('fClientLng'));
      const hint = document.getElementById('clientCoordsHint');
      if(hint) hint.textContent = (lat!=null && lng!=null) ? `GPS salvo: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : 'Sem GPS salvo. Você pode cadastrar só com nome/telefone e definir a localização depois.';
    };
    const btnGeo = document.getElementById('btnGeocodeClient');
    btnGeo.onclick = async () => {
      const address = [val('fClientAddress'), val('fClientCity')].filter(Boolean).join(', ');
      if(!address.trim()){ showToast('Preencha endereço e cidade para buscar coordenadas.', 'error'); return; }
      try{
        btnGeo.disabled = true; btnGeo.innerHTML = '<i data-lucide="loader-circle"></i>Buscando...'; refreshIcons();
        const geo = await geocodeAddress(address);
        document.getElementById('fClientLat').value = geo.lat.toFixed(6);
        document.getElementById('fClientLng').value = geo.lng.toFixed(6);
        setClientCoordsHint();
        showToast('Coordenadas encontradas.', 'success');
      }catch(err){ showToast(err.message || 'Falha ao buscar coordenadas.', 'error'); }
      finally{ btnGeo.disabled = false; btnGeo.innerHTML = '<i data-lucide="map-pin"></i>Buscar pelo endereço'; refreshIcons(); }
    };
    const btnLoc = document.getElementById('btnUseMyLocationClient');
    btnLoc.onclick = async () => {
      try{
        btnLoc.disabled = true; btnLoc.innerHTML = '<i data-lucide="loader-circle"></i>Obtendo...'; refreshIcons();
        const pos = await getCurrentPosition();
        document.getElementById('fClientLat').value = pos.lat.toFixed(6);
        document.getElementById('fClientLng').value = pos.lng.toFixed(6);
        setClientCoordsHint();
        showToast('Localização atual aplicada.', 'success');
      }catch(err){ showToast(err.message || 'Não foi possível obter localização.', 'error'); }
      finally{ btnLoc.disabled = false; btnLoc.innerHTML = '<i data-lucide="locate-fixed"></i>Usar minha localização'; refreshIcons(); }
    };
    const btnClearCoords = document.getElementById('btnClearClientCoords');
    if(btnClearCoords) btnClearCoords.onclick = () => {
      const lat=document.getElementById('fClientLat'); const lng=document.getElementById('fClientLng');
      if(lat) lat.value=''; if(lng) lng.value=''; setClientCoordsHint();
      showToast('Localização removida deste cliente.', 'success');
    };

    document.getElementById('btnSaveClient').onclick = () => {

      const name = val('fClientName').trim();

      if(!name){ showToast('Informe o nome do cliente.', 'error'); return; }

      const payload = {

        name,

        phone: val('fClientPhone').trim(),

        doc: (c && c.doc) ? c.doc : '',

        address: val('fClientAddress').trim(),

        city: val('fClientCity').trim(),

        lat: safeNum(val('fClientLat').trim()),

        lng: safeNum(val('fClientLng').trim()),

        notes: val('fClientNotes').trim(),

        createdAt: val('fClientCreatedAt') || todayISO()

      };

      if(isEdit){ Object.assign(c, payload); }

      else { db.clients.push({ id: uid(), equipments: [], ...payload }); }

      saveDB();

      closeModal();

      render();

      if(isEdit) openClientDetail(c.id);

      showToast(isEdit ? 'Cliente atualizado.' : 'Cliente cadastrado.', 'success');

    };

  }



  function deleteClient(id){

    const c = getClient(id); if(!c) return;

    if(!confirmDialog(`Excluir o cliente "${c.name}"? Os serviços, notas, agenda e orçamentos vinculados também serão removidos.`)) return;

    db.clients = db.clients.filter(x => x.id !== id);

    db.services = db.services.filter(x => x.clientId !== id);

    db.notes = db.notes.filter(x => x.clientId !== id);

    db.agenda = db.agenda.filter(x => x.clientId !== id);

    db.budgets = db.budgets.filter(x => x.clientId !== id);

    saveDB();

    if(currentClientId === id) currentClientId = null;

    showScreen('clients');

    render();

    showToast('Cliente excluído.', 'success');

  }



  function openEquipmentModal(clientId, equipmentId=null){

    const client = getClient(clientId);

    if(!client){ showToast('Cliente não encontrado.', 'error'); return; }

    const eq = equipmentId ? (client.equipments||[]).find(e=>e.id===equipmentId) : null;

    const isEdit = !!eq;

    openModal({

      title: isEdit ? 'Editar equipamento' : 'Novo equipamento',

      subtitle: `${client.name} • Cadastre os dados do aparelho para histórico e manutenção.`,

      content: `

        <div class="form-grid">

          <div class="field"><label>Marca</label><input class="input" id="fEqBrand" value="${esc(eq?.brand)}" placeholder="Ex.: LG"></div>

          <div class="field"><label>Modelo</label><input class="input" id="fEqModel" value="${esc(eq?.model)}" placeholder="Ex.: S4-W12JA31A"></div>

          <div class="field"><label>BTUs</label><input class="input" id="fEqBtus" type="number" value="${esc(eq?.btus ?? '')}" placeholder="12000"></div>

          <div class="field"><label>Tipo</label>

            <select class="input" id="fEqType">

              ${['','Split Hi-Wall','Split Inverter','Multi Split','Cassete','Piso-teto','Janela','Portátil','Outro'].map(t=>`<option value="${t}" ${eq?.type===t?'selected':''}>${t || 'Selecionar...'}</option>`).join('')}

            </select>

          </div>

          <div class="field"><label>Número de série</label><input class="input" id="fEqSerial" value="${esc(eq?.serial)}" placeholder="Opcional"></div>

          <div class="field"><label>Local de instalação</label><input class="input" id="fEqLocation" value="${esc(eq?.location)}" placeholder="Sala, quarto, escritório..."></div>

          <div class="field"><label>Data de instalação</label><input class="input" id="fEqInstallDate" type="date" value="${esc(eq?.installDate || '')}"></div>

          <div class="field"><label>Garantia até</label><input class="input" id="fEqWarranty" type="date" value="${esc(eq?.warranty || '')}"></div>

          <div class="field full"><label>Observações técnicas</label><textarea class="input" id="fEqNotes" placeholder="Capacidade, gás, acesso, particularidades...">${esc(eq?.notes)}</textarea></div>

        </div>`,

      footer: `

        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteEqModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}

        <div style="flex:1"></div>

        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>

        <button class="btn btn-primary" id="btnSaveEq"><i data-lucide="save"></i>Salvar equipamento</button>`

    });

    document.getElementById('btnCancelModal').onclick = closeModal;

    if(isEdit) document.getElementById('btnDeleteEqModal').onclick = () => { closeModal(); deleteEquipment(client.id, eq.id); };

    document.getElementById('btnSaveEq').onclick = () => {

      const brand = val('fEqBrand').trim();

      const model = val('fEqModel').trim();

      if(!brand && !model){ showToast('Informe ao menos marca ou modelo.', 'error'); return; }

      const payload = {

        brand, model,

        btus: safeNum(val('fEqBtus')),

        type: val('fEqType'),

        serial: val('fEqSerial').trim(),

        location: val('fEqLocation').trim(),

        installDate: val('fEqInstallDate') || null,

        warranty: val('fEqWarranty') || null,

        notes: val('fEqNotes').trim()

      };

      if(isEdit) Object.assign(eq, payload);

      else { client.equipments = client.equipments || []; client.equipments.push({ id: uid(), ...payload }); }

      saveDB(); closeModal(); render(); openClientDetail(client.id); showToast(isEdit ? 'Equipamento atualizado.' : 'Equipamento adicionado.', 'success');

    };

  }



  function deleteEquipment(clientId, eqId){

    const client = getClient(clientId); if(!client) return;

    const eq = (client.equipments||[]).find(e=>e.id===eqId);

    if(!confirmDialog(`Excluir o equipamento "${eq ? (eq.brand+' '+eq.model).trim() : ''}"?`)) return;

    client.equipments = (client.equipments||[]).filter(e=>e.id!==eqId);

    db.services.forEach(s => { if(s.clientId===clientId && s.equipmentId===eqId) s.equipmentId=null; });

    saveDB(); render(); openClientDetail(clientId); showToast('Equipamento excluído.', 'success');

  }



  function nextServiceCode(){

    db._seq = Number(db._seq || 0) + 1;

    const code = 'OS-' + String(db._seq).padStart(4,'0');

    return code;

  }



  function openServiceModal(serviceId=null, presetClientId=null){

    const s = serviceId ? db.services.find(x=>x.id===serviceId) : null;

    const isEdit = !!s;

    const clientId = s?.clientId || presetClientId || (db.clients[0]?.id || '');

    const clientOptions = db.clients.map(c => `<option value="${c.id}" ${c.id===clientId?'selected':''}>${escapeHtml(c.name)}</option>`).join('');

    const getEquipOptions = (cid, selectedId='') => {

      const c = getClient(cid);

      const eqs = c?.equipments || [];

      return `<option value="">Sem equipamento vinculado</option>` + eqs.map(e => `<option value="${e.id}" ${e.id===selectedId?'selected':''}>${escapeHtml(equipmentShort(e))}</option>`).join('');

    };

    openModal({

      title: isEdit ? 'Editar serviço' : 'Novo serviço',

      subtitle: isEdit ? `Atualize a OS ${esc(s.code)}.` : 'Registre o atendimento com status, materiais, valor e fotos.',

      wide: true,

      content: `

        <div class="form-grid">

          <div class="field"><label>Cliente *</label><select class="input" id="fSvcClient">${clientOptions || '<option value="">Cadastre um cliente primeiro</option>'}</select></div>

          <div class="field"><label>Equipamento</label><select class="input" id="fSvcEquipment">${getEquipOptions(clientId, s?.equipmentId || '')}</select></div>

          <div class="field"><label>Tipo de serviço</label>

            <select class="input" id="fSvcType">

              ${['Instalação','Desinstalação','Higienização','Manutenção preventiva','Manutenção corretiva','Recarga de gás','Troca de peça','Desobstrução de dreno','Visita técnica','Outro'].map(t=>`<option ${s?.type===t?'selected':''}>${t}</option>`).join('')}

            </select>

          </div>

          <div class="field"><label>Status</label>

            <select class="input" id="fSvcStatus">

              ${['Pendente','Em andamento','Concluído'].map(t=>`<option ${ (s?.status||'Pendente')===t?'selected':''}>${t}</option>`).join('')}

            </select>

          </div>

          <div class="field"><label>Data</label><input class="input" id="fSvcDate" type="date" value="${esc((s?.date || todayISO()).slice(0,10))}"></div>

          <div class="field"><label>Valor (R$)</label><input class="input" id="fSvcValue" type="number" step="0.01" min="0" value="${esc(s?.value ?? '')}" placeholder="0,00"></div>

          <div class="field full"><label>Descrição do serviço</label><textarea class="input" id="fSvcDesc" placeholder="O que foi feito, diagnóstico, testes...">${esc(s?.description)}</textarea></div>

          <div class="field full"><label>Peças / materiais utilizados</label><textarea class="input" id="fSvcMaterials" placeholder="Ex.: Suporte, gás R410A, fita, dreno..." style="min-height:80px">${esc(s?.materials)}</textarea></div>

          <div class="field full"><label>Fotos (opcional)</label><input class="input" id="fSvcPhotos" type="file" accept="image/*" multiple>

            <div class="hint">As fotos são salvas localmente no navegador (LocalStorage). Use poucas imagens para não pesar o armazenamento.</div>

            <div id="svcPhotosPreview" class="thumbs" style="margin-top:10px">${(s?.photos||[]).map((src,idx)=>`<div class="thumb"><img src="${src}" alt="foto"><button type="button" onclick="removeServicePhoto('${s.id}', ${idx})">×</button></div>`).join('')}</div>

          </div>

          <div class="field full"><label>Observações internas</label><textarea class="input" id="fSvcNotes" placeholder="Observações para você/empresa..." style="min-height:80px">${esc(s?.notes)}</textarea></div>

        </div>`,

      footer: `

        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteSvcModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}

        <div style="flex:1"></div>

        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>

        <button class="btn btn-primary" id="btnSaveSvc"><i data-lucide="save"></i>Salvar serviço</button>`

    });



    const clientSel = document.getElementById('fSvcClient');

    const eqSel = document.getElementById('fSvcEquipment');

    clientSel.onchange = () => { eqSel.innerHTML = getEquipOptions(clientSel.value, ''); };

    document.getElementById('btnCancelModal').onclick = closeModal;

    if(isEdit) document.getElementById('btnDeleteSvcModal').onclick = () => { closeModal(); deleteService(s.id); };



    document.getElementById('btnSaveSvc').onclick = async () => {

      const clientIdVal = val('fSvcClient');

      if(!clientIdVal){ showToast('Selecione um cliente.', 'error'); return; }

      const photosInput = document.getElementById('fSvcPhotos');

      let photos = isEdit ? (s.photos || []).slice() : [];

      if(photosInput.files && photosInput.files.length){

        const newPhotos = await readFilesAsDataUrls(photosInput.files, 6 - photos.length);

        photos = photos.concat(newPhotos);

      }

      const payload = {

        clientId: clientIdVal,

        equipmentId: val('fSvcEquipment') || null,

        type: val('fSvcType'),

        status: val('fSvcStatus'),

        date: val('fSvcDate') || todayISO(),

        value: Number(val('fSvcValue') || 0),

        description: val('fSvcDesc').trim(),

        materials: val('fSvcMaterials').trim(),

        notes: val('fSvcNotes').trim(),

        photos

      };

      if(isEdit){ Object.assign(s, payload); }

      else { db.services.push({ id: uid(), code: nextServiceCode(), createdAt: nowISO(), ...payload }); }

      saveDB(); closeModal(); render();

      if(currentScreen === 'client-detail' && currentClientId) renderClientDetail();

      showToast(isEdit ? 'Serviço atualizado.' : 'Serviço registrado.', 'success');

    };

  }



  function removeServicePhoto(serviceId, index){

    const s = db.services.find(x=>x.id===serviceId); if(!s) return;

    s.photos = (s.photos||[]).filter((_,i)=>i!==index);

    saveDB();

    openServiceModal(serviceId);

    showToast('Foto removida.', 'success');

  }



  function readFileAsDataURL(file){
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  function loadImageForCompression(src){
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Falha ao carregar imagem'));
      img.src = src;
    });
  }

  async function compressImageFile(file, maxDim=1280, quality=0.7){
    // S? comprime imagens; se algo falhar, tenta o arquivo original.
    if(!file || !String(file.type || '').startsWith('image/')) {
      return await readFileAsDataURL(file);
    }
    try {
      const originalDataUrl = await readFileAsDataURL(file);
      if(!originalDataUrl) return null;

      // Se já for pequena, ainda assim recompacta para JPEG quando possível para economizar espaço.
      const img = await loadImageForCompression(originalDataUrl);
      const srcW = img.naturalWidth || img.width || 0;
      const srcH = img.naturalHeight || img.height || 0;
      if(!srcW || !srcH) return originalDataUrl;

      let targetW = srcW;
      let targetH = srcH;
      const maxSide = Math.max(srcW, srcH);
      if(maxSide > maxDim){
        const scale = maxDim / maxSide;
        targetW = Math.round(srcW * scale);
        targetH = Math.round(srcH * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, targetW);
      canvas.height = Math.max(1, targetH);
      const ctx = canvas.getContext('2d');
      if(!ctx) return originalDataUrl;

      // Fundo branco evita fundo preto ao converter PNG transparente para JPEG.
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let out = canvas.toDataURL('image/jpeg', quality);
      // Se a "compressão" ficou maior que o original (casos raros), usa o original.
      if(typeof originalDataUrl === 'string' && typeof out === 'string' && out.length > originalDataUrl.length * 1.1 && maxSide <= maxDim) {
        return originalDataUrl;
      }
      return out;
    } catch (e) {
      console.warn('Falha ao comprimir imagem, usando original.', e);
      try { return await readFileAsDataURL(file); } catch (_) { return null; }
    }
  }

  async function readFilesAsDataUrls(fileList, maxCount=4){

    const files = Array.from(fileList || []).slice(0, Math.max(0,maxCount));
    const results = [];
    for(const file of files){
      const dataUrl = await compressImageFile(file, 1280, 0.7);
      if(dataUrl) results.push(dataUrl);
    }
    return results;

  }



  function deleteService(id){

    const s = db.services.find(x=>x.id===id); if(!s) return;

    if(!confirmDialog('Excluir este serviço?')) return;

    db.services = db.services.filter(x=>x.id!==id);

    saveDB(); render();

    if(currentScreen==='client-detail' && currentClientId) renderClientDetail();

    showToast('Serviço excluído.', 'success');

  }



  function openNoteModal(noteId=null, presetClientId=null, preset={}){

    const n = noteId ? db.notes.find(x=>x.id===noteId) : null;

    const isEdit = !!n;

    const clientOptions = `<option value="">Sem vínculo</option>` + db.clients.map(c => `<option value="${c.id}" ${(n?.clientId||presetClientId||'')===c.id?'selected':''}>${escapeHtml(c.name)}</option>`).join('');

    openModal({

      title: isEdit ? 'Editar anotação' : 'Nova anotação',

      subtitle: 'Guarde observações técnicas, medições, senhas e lembretes.',

      content: `

        <div class="form-grid">

          <div class="field full"><label>Título *</label><input class="input" id="fNoteTitle" value="${esc(n?.title || preset.title || '')}" placeholder="Ex.: Medição sala - João"></div>

          <div class="field"><label>Categoria</label>

            <select class="input" id="fNoteCategory">

              ${['Medição','Cliente','Orçamento','Instalação','Manutenção','Garantia','Geral'].map(c=>`<option ${(n?.category||preset.category||'Geral')===c?'selected':''}>${c}</option>`).join('')}

            </select>

          </div>

          <div class="field"><label>Cliente vinculado</label><select class="input" id="fNoteClient">${clientOptions}</select></div>

          <div class="field full"><label>Conteúdo</label><textarea class="input" id="fNoteBody" style="min-height:180px" placeholder="Escreva sua anotação...">${esc(n?.body || preset.body || '')}</textarea></div>

          <div class="field full"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="fNoteFav" ${n?.favorite?'checked':''}> Marcar como favorita</label></div>

        </div>`,

      footer: `

        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteNoteModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}

        <div style="flex:1"></div>

        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>

        <button class="btn btn-primary" id="btnSaveNote"><i data-lucide="save"></i>Salvar anotação</button>`

    });

    document.getElementById('btnCancelModal').onclick = closeModal;

    if(isEdit) document.getElementById('btnDeleteNoteModal').onclick = () => { closeModal(); deleteNote(n.id); };

    document.getElementById('btnSaveNote').onclick = () => {

      const title = val('fNoteTitle').trim();

      if(!title){ showToast('Informe o título da anotação.', 'error'); return; }

      const payload = {

        title,

        category: val('fNoteCategory'),

        clientId: val('fNoteClient') || null,

        body: val('fNoteBody').trim(),

        favorite: checked('fNoteFav'),

        updatedAt: nowISO()

      };

      if(isEdit) Object.assign(n, payload);

      else db.notes.push({ id: uid(), createdAt: nowISO(), ...payload });

      saveDB(); closeModal(); render();

      if(currentScreen==='client-detail' && currentClientId) renderClientDetail();

      showToast(isEdit ? 'Anotação atualizada.' : 'Anotação criada.', 'success');

    };

  }

  function deleteNote(id){

    if(!confirmDialog('Excluir esta anotação?')) return;

    db.notes = db.notes.filter(n=>n.id!==id);

    saveDB(); render();

    if(currentScreen==='client-detail' && currentClientId) renderClientDetail();

    showToast('Anotação excluída.', 'success');

  }



  function openAgendaModal(agendaId=null, presetDate=null){

    const a = agendaId ? db.agenda.find(x=>x.id===agendaId) : null;

    const isEdit = !!a;

    const clientOptions = `<option value="">Sem cliente vinculado</option>` + db.clients.map(c => `<option value="${c.id}" ${a?.clientId===c.id?'selected':''}>${escapeHtml(c.name)}</option>`).join('');

    openModal({

      title: isEdit ? 'Editar compromisso' : 'Novo compromisso',

      subtitle: 'Agende instalações, manutenções, visitas ou retornos.',

      content: `

        <div class="form-grid">

          <div class="field full"><label>Título *</label><input class="input" id="fAgTitle" value="${esc(a?.title)}" placeholder="Ex.: Instalação 12.000 BTUs"></div>

          <div class="field"><label>Tipo</label><select class="input" id="fAgType">${['Instalação','Manutenção','Visita técnica','Retorno','Preventiva','Outro'].map(t=>`<option ${(a?.type||'Instalação')===t?'selected':''}>${t}</option>`).join('')}</select></div>

          <div class="field"><label>Status</label><select class="input" id="fAgStatus">${['Pendente','Confirmado','Concluído','Cancelado'].map(t=>`<option ${(a?.status||'Pendente')===t?'selected':''}>${t}</option>`).join('')}</select></div>

          <div class="field"><label>Data</label><input class="input" id="fAgDate" type="date" value="${esc((a?.date || presetDate || todayISO()).slice(0,10))}"></div>

          <div class="field"><label>Hora</label><input class="input" id="fAgTime" type="time" value="${esc(a?.time || '')}"></div>

          <div class="field full"><label>Cliente</label><select class="input" id="fAgClient">${clientOptions}</select></div>

          <div class="field full"><label>Local / endereço</label><input class="input" id="fAgLocation" value="${esc(a?.location || '')}" placeholder="Endereço do atendimento"></div>

          <div class="field full"><label>Observações</label><textarea class="input" id="fAgNotes" style="min-height:90px">${esc(a?.notes || '')}</textarea></div>

        </div>`,

      footer: `

        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteAgModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}

        <div style="flex:1"></div>

        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>

        <button class="btn btn-primary" id="btnSaveAg"><i data-lucide="save"></i>Salvar compromisso</button>`

    });

    document.getElementById('btnCancelModal').onclick = closeModal;

    if(isEdit) document.getElementById('btnDeleteAgModal').onclick = () => { closeModal(); deleteAgenda(a.id); };

    document.getElementById('fAgClient').addEventListener('change', (e) => {

      const c = getClient(e.target.value);

      if(c && !val('fAgLocation').trim()) document.getElementById('fAgLocation').value = [c.address,c.city].filter(Boolean).join(', ');

    });

    document.getElementById('btnSaveAg').onclick = () => {

      const title = val('fAgTitle').trim();

      if(!title){ showToast('Informe o título do compromisso.', 'error'); return; }

      const payload = {

        title,

        type: val('fAgType'),

        status: val('fAgStatus'),

        date: val('fAgDate') || todayISO(),

        time: val('fAgTime') || '',

        clientId: val('fAgClient') || null,

        location: val('fAgLocation').trim(),

        notes: val('fAgNotes').trim()

      };

      if(isEdit) Object.assign(a, payload); else db.agenda.push({ id: uid(), createdAt: nowISO(), ...payload });

      saveDB(); closeModal(); render(); showToast(isEdit ? 'Compromisso atualizado.' : 'Compromisso criado.', 'success');

    };

  }

  function deleteAgenda(id){

    if(!confirmDialog('Excluir este compromisso?')) return;

    db.agenda = db.agenda.filter(a=>a.id!==id);

    saveDB(); render(); showToast('Compromisso excluído.', 'success');

  }



  function openBudgetModal(budgetId=null, presetClientId=null){

    const b = budgetId ? db.budgets.find(x=>x.id===budgetId) : null;
    const isEdit = !!b;
    const tpl = getQuoteTemplate();
    const q = normalizeQuoteFromBudget(b || {});
    const clientOptions = `<option value="">Selecione...</option>` + db.clients.map(c => `<option value="${c.id}" ${(b?.clientId||presetClientId||'')===c.id?'selected':''}>${escapeHtml(c.name)}</option>`).join('');
    const itemQty = (key) => { const it = q.services.find(x=>x.key===key) || q.materials.find(x=>x.key===key); return it ? String(it.qty).replace('.', ',') : ''; };
    const itemPrice = (key, kind) => {
      const it = (kind==='S' ? q.services : q.materials).find(x=>x.key===key);
      if(it) return it.unitPrice;
      const def = kind==='S' ? quoteServiceByKey(key) : quoteMaterialByKey(key);
      return def.priceKey ? (kind==='S' ? tpl.servicePrices[def.priceKey] : tpl.materialPrices[def.priceKey]) : 0;
    };
    const itemDesc = (key, kind) => {
      const it = (kind==='S' ? q.services : q.materials).find(x=>x.key===key);
      return it ? (it.desc || '') : '';
    };

    const serviceRows = QUOTE_SERVICES.map(s => `
      <div class="quote-line" data-qline="S_${s.key}">
        <div class="quote-line-name">${escapeHtml(s.label)}<small>${escapeHtml(s.desc || s.unit)}</small></div>
        <input class="input" type="number" min="0" step="0.5" id="bqQ_S_${s.key}" data-qty="S_${s.key}" placeholder="0" value="${esc(itemQty(s.key))}" aria-label="Quantidade">
        <input class="input" type="number" min="0" step="0.01" id="bqP_S_${s.key}" data-price="S_${s.key}" value="${esc(itemPrice(s.key,'S'))}" aria-label="Preço unitário">
        <div class="quote-line-val" id="bqV_S_${s.key}" style="text-align:right;font-weight:700;font-size:12px">R$ 0,00</div>
        ${s.key==='outroServico' ? `<input type="hidden" id="bqD_S_${s.key}" value="${esc(itemDesc(s.key,'S'))}">` : ''}
      </div>`).join('');

    const materialRows = QUOTE_MATERIALS.map(m => `
      <div class="quote-line" data-qline="M_${m.key}">
        <div class="quote-line-name">${escapeHtml(m.label)}<small>${escapeHtml(m.unit)}</small></div>
        <input class="input" type="number" min="0" step="0.5" id="bqQ_M_${m.key}" data-qty="M_${m.key}" placeholder="0" value="${esc(itemQty(m.key))}" aria-label="Quantidade">
        <input class="input" type="number" min="0" step="0.01" id="bqP_M_${m.key}" data-price="M_${m.key}" value="${esc(itemPrice(m.key,'M'))}" aria-label="Preço unitário">
        <div class="quote-line-val" id="bqV_M_${m.key}" style="text-align:right;font-weight:700;font-size:12px">R$ 0,00</div>
        ${m.key==='outroMaterial' ? `<input type="hidden" id="bqD_M_${m.key}" value="${esc(itemDesc(m.key,'M'))}">` : ''}
      </div>`).join('');

    openModal({
      title: isEdit ? 'Editar orçamento' : 'Novo orçamento',
      subtitle: 'Modelo Victor Refrigerações — somente os itens com quantidade aparecem no PDF.',
      content: `
        <div class="form-grid">
          <div class="field"><label>Cliente *</label><select class="input" id="fBudClient">${clientOptions}</select></div>
          <div class="field"><label>Data</label><input class="input" id="fBudDate" type="date" value="${esc(q.date)}"></div>
          <div class="field"><label>Validade</label><input class="input" id="fBudValidity" type="date" value="${esc(q.validityDate)}"></div>
          <div class="field"><label>Nº do orçamento (opcional)</label><input class="input" id="fBudNumber" value="${esc(q.number)}" placeholder="Ex.: 001"></div>
          <div class="field full"><label>Descrição interna</label><input class="input" id="fBudDesc" value="${esc(b?.description || '')}" placeholder="Ex.: Instalação split quarto"></div>
        </div>

        <div class="quote-sec">
          <div class="quote-sec-head">SERVIÇOS — informe a quantidade e o preço unitário</div>
          <div class="quote-rows">
            <div class="quote-line quote-line-head"><span>Descrição</span><span style="text-align:right">Qtd.</span><span style="text-align:right">Unit. R$</span><span class="quote-line-val">Valor</span></div>
            ${serviceRows}
            <div class="field" style="padding:8px 0 2px;margin:0"><label>Descrição de "Outro serviço" (se usado)</label><input class="input" id="bqD_S_outroServico" value="${esc(itemDesc('outroServico','S'))}" placeholder="Ex.: Troca de tubulação"></div>
          </div>
        </div>

        <div class="quote-sec">
          <div class="quote-sec-head">MATERIAIS — informe a metragem / quantidade</div>
          <div class="quote-rows">
            <div class="quote-line quote-line-head"><span>Descrição</span><span style="text-align:right">Qtd.</span><span style="text-align:right">Unit. R$</span><span class="quote-line-val">Valor</span></div>
            ${materialRows}
            <div class="field" style="padding:8px 0 2px;margin:0"><label>Descrição de "Outro material" (se usado)</label><input class="input" id="bqD_M_outroMaterial" value="${esc(itemDesc('outroMaterial','M'))}" placeholder="Ex.: Fita isolante"></div>
          </div>
        </div>

        <div class="quote-total"><span>Subtotal serviços: <span id="bqSubServ">R$ 0,00</span> • Materiais: <span id="bqSubMat">R$ 0,00</span></span><b id="bqGrandTotal">R$ 0,00</b></div>

        <div class="quote-sec">
          <div class="quote-sec-head">APARELHO / AMBIENTE (opcional)</div>
          <div class="form-grid" style="padding:10px 12px 0">
            <div class="field"><label>Aparelho / BTUs</label><input class="input" id="fBudEquip" value="${esc(q.equip)}" placeholder="Ex.: Split 12.000 BTUs"></div>
            <div class="field"><label>Ambiente</label><input class="input" id="fBudAmbient" value="${esc(q.ambient)}" placeholder="Ex.: Quarto"></div>
            <div class="field"><label>Tipo</label><select class="input" id="fBudEquipType"><option value="">—</option>${QUOTE_EQUIP_TYPES.map(t=>`<option ${q.equipType===t?'selected':''}>${t}</option>`).join('')}</select></div>
            <div class="field"><label>Tensão</label><select class="input" id="fBudVoltage"><option value="">—</option>${QUOTE_VOLTAGES.map(v=>`<option ${q.voltage===v?'selected':''}>${v}</option>`).join('')}</select></div>
          </div>
        </div>

        <div class="quote-sec">
          <div class="quote-sec-head">PROCEDIMENTOS (marque os que serão feitos)</div>
          <div class="qt-checks" style="padding:10px 12px">
            ${QUOTE_PROCEDURES.map((label,i)=>`<label class="check-row"><input type="checkbox" id="bqProc_${i}" ${q.procedures.includes(i)?'checked':''}> ${escapeHtml(label)}</label>`).join('')}
          </div>
        </div>

        <div class="quote-sec">
          <div class="quote-sec-head">INFORMAÇÕES ADICIONAIS</div>
          <div class="form-grid" style="padding:10px 12px 0">
            <div class="field"><label>Garantia</label><input class="input" id="fBudWarranty" value="${esc(q.warranty)}" placeholder="Ex.: 90 dias"></div>
            <div class="field"><label>Prazo de execução</label><input class="input" id="fBudDeadline" value="${esc(q.executionDeadline)}" placeholder="Ex.: 1 dia útil"></div>
            <div class="field full"><label>Pagamento</label>
              <div class="qt-checks">${QUOTE_PAYMENTS.map(p=>`<label class="check-row"><input type="checkbox" id="bqPay_${p.key}" ${q.payments.includes(p.key)?'checked':''}> ${p.label}</label>`).join('')}</div>
            </div>
            <div class="field full"><label>Parcelas (opcional)</label><input class="input" id="fBudInstallments" value="${esc(q.installments)}" placeholder="Ex.: 2x sem juros"></div>
            <div class="field full"><label>Observações</label><textarea class="input" id="fBudNotes" style="min-height:70px">${esc(q.notes)}</textarea></div>
          </div>
        </div>

        <div class="quote-sec">
          <div class="quote-sec-head">CONTROLE FINANCEIRO</div>
          <div class="form-grid" style="padding:10px 12px 0">
            <div class="field"><label>Valor pago (R$)</label><input class="input" id="fBudPaid" type="number" step="0.01" min="0" value="${esc(b?.paid ?? 0)}"></div>
            <div class="field"><label>Status</label><select class="input" id="fBudStatus">${['Pendente','Aprovado','Parcial','Pago','Cancelado'].map(s=>`<option ${(b?.status||'Pendente')===s?'selected':''}>${s}</option>`).join('')}</select></div>
          </div>
        </div>`,
      footer: `
        ${isEdit ? `<button class="btn btn-danger" id="btnDeleteBudModal"><i data-lucide="trash-2"></i>Excluir</button>` : ''}
        ${isEdit ? `<button class="btn btn-secondary" id="btnPdfBudModal"><i data-lucide="file-text"></i>Gerar PDF</button>` : ''}
        <div style="flex:1"></div>
        <button class="btn btn-secondary" id="btnCancelModal">Cancelar</button>
        <button class="btn btn-primary" id="btnSaveBud"><i data-lucide="save"></i>Salvar</button>
        <button class="btn btn-primary" id="btnSavePdfBud"><i data-lucide="file-text"></i>Salvar e PDF</button>`
    });

    const collectQuote = () => {
      const parseNum = (id) => { const n = Number(String(val(id) || '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
      const services = QUOTE_SERVICES.map(s => ({
        key: s.key,
        desc: s.key === 'outroServico' ? val('bqD_S_outroServico').trim() : '',
        qty: parseNum('bqQ_S_' + s.key),
        unitPrice: parseNum('bqP_S_' + s.key)
      })).filter(it => it.qty > 0);
      const materials = QUOTE_MATERIALS.map(m => ({
        key: m.key,
        desc: m.key === 'outroMaterial' ? val('bqD_M_outroMaterial').trim() : '',
        qty: parseNum('bqQ_M_' + m.key),
        unitPrice: parseNum('bqP_M_' + m.key)
      })).filter(it => it.qty > 0);
      return {
        number: val('fBudNumber').trim(),
        date: val('fBudDate') || todayISO(),
        validityDate: val('fBudValidity'),
        equip: val('fBudEquip').trim(),
        equipType: val('fBudEquipType'),
        voltage: val('fBudVoltage'),
        ambient: val('fBudAmbient').trim(),
        services,
        materials,
        procedures: QUOTE_PROCEDURES.map((_, i) => i).filter(i => !!document.getElementById('bqProc_' + i)?.checked),
        warranty: val('fBudWarranty').trim(),
        executionDeadline: val('fBudDeadline').trim(),
        payments: QUOTE_PAYMENTS.map(p => p.key).filter(k => !!document.getElementById('bqPay_' + k)?.checked),
        installments: val('fBudInstallments').trim(),
        notes: val('fBudNotes').trim()
      };
    };

    const recalc = () => {
      const quote = { services: [], materials: [] };
      QUOTE_SERVICES.forEach(s => {
        const qty = Number(String(val('bqQ_S_' + s.key) || '').replace(',', '.')) || 0;
        const price = Number(String(val('bqP_S_' + s.key) || '').replace(',', '.')) || 0;
        if(qty > 0) quote.services.push({ qty, unitPrice: price });
        const el = document.getElementById('bqV_S_' + s.key);
        if(el) el.textContent = fmtMoney(qty * price);
      });
      QUOTE_MATERIALS.forEach(m => {
        const qty = Number(String(val('bqQ_M_' + m.key) || '').replace(',', '.')) || 0;
        const price = Number(String(val('bqP_M_' + m.key) || '').replace(',', '.')) || 0;
        if(qty > 0) quote.materials.push({ qty, unitPrice: price });
        const el = document.getElementById('bqV_M_' + m.key);
        if(el) el.textContent = fmtMoney(qty * price);
      });
      const t = calcQuoteTotals(quote);
      const setTxt = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = v; };
      setTxt('bqSubServ', fmtMoney(t.services));
      setTxt('bqSubMat', fmtMoney(t.materials));
      setTxt('bqGrandTotal', fmtMoney(t.total));
      const status = document.getElementById('fBudStatus');
      const paid = Number(val('fBudPaid') || 0);
      if(status){
        if(paid <= 0 && status.value === 'Pago') status.value = 'Pendente';
        if(paid >= t.total && t.total > 0) status.value = 'Pago';
        else if(paid > 0 && paid < t.total && status.value === 'Pago') status.value = 'Parcial';
      }
    };

    document.querySelectorAll('[data-qty], [data-price], #fBudPaid').forEach(el => el.addEventListener('input', recalc));
    const dateEl = document.getElementById('fBudDate');
    const validityEl = document.getElementById('fBudValidity');
    if(dateEl && validityEl){
      dateEl.addEventListener('change', () => {
        if(!validityEl.dataset.touched || !validityEl.value) validityEl.value = addDaysISO(dateEl.value, tpl.validityDays);
        recalc();
      });
      validityEl.addEventListener('input', () => { validityEl.dataset.touched = '1'; });
    }

    document.getElementById('btnCancelModal').onclick = closeModal;
    if(isEdit) document.getElementById('btnDeleteBudModal').onclick = () => { closeModal(); deleteBudget(b.id); };
    if(isEdit){
      const pdfBtn = document.getElementById('btnPdfBudModal');
      if(pdfBtn) pdfBtn.onclick = () => { generateBudgetPDF(b.id); };
    }

    const save = (makePdf) => {
      const clientId = val('fBudClient');
      if(!clientId){ showToast('Selecione um cliente.', 'error'); return; }
      const quote = collectQuote();
      const totals = calcQuoteTotals(quote);
      const paid = Number(val('fBudPaid') || 0) || 0;
      let status = val('fBudStatus');
      if(totals.total > 0 && paid >= totals.total) status = 'Pago';
      else if(paid > 0 && paid < totals.total && status === 'Pendente') status = 'Parcial';
      const descParts = quote.services.map(it => quoteServiceByKey(it.key).label);
      const description = val('fBudDesc').trim() || descParts.join(' + ');
      const payload = {
        clientId,
        date: quote.date,
        description,
        labor: totals.services,
        materials: totals.materials,
        total: totals.total,
        paid,
        status,
        paymentMethod: quote.payments.map(k => (QUOTE_PAYMENTS.find(p => p.key === k) || {}).label).filter(Boolean).join(', '),
        notes: quote.notes,
        quote
      };
      let saved = b;
      if(isEdit) Object.assign(b, payload, { updatedAt: nowISO() });
      else { saved = { id: uid(), createdAt: nowISO(), updatedAt: nowISO(), ...payload }; db.budgets.push(saved); }
      saveDB(); closeModal(); render();
      if(currentScreen==='client-detail' && currentClientId) renderClientDetail();
      showToast(isEdit ? 'Orçamento atualizado.' : 'Orçamento criado.', 'success');
      if(makePdf && saved) generateBudgetPDF(saved.id);
    };

    document.getElementById('btnSaveBud').onclick = () => save(false);
    const savePdfBtn = document.getElementById('btnSavePdfBud');
    if(savePdfBtn) savePdfBtn.onclick = () => save(true);
    recalc();
  }

  function deleteBudget(id){

    if(!confirmDialog('Excluir este orçamento? O histórico de PDFs gerados será mantido.')) return;

    db.budgets = db.budgets.filter(b=>b.id!==id);

    // mantém db.budgetDocs como histórico (contestação de preço)
    saveDB(); render();

    if(currentScreen==='client-detail' && currentClientId) renderClientDetail();

    showToast('Orçamento excluído. Histórico de PDFs mantido.', 'success');

  }



  /* ---------- Events / Init ---------- */



  const APP_REPO = { owner: 'scripting-alt', repo: 'APP_ANDROID' };

  const APP_RELEASES_URL = `https://github.com/${APP_REPO.owner}/${APP_REPO.repo}/releases/latest`;

  function getAppVersionInfo(){

    if(window.AndroidApp && typeof window.AndroidApp.getAppVersion === 'function'){

      try { return { version: window.AndroidApp.getAppVersion(), versionCode: Number(window.AndroidApp.getVersionCode ? window.AndroidApp.getVersionCode() : 0), android:true }; } catch(e){}

    }

    return { version: 'web', versionCode: 0, android:false };

  }

  function setUpdateStatus(msg, color){ const el=$('#updateStatus'); if(el){ el.textContent=msg; el.style.color=color||'var(--tx2)'; } }

  function openReleasePage(url){ window.open(url || APP_RELEASES_URL, '_blank'); }

    async function checkForAppUpdate(manual){

    const info = getAppVersionInfo();

    const label = $('#appVersionLabel');

    const sub = $('#appVersionSub');

    const btn = $('#btnOpenRelease');

    if(label) label.textContent = info.android ? `Victor Refrigerações v${info.version}` : 'Victor Refrigerações (Web)';

    if(sub) sub.textContent = info.android ? `Versão instalada: ${info.version} (code ${info.versionCode})` : 'No navegador não há APK para atualizar.';

    if(btn){ btn.style.display='inline-flex'; btn.innerHTML = '<i data-lucide="external-link"></i>Abrir download'; btn.onclick=()=>openReleasePage(); refreshIcons(); }

    if(!info.android){ setUpdateStatus('Atualização automática disponível apenas no app Android instalado.', 'var(--tx2)'); return; }

    try{

      setUpdateStatus(manual ? 'Verificando atualização no GitHub...' : 'Verificando se existe nova versão...', 'var(--warn)');

      const res = await fetch(`https://api.github.com/repos/${APP_REPO.owner}/${APP_REPO.repo}/releases/latest`, { headers: { 'Accept':'application/vnd.github+json' }, cache: 'no-store' });

      if(!res.ok) throw new Error('HTTP '+res.status);

      const rel = await res.json();

      const tag = (rel.tag_name||'').trim();

      const latest = Number(String(tag).replace(/[^0-9]/g,'')||0);

      const apk = (rel.assets||[]).find(a=>/\.apk$/i.test(a.name||'') && a.browser_download_url);

      const downloadUrl = apk ? apk.browser_download_url : (rel.html_url || APP_RELEASES_URL);



      if(latest && latest > info.versionCode){

        setUpdateStatus(`Nova versão ${tag} disponível. Toque em "Baixar atualização" para instalar.`, 'var(--warn)');

        if(btn){

          btn.style.display = 'inline-flex';

          btn.innerHTML = '<i data-lucide="download"></i>Baixar atualização';

          btn.className = 'btn btn-primary';

          btn.onclick = ()=> {

            // No Android, preferir o fluxo nativo (download + instalador)

            if(window.AndroidApp && window.AndroidApp.checkUpdate){

              setUpdateStatus(`Baixando/abrindo atualização ${tag}...`, 'var(--warn)');

              try { window.AndroidApp.checkUpdate(); } catch(e){ openReleasePage(downloadUrl); }

            } else {

              openReleasePage(downloadUrl);

            }

          };

          refreshIcons();

        }

        // Aviso visível no app ao abrir/encontrar update

        showToast(`Atualização ${tag} disponível. Abra Configurações para baixar.`, 'warning');

        // Se foi checagem manual, dispara o fluxo nativo também

        if(manual && window.AndroidApp && window.AndroidApp.checkUpdate){

          try { window.AndroidApp.checkUpdate(); } catch(e){}

        }

      } else {

        setUpdateStatus(`Você já está na versão mais recente (${tag || info.version}).`, 'var(--success)');

        if(btn){

          btn.style.display = 'inline-flex';

          btn.innerHTML = '<i data-lucide="external-link"></i>Abrir página de versões';

          btn.className = 'btn btn-ghost';

          btn.onclick = ()=>openReleasePage(rel.html_url || APP_RELEASES_URL);

          refreshIcons();

        }

        if(manual) showToast('Seu app já está atualizado.', 'success');

      }

    }catch(e){

      console.warn('checkForAppUpdate erro', e);

      setUpdateStatus('Não foi possível verificar agora. Verifique a internet e tente de novo.', 'var(--danger)');

      if(manual) showToast('Não foi possível verificar atualização agora.', 'error');

    }

  }



  function bindEvents(){

    $('#btnCheckUpdate')?.addEventListener('click', ()=>checkForAppUpdate(true));

    $('#btnOpenRelease')?.addEventListener('click', ()=>openReleasePage());
    $('#brandHome')?.addEventListener('click', ()=>showScreen('home'));
    $('#btnProfileAvatar')?.addEventListener('click', ()=>openProfileModal());



    // navigation

    document.querySelectorAll('[data-screen]').forEach(el => {

      el.addEventListener('click', (e) => {

        const screen = el.dataset.screen;

        if(!screen) return;

        e.preventDefault();

        showScreen(screen);

      });

    });

    document.querySelectorAll('[data-action]').forEach(el => {

      el.addEventListener('click', (e) => {

        const action = el.dataset.action;

        if(!action) return;

        if(action === 'new-client') openClientModal();

        if(action === 'new-service') openServiceModal();

        if(action === 'new-note') openNoteModal();

      });

    });

    document.querySelectorAll('[data-back]').forEach(el => {

      el.addEventListener('click', () => {

        const target = el.getAttribute('data-back');

        if(target === 'clients') showScreen('clients');

        else if(target === 'library') showScreen('library');

        else if(target === 'more') showScreen('more');

        else goBack('home');

      });

    });



    // back buttons

    const backClients = document.getElementById('backToClients');

    if(backClients) backClients.addEventListener('click', ()=>showScreen('clients'));

    const backLibrary = document.getElementById('backToLibrary');

    if(backLibrary) backLibrary.addEventListener('click', ()=>showScreen('library'));



    // header

    const btnGlobalSearch = document.getElementById('btnGlobalSearch');

    if(btnGlobalSearch) btnGlobalSearch.addEventListener('click', ()=>openGlobalSearch(''));

    const btnQuickAdd = document.getElementById('btnQuickAdd');

    if(btnQuickAdd) btnQuickAdd.addEventListener('click', openQuickAdd);

    const closeSearch = document.getElementById('closeSearch');

    if(closeSearch) closeSearch.addEventListener('click', closeGlobalSearch);

    const searchOverlay = document.getElementById('searchOverlay');

    if(searchOverlay) searchOverlay.addEventListener('click', (e)=>{ if(e.target.id==='searchOverlay') closeGlobalSearch(); });

    const globalSearchInput = document.getElementById('globalSearchInput');

    if(globalSearchInput) globalSearchInput.addEventListener('input', (e)=>renderGlobalSearch(e.target.value));



    // modal close

    const modalClose = document.getElementById('modalClose');

    if(modalClose) modalClose.addEventListener('click', closeModal);

    const modalOverlay = document.getElementById('modalOverlay');

    if(modalOverlay) modalOverlay.addEventListener('click', (e)=>{ if(e.target.id==='modalOverlay') closeModal(); });



    // top / page buttons

    const on = (id, evt, fn) => { const el=document.getElementById(id); if(el) el.addEventListener(evt, fn); };

    on('btnAddClient','click', ()=>openClientModal());

    on('btnAddService','click', ()=>openServiceModal());

    on('btnAddNote','click', ()=>openNoteModal());

    on('btnAddAgenda','click', ()=>openAgendaModal());

    on('btnAddBudget','click', ()=>openBudgetModal());

    on('btnNewClient','click', ()=>openClientModal());

    on('btnNewService','click', ()=>openServiceModal());

    on('btnNewNote','click', ()=>openNoteModal());

    on('btnNewAgenda','click', ()=>openAgendaModal());

    on('btnNewBudget','click', ()=>openBudgetModal());

    on('btnAddServiceFromClient','click', ()=>{ if(currentClientId) openServiceModal(null, currentClientId); });



    // filters

    on('clientSearch','input', renderClients);

    on('clientSort','change', renderClients);

    on('serviceSearch','input', renderServices);

    on('serviceTypeFilter','change', renderServices);

    on('serviceStatusFilter','change', renderServices);

    on('librarySearch','input', renderLibrary);

    on('noteSearch','input', renderNotes);

    on('noteCategoryFilter','change', renderNotes);

    on('noteFavFilter','change', ()=>{ /* adapt */ renderNotes(); });

    on('notesSearch','input', renderNotes);

    on('notesCategoryFilter','change', renderNotes);

    on('agendaSearch','input', renderAgenda);

    on('agendaFilter','change', ()=>{ /* adapt below */ renderAgenda(); });

    on('agendaTypeFilter','change', renderAgenda);

    on('agendaStatusFilter','change', renderAgenda);

    on('financeSearch','input', renderFinance);

    on('budgetSearch','input', ()=>{ const src=document.getElementById('budgetSearch'); const dst=document.getElementById('financeSearch'); if(dst && src){ dst.value = src.value; } renderFinance(); });

    on('budgetStatusFilter','change', ()=>{ const src=document.getElementById('budgetStatusFilter'); const dst=document.getElementById('financeStatusFilter'); if(dst && src){ dst.value = src.value === 'all' ? '' : src.value; } renderFinance(); });

    on('financeStatusFilter','change', renderFinance);



    // home shortcuts

    on('goToAgendaFromHome','click', ()=>showScreen('agenda'));

    on('goToServicesFromHome','click', ()=>showScreen('services'));

    on('heroPillPending','click', ()=>showScreen('services'));



    // settings

    document.querySelectorAll('[data-settings-tab]').forEach(el => {
      el.addEventListener('click', () => showSettingsTab(el.dataset.settingsTab));
    });
    on('btnSaveQuoteTemplate','click', saveQuoteTemplateFromForm);
    on('btnQuoteTemplateSettings','click', () => { showScreen('settings'); showSettingsTab('quote'); });
    on('btnSaveSettings','click', saveSettingsFromForm);
    on('btnSaveProfileCard','click', saveProfileFromSettings);
    on('btnPickProfilePhoto','click', ()=>document.getElementById('profilePhotoInput')?.click());
    on('btnRemoveProfilePhoto','click', ()=>{ if(db.settings){ db.settings.userPhoto=''; saveDB(); renderSettings(); updateProfileUI(); showToast('Foto removida.','success'); }});
    const photoInp = document.getElementById('profilePhotoInput');
    if(photoInp){ photoInp.addEventListener('change', async (e)=>{ const f=e.target.files && e.target.files[0]; if(!f) return; try{ const dataUrl = await compressImageFile(f, 512, 0.82); db.settings.userPhoto = dataUrl; db.settings.userColor = db.settings.userColor || pickProfileColor(db.settings.userName||'Tecnico'); saveDB(); renderSettings(); updateProfileUI(); showToast('Foto atualizada.', 'success'); }catch(err){ console.error(err); showToast('Não foi possível carregar a foto.', 'error'); } e.target.value=''; }); }
    on('btnAddTechnician','click', ()=>openTechnicianModal());
    on('btnSaveIntegrations','click', saveIntegrationsFromSettings);
    on('btnSyncSupabase','click', ()=>maybeSyncSupabase(true));
    on('btnPullSupabase','click', ()=>pullSupabase(true));
    on('btnCopyMyLocationLink','click', copyMyLocationLink);
    on('btnSaveSharedLocation','click', saveSharedLocationManual);
    on('btnCleanupExpiredLocations','click', ()=>{ const n=cleanupSharedLocations(); saveDB(); renderSharedLocationsPanel(); showToast(n?`${n} localização(ões) expirada(s) removida(s).`:'Nenhuma localização expirada.', n?'success':''); });

    on('btnExportData','click', exportBackup);

    on('btnImportData','click', ()=>document.getElementById('importFile')?.click());

    const importFile = document.getElementById('importFile');

    if(importFile) importFile.addEventListener('change', (e)=>{ importBackup(e.target.files[0]); e.target.value=''; });

    on('btnResetDemo','click', reloadDemoData);
    on('btnLoadDemo','click', reloadDemoData);

    on('btnClearData','click', clearAllData);

    on('btnClearAll','click', clearAllData);



    // routes

    on('btnUseGps','click', () => {

      if(gpsWatchId != null && lastGpsPosition){ gpsFollowMode = true; updateUserLocationOnMap(lastGpsPosition, {follow:true}); showToast('Centralizando no GPS ao vivo.', 'success'); return; }

      useCurrentLocationAsOrigin();

    });

    on('btnSetOriginGps','click', () => { if(gpsWatchId != null && lastGpsPosition){ gpsFollowMode = true; updateUserLocationOnMap(lastGpsPosition, {follow:true}); showToast('Usando GPS ao vivo como origem.', 'success'); } else { useCurrentLocationAsOrigin(); } });

    on('btnUseGpsTop','click', () => {

      // toggle follow / recenter

      if(gpsWatchId == null){ useCurrentLocationAsOrigin(); return; }

      gpsFollowMode = !gpsFollowMode;

      const btn = document.getElementById('btnUseGpsTop');

      if(btn) btn.classList.toggle('active', gpsFollowMode);

      if(gpsFollowMode && lastGpsPosition) updateUserLocationOnMap(lastGpsPosition, {follow:true});

      showToast(gpsFollowMode ? 'Mapa seguindo sua localização ao vivo.' : 'Acompanhamento pausado. Toque de novo para seguir.', 'info');

    });

    on('btnRetryRadar','click', ()=>{ if(!radarLayerOn){ toggleRadar(); } else { loadRadarCameras(); } });

    on('btnCalcRoute','click', handleCalcRoute);

    on('btnCopyCoords','click', copyCurrentCoords);

    on('btnSavePlace','click', saveCurrentLocationAsFavorite);

    on('btnShareLocation','click', async ()=>{ const pos=(routeOrigin&&Number.isFinite(routeOrigin.lat))?routeOrigin:getLastKnownLocation(); if(!pos){ showToast('Sem localização para compartilhar.', 'error'); return; } const text=`Minha localização: ${formatCoords(pos.lat,pos.lng,6)} https://www.google.com/maps?q=${pos.lat},${pos.lng}`; try{ if(navigator.share){ await navigator.share({title:'Minha localização', text, url:`https://www.google.com/maps?q=${pos.lat},${pos.lng}`}); showToast('Localização pronta para compartilhar.', 'success'); } else { await navigator.clipboard.writeText(text); showToast('Localização copiada para compartilhar.', 'success'); } }catch(e){ try{ await navigator.clipboard.writeText(text); showToast('Localização copiada.', 'success'); }catch(_){ prompt('Copie a localização:', text); } } });

    on('btnPasteLocation','click', async ()=>{ const inp=document.getElementById('routeDestinationManual'); try{ const t = await navigator.clipboard.readText(); if(!t){ showToast('Área de transferência vazia. Copie o local no WhatsApp e toque aqui de novo.', 'warning'); if(inp){ inp.focus(); } return; } if(inp){ inp.value=t.trim(); inp.focus(); } const parsed=parseLocationInput(t); if(parsed && Number.isFinite(parsed.lat)){ applyLocationToRoute({lat:parsed.lat,lng:parsed.lng,label:parsed.label||'Local colado'}, false); setRouteStatus('Localização colada. Pronto para calcular/abrir no Maps.', true); } else if(parsed && (parsed.url || parsed.address)) { setRouteStatus('Link/texto colado. Calcule a rota (online) ou abra no Maps.', null); showToast('Texto colado. Toque em Calcular rota ou Abrir no Maps.', 'success'); } else { showToast('Texto colado. Confira o destino.', 'warning'); } }catch(e){ if(inp){ inp.focus(); inp.select?.(); } showToast('Não consegui ler a área de transferência. Toque e segure no campo para colar.', 'warning'); } });

    on('btnOpenGoogleMaps','click', ()=>openInMaps('google'));

    on('btnOpenWaze','click', ()=>openInMaps('waze'));

    on('btnClearRoute','click', clearRoute);

    on('btnMapStreets','click', ()=> setMapStyle('streets'));

    on('btnMapSatellite','click', ()=> setMapStyle('satellite'));

    on('btnMap3D','click', ()=> toggleMap3D());

    on('btnMapRadar','click', ()=> toggleRadar());

    on('btnRouteToday','click', planDayRoute);

    on('routeDestinationSelect','change', ()=>{ const m=document.getElementById('routeDestinationManual'); if(m) m.value=''; });

    on('routeDestinationManual','input', ()=>{ const s=document.getElementById('routeDestinationSelect'); if(s) s.value=''; });



    // escape

    document.addEventListener('keydown', (e) => {

      if(e.key === 'Escape'){ closeModal(); closeGlobalSearch(); }

    });

  }



  function openQuickAdd(){

    openModal({

      title: 'Ação rápida',

      subtitle: 'Acesso rápido às funções mais usadas.',

      content: `

        <div class="list">

          <div class="list-item clickable" onclick="closeModal(); showScreen('route'); setTimeout(()=>useCurrentLocationAsOrigin(),150);">

            <div class="li-icon cyan"><i data-lucide="crosshair"></i></div>

            <div class="li-body"><div class="li-title">Capturar meu GPS</div><div class="li-sub">Funciona mesmo sem internet (salva coordenadas)</div></div>

            <div class="li-meta"><i data-lucide="chevron-right"></i></div>

          </div>

          <div class="list-item clickable" onclick="closeModal(); showScreen('route'); setTimeout(async ()=>{ try{ const t=await navigator.clipboard.readText(); if(t){ const inp=document.getElementById('routeDestinationManual'); if(inp) inp.value=t.trim(); const p=parseLocationInput(t); if(p&&Number.isFinite(p.lat)){ applyLocationToRoute({lat:p.lat,lng:p.lng,label:p.label||'Local colado'}, false); showToast('Local do WhatsApp/link colado.', 'success'); } else { showToast('Texto colado. Confira o destino.', 'warning'); } } else { showToast('Copie a localização no WhatsApp e tente de novo.', 'warning'); } }catch(e){ showToast('Cole manualmente o link no campo de destino.', 'error'); } },200);">

            <div class="li-icon blue"><i data-lucide="clipboard-paste"></i></div>

            <div class="li-body"><div class="li-title">Colar local do WhatsApp</div><div class="li-sub">Cole link/coordenadas e abra no GPS</div></div>

            <div class="li-meta"><i data-lucide="chevron-right"></i></div>

          </div>

          <div class="list-item clickable" onclick="closeModal(); openClientModal()">

            <div class="li-icon"><i data-lucide="user-plus"></i></div>

            <div class="li-body"><div class="li-title">Novo cliente</div><div class="li-sub">Cadastrar cliente e endereço</div></div>

            <div class="li-meta"><i data-lucide="chevron-right"></i></div>

          </div>

          <div class="list-item clickable" onclick="closeModal(); openServiceModal()">

            <div class="li-icon green"><i data-lucide="clipboard-plus"></i></div>

            <div class="li-body"><div class="li-title">Novo serviço</div><div class="li-sub">Registrar atendimento/OS</div></div>

            <div class="li-meta"><i data-lucide="chevron-right"></i></div>

          </div>

          <div class="list-item clickable" onclick="closeModal(); openAgendaModal()">

            <div class="li-icon amber"><i data-lucide="calendar-plus"></i></div>

            <div class="li-body"><div class="li-title">Novo compromisso</div><div class="li-sub">Agendar visita ou manutenção</div></div>

            <div class="li-meta"><i data-lucide="chevron-right"></i></div>

          </div>

        </div>`,

      footer: `<div style="flex:1"></div><button class="btn btn-secondary" id="btnCancelModal">Fechar</button>`

    });

    const c = document.getElementById('btnCancelModal'); if(c) c.onclick = closeModal;

  }



  // adapter: note filters in this HTML use different IDs

  const _renderNotesOrig = renderNotes;

  renderNotes = function(){

    // bridge filter IDs from the actual HTML

    const fav = document.getElementById('noteFavFilter');

    const cat = document.getElementById('noteCategoryFilter');

    const cat2 = document.getElementById('notesCategoryFilter');

    const q1 = document.getElementById('noteSearch');

    const q2 = document.getElementById('notesSearch');

    if(q1 && q2 && q1.value && !q2.value) q2.value = q1.value;

    if(cat && cat2 && !cat2.value && cat.value && cat.value !== 'all') cat2.value = cat.value;

    if(fav && fav.value === 'fav' && cat2) cat2.value = '__fav__';

    if(cat && cat.value === 'all' && cat2 && cat2.value !== '__fav__') { /* keep */ }

    // call original

    const q = (document.getElementById('noteSearch')?.value || document.getElementById('notesSearch')?.value || '').toLowerCase().trim();

    const fCatSel = document.getElementById('noteCategoryFilter')?.value || '';

    const favSel = document.getElementById('noteFavFilter')?.value || 'all';

    let list = sortByDateDesc(db.notes, 'updatedAt');

    if(favSel === 'fav') list = list.filter(n => n.favorite);

    else if(fCatSel && fCatSel !== 'all') list = list.filter(n => n.category === fCatSel);

    if(q) list = list.filter(n => (`${n.title} ${n.body} ${n.category} ${getClient(n.clientId)?.name||''}`).toLowerCase().includes(q));

    const sub = document.getElementById('notesSubtitle'); if(sub) sub.textContent = `${list.length} ${list.length===1?'anotação':'anotações'}`;

    const el = document.getElementById('notesList'); if(!el) return;

    if(!list.length){ el.innerHTML = `<div class="panel" style="grid-column:1/-1">${emptyState('notebook-pen','Nenhuma anotação','Registre senhas de Wi-Fi, detalhes técnicos, observações e lembretes.')}</div>`; refreshIcons(); return; }

    el.innerHTML = list.map(noteCard).join('');

    refreshIcons();

  };



  // adapter for agenda filters

  const _renderAgendaOrig = renderAgenda;

  renderAgenda = function(){

    const q = (document.getElementById('agendaSearch')?.value || '').toLowerCase().trim();

    const f = document.getElementById('agendaFilter')?.value || 'upcoming';

    let list = sortByDateAsc(db.agenda);

    const today = todayISO();

    if(f === 'today') list = list.filter(a => a.date === today);

    else if(f === 'upcoming') list = list.filter(a => a.date >= today && a.status !== 'Concluído');

    else if(f === 'done') list = list.filter(a => a.status === 'Concluído');

    if(q) list = list.filter(a => { const c=getClient(a.clientId); const blob=`${a.title} ${a.type} ${a.status} ${a.location} ${a.notes} ${c?.name||''}`.toLowerCase(); return blob.includes(q); });

    const pending = list.filter(a => a.status !== 'Concluído');

    const done = list.filter(a => a.status === 'Concluído');

    const sub = document.getElementById('agendaSubtitle'); if(sub) sub.textContent = `${pending.length} pendente(s) • ${done.length} concluído(s)`;

    const el = document.getElementById('agendaList'); if(!el) return;

    const sections = [];

    if(pending.length) sections.push(`<div class="section"><div class="section-head"><div><div class="section-title" style="font-size:16px">Próximos compromissos</div></div></div><div class="list">${pending.map(agendaCard).join('')}</div></div>`);

    if(done.length) sections.push(`<div class="section"><div class="section-head"><div><div class="section-title" style="font-size:16px">Concluídos</div></div></div><div class="list">${done.map(agendaCard).join('')}</div></div>`);

    el.innerHTML = sections.length ? sections.join('') : `<div class="panel">${emptyState('calendar-clock','Nenhum compromisso','Agende instalações, manutenções, visitas e retornos.')}</div>`;

    refreshIcons();

  };



  // finance render is handled by js/financeiro.js (IDs aligned with finance screen).


  function init(){

    try { bindEvents(); } catch(e){ console.error('bindEvents error', e); }
    try {
      if(typeof loadDBWarning !== 'undefined' && loadDBWarning && loadDBWarning.message){
        const msg = loadDBWarning.message;
        setTimeout(()=>{ try{ showToast(msg, 'warning', 7000); }catch(_){} }, 300);
        try {
          const box = document.createElement('div');
          box.id = 'storageWarningBanner';
          box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:88px;z-index:99999;background:#3a1d1d;color:#ffe8e8;border:1px solid #a44;padding:12px 14px;border-radius:12px;font:600 13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35)';
          box.textContent = msg;
          box.onclick = () => box.remove();
          document.body.appendChild(box);
        } catch (_) {}
      }
    } catch(e){ console.warn('loadDBWarning UI', e); }

    try { cleanupSharedLocations(); } catch(e) { console.warn('cleanupSharedLocations', e); }

    try { render(); } catch(e){ console.error('render error', e); }
    try { showScreen('home'); } catch(e){ console.error('showScreen error', e); }
    try { refreshIcons(); } catch(e){ console.error('refreshIcons error', e); }
    try { updateProfileUI(); } catch(e){ console.error('updateProfileUI error', e); }

    setTimeout(()=>{ try{ maybeShowProfileOnboarding(); }catch(e){ console.warn('onboarding', e); } }, 350);

    // Receber localização compartilhada pelo Android (WhatsApp/Maps/geo:)
    setTimeout(()=>{
      try{
        const pending = window.AndroidApp && window.AndroidApp.getPendingLocationPayload ? window.AndroidApp.getPendingLocationPayload() : null;
        if(pending && window.handleIncomingLocation) window.handleIncomingLocation(pending);
      }catch(e){ console.warn('pending location', e); }
    }, 500);

    window.addEventListener('online', ()=>{ try{ syncRouteUI(); setRouteStatus('Conexão voltou. Mapa/rotas online disponíveis.', true); maybeSyncSupabase(false); }catch(e){} });
    window.addEventListener('offline', ()=>{ try{ syncRouteUI(); setRouteStatus('Sem internet: GPS por coordenadas continua funcionando.', false); showOfflineRouteInfo(routeOrigin, routeDestination); }catch(e){} });

    setTimeout(()=>{ try{ checkForAppUpdate(false); }catch(e){ console.warn('update check init', e); } }, 1200);
    setTimeout(()=>{ try{ maybeSyncSupabase(false); }catch(e){} }, 1800);
    setInterval(()=>{ try{ cleanupSharedLocations(); renderSharedLocationsIfVisible(); }catch(e){} }, 60000);
  }



  window.addEventListener('error', function(ev){
    try {
      console.error('Erro global capturado:', ev.error || ev.message, ev);
      const msg = 'Ocorreu um erro ao abrir o app. Feche e abra novamente. Se continuar, envie uma captura desta tela.';
      let box = document.getElementById('fatalErrorBanner');
      if(!box){
        box = document.createElement('div');
        box.id = 'fatalErrorBanner';
        box.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:999999;background:#7f1d1d;color:#fff;border:1px solid #fca5a5;padding:12px 14px;border-radius:12px;font:600 13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.45)';
        document.body.appendChild(box);
      }
      box.textContent = msg;
    } catch (_) {}
  });

  window.addEventListener('unhandledrejection', function(ev){
    try { console.error('Promise rejeitada sem tratamento:', ev.reason); } catch (_) {}
  });

  function safeInit(){
    try {
      init();
    } catch (e) {
      console.error('Falha fatal na inicialização', e);
      try {
        const msg = 'Erro ao iniciar o app. Feche e abra novamente. Se continuar, envie uma captura desta tela.';
        let box = document.getElementById('fatalErrorBanner');
        if(!box){
          box = document.createElement('div');
          box.id = 'fatalErrorBanner';
          box.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:999999;background:#7f1d1d;color:#fff;border:1px solid #fca5a5;padding:12px 14px;border-radius:12px;font:600 13px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.45)';
          document.body.appendChild(box);
        }
        box.textContent = msg;
      } catch (_) {}
    }
  }

  document.addEventListener('DOMContentLoaded', safeInit);

