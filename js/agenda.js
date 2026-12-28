  /* ---------- Agenda ---------- */

  function agendaCard(a){

    const c = getClient(a.clientId);

    const overdue = a.status !== 'Concluído' && isPast(a.date);

    return `<div class="agenda-card">

      <div class="agenda-date">

        <div class="day">${fmtDate(a.date).slice(0,2)}</div>

        <div class="mon">${fmtDate(a.date).slice(3,5)}</div>

        <div class="time">${escapeHtml(a.time || '--:--')}</div>

      </div>

      <div class="agenda-info">

        <div class="agenda-title">${escapeHtml(a.title || a.type || 'Compromisso')}</div>

        <div class="agenda-meta">

          <span class="pill gray">${escapeHtml(a.type || 'Outro')}</span>

          ${c ? `<span><i data-lucide="user" style="width:13px;height:13px"></i>${escapeHtml(c.name)}</span>` : ''}

          ${a.location ? `<span><i data-lucide="map-pin" style="width:13px;height:13px"></i>${escapeHtml(a.location)}</span>` : ''}

          ${overdue ? `<span class="pill red">Atrasado</span>` : ''}

        </div>

        ${a.notes ? `<div class="service-desc" style="margin-top:8px">${escapeHtml(a.notes)}</div>` : ''}

        <div class="agenda-footer">

          ${statusPill(a.status || 'Pendente')}

          <div class="row" style="gap:6px">

            <button class="mini-btn" onclick="openRouteForAgenda('${a.id}')" title="Rota"><i data-lucide="navigation"></i></button>

            <button class="mini-btn" onclick="setAgendaStatus('${a.id}','Concluído')" title="Concluir"><i data-lucide="check"></i></button>

            <button class="mini-btn" onclick="openAgendaModal('${a.id}')" title="Editar"><i data-lucide="pencil"></i></button>

            <button class="mini-btn" onclick="deleteAgenda('${a.id}')" title="Excluir"><i data-lucide="trash-2"></i></button>

          </div>

        </div>

      </div>

    </div>`;

  }

  function renderAgenda(){

    const q = (document.getElementById('agendaSearch')?.value || '').toLowerCase().trim();

    const fType = document.getElementById('agendaTypeFilter')?.value || '';

    const fStatus = document.getElementById('agendaStatusFilter')?.value || '';

    let list = sortByDateAsc(db.agenda);

    if(fType) list = list.filter(a => a.type === fType);

    if(fStatus) list = list.filter(a => (a.status||'Pendente') === fStatus);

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

  }

  function setAgendaStatus(id, status){ const a=db.agenda.find(x=>x.id===id); if(!a) return; a.status=status; saveDB(); renderAgenda(); renderHome(); showToast(status==='Concluído' ? 'Compromisso concluído.' : 'Status atualizado.','success'); }



