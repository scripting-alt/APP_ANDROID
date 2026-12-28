  /* ---------- Services ---------- */

  function renderServices(){

    const q = (document.getElementById('serviceSearch')?.value || '').toLowerCase().trim();

    const fType = document.getElementById('serviceTypeFilter')?.value || '';

    const fStatus = document.getElementById('serviceStatusFilter')?.value || '';

    let list = sortByDateDesc(db.services);

    if(fType) list = list.filter(s => s.type === fType);

    if(fStatus) list = list.filter(s => s.status === fStatus);

    if(q) list = list.filter(s => { const c=getClient(s.clientId); const blob = `${s.code} ${s.type} ${s.status} ${s.description} ${s.materials} ${c?.name||''}`.toLowerCase(); return blob.includes(q); });

    const sub = document.getElementById('servicesSubtitle');

    if(sub) sub.textContent = `${list.length} ${list.length===1?'serviço encontrado':'serviços encontrados'}`;

    const el = document.getElementById('servicesList');

    if(!el) return;

    if(!list.length){ el.innerHTML = `<div class="panel">${emptyState('clipboard-list','Nenhum serviço encontrado','Ajuste os filtros ou registre um novo atendimento.')}</div>`; refreshIcons(); return; }

    el.innerHTML = list.map(serviceCard).join('');

    refreshIcons();

  }



  /* ---------- Notes ---------- */

  function noteCard(n){

    const c = getClient(n.clientId);

    return `<div class="note-card ${n.favorite ? 'favorite' : ''}" onclick="openNoteModal('${n.id}')">

      <div class="note-cat"><i data-lucide="${n.favorite ? 'star' : 'notebook-pen'}"></i>${escapeHtml(n.category || 'Geral')}</div>

      <div class="note-title">${escapeHtml(n.title || 'Sem título')}</div>

      <div class="note-body">${escapeHtml(n.body || '')}</div>

      <div class="note-meta">

        <span>${escapeHtml(relativeDayLabel(n.updatedAt || n.createdAt))}${c ? ' • ' + escapeHtml(c.name) : ''}</span>

        <div class="row" style="gap:6px">

          <button class="mini-btn" onclick="event.stopPropagation(); toggleFavorite('${n.id}')" title="Favoritar"><i data-lucide="${n.favorite ? 'star-off':'star'}"></i></button>

          <button class="mini-btn" onclick="event.stopPropagation(); deleteNote('${n.id}')" title="Excluir"><i data-lucide="trash-2"></i></button>

        </div>

      </div>

    </div>`;

  }

  function renderNotes(){

    const q = (document.getElementById('notesSearch')?.value || '').toLowerCase().trim();

    const fCat = document.getElementById('notesCategoryFilter')?.value || '';

    let list = sortByDateDesc(db.notes, 'updatedAt');

    if(fCat === '__fav__') list = list.filter(n => n.favorite);

    else if(fCat) list = list.filter(n => n.category === fCat);

    if(q) list = list.filter(n => (`${n.title} ${n.body} ${n.category} ${getClient(n.clientId)?.name||''}`).toLowerCase().includes(q));

    const sub = document.getElementById('notesSubtitle'); if(sub) sub.textContent = `${list.length} ${list.length===1?'anotação':'anotações'}`;

    const el = document.getElementById('notesList'); if(!el) return;

    if(!list.length){ el.innerHTML = `<div class="panel" style="grid-column:1/-1">${emptyState('notebook-pen','Nenhuma anotação','Registre senhas de Wi-Fi, detalhes técnicos, observações e lembretes.')}</div>`; refreshIcons(); return; }

    el.innerHTML = list.map(noteCard).join('');

    refreshIcons();

  }

  function toggleFavorite(id){ const n=db.notes.find(x=>x.id===id); if(!n) return; n.favorite=!n.favorite; n.updatedAt=nowISO(); saveDB(); renderNotes(); if(currentScreen==='home') renderHome(); }



