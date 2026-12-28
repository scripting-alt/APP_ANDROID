  /* ---------- Clients ---------- */

  function renderClients(){

    const q = (document.getElementById('clientSearch').value || '').toLowerCase().trim();

    const sort = document.getElementById('clientSort') ? document.getElementById('clientSort').value : 'recent';

    let list = db.clients.slice();

    if(q){ list = list.filter(c => (`${c.name} ${c.phone} ${c.city} ${c.address} ${c.doc} ${c.notes}`).toLowerCase().includes(q)); }

    list.sort((a,b) => {

      if(sort === 'name') return (a.name||'').localeCompare(b.name||'', 'pt-BR');

      if(sort === 'city') return (a.city||'').localeCompare(b.city||'', 'pt-BR') || (a.name||'').localeCompare(b.name||'', 'pt-BR');

      return String(b.createdAt||'').localeCompare(String(a.createdAt||''));

    });

    const sub = document.getElementById('clientsSubtitle');

    if(sub) sub.textContent = `${list.length} ${list.length===1?'cliente':'clientes'} ${q?'encontrado(s)':'cadastrado(s)'}`;

    const el = document.getElementById('clientsList');

    if(!el) return;

    if(!list.length){

      el.innerHTML = emptyState('users','Nenhum cliente encontrado','Cadastre um cliente para organizar equipamentos, serviços e histórico.', q ? '' : `<button class="btn btn-primary btn-sm" id="clientsEmptyBtn"><i data-lucide="plus"></i>Novo cliente</button>`);

      const b = document.getElementById('clientsEmptyBtn'); if(b) b.onclick = ()=>openClientModal();

      refreshIcons(); return;

    }

    el.innerHTML = list.map(c => {

      const eqCount = (c.equipments||[]).length;

      const svcCount = db.services.filter(s => s.clientId === c.id).length;

      return `<div class="list-item clickable" onclick="openClientDetail('${c.id}')">

        <div class="li-icon" style="background:linear-gradient(135deg,rgba(57,184,255,.22),rgba(57,184,255,.08));color:#84d3ff;font-weight:800;font-size:14px">${escapeHtml(initials(c.name))}</div>

        <div class="li-body">

          <div class="li-title">${escapeHtml(c.name || 'Sem nome')}</div>

          <div class="li-sub">${escapeHtml(c.phone || 'Sem telefone')}${c.city ? ' • ' + escapeHtml(c.city) : ''}</div>

          <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">

            <span class="pill gray">${eqCount} ${eqCount===1?'equipamento':'equipamentos'}</span>

            <span class="pill blue">${svcCount} ${svcCount===1?'serviço':'serviços'}</span>

            ${hasCoords(c) ? '<span class="pill cyan">GPS</span>' : ''}

          </div>

        </div>

        <div class="li-meta"><span class="chevron"><i data-lucide="chevron-right"></i></span></div>

      </div>`;

    }).join('');

    refreshIcons();

  }

  function openClientDetail(id){ currentClientId = id; showScreen('client-detail'); }



  function renderClientDetail(){

    const c = getClient(currentClientId);

    const container = document.getElementById('clientDetailContent');

    if(!container) return;

    if(!c){

      container.innerHTML = emptyState('user-x','Cliente não encontrado','O cliente pode ter sido removido.', `<button class="btn btn-secondary btn-sm" onclick="showScreen('clients')">Voltar</button>`);

      refreshIcons(); return;

    }

    const services = sortByDateDesc(db.services.filter(s => s.clientId === c.id));

    const notes = sortByDateDesc(db.notes.filter(n => n.clientId === c.id), 'updatedAt');

    const budgets = sortByDateDesc(db.budgets.filter(b => b.clientId === c.id));

    const done = services.filter(s=>s.status==='Concluído').length;

    const pending = services.filter(s=>s.status!=='Concluído').length;

    const totalSpent = budgets.reduce((sum,b)=>sum + Number(b.paid||0), 0);

    const wa = whatsappLink(c.phone);

    const fullAddr = [c.address, c.city].filter(Boolean).join(', ');

    container.innerHTML = `

      <div class="detail-hero">

        <div class="detail-hero-top">

          <div style="display:flex;gap:16px;align-items:flex-start;min-width:0">

            <div class="detail-avatar">${escapeHtml(initials(c.name))}</div>

            <div style="min-width:0">

              <div class="detail-name">${escapeHtml(c.name)}</div>

              <div class="detail-line"><i data-lucide="phone"></i><span>${escapeHtml(c.phone || 'Sem telefone')}</span></div>

              <div class="detail-line"><i data-lucide="map-pin"></i><span>${escapeHtml(fullAddr || 'Endereço não informado')}</span></div>

              ${c.doc ? `<div class="detail-line"><i data-lucide="file-text"></i><span>${escapeHtml(c.doc)}</span></div>` : ''}

              <div class="detail-line"><i data-lucide="calendar"></i><span>Cliente desde ${escapeHtml(fmtDate(c.createdAt))}</span></div>

              ${hasCoords(c) ? `<div class="detail-line"><i data-lucide="locate-fixed"></i><span>GPS: ${Number(c.lat).toFixed(5)}, ${Number(c.lng).toFixed(5)}</span></div>` : ''}

            </div>

          </div>

          <div class="detail-actions">

            ${wa ? `<a class="btn btn-secondary btn-sm" href="${wa}" target="_blank" rel="noopener"><i data-lucide="message-circle"></i>WhatsApp</a>` : ''}

            <button class="btn btn-secondary btn-sm" onclick="openRouteForClient('${c.id}')"><i data-lucide="navigation"></i>Rota</button>

            <button class="btn btn-secondary btn-sm" onclick="openClientModal('${c.id}')"><i data-lucide="pencil"></i>Editar</button>

            <button class="btn btn-danger btn-sm" onclick="deleteClient('${c.id}')"><i data-lucide="trash-2"></i>Excluir</button>

          </div>

        </div>

        <div class="chips">

          <span class="chip"><i data-lucide="air-vent"></i>${(c.equipments||[]).length} equipamento(s)</span>

          <span class="chip"><i data-lucide="badge-check"></i>${done} concluído(s)</span>

          <span class="chip"><i data-lucide="clock-3"></i>${pending} pendente(s)</span>

          <span class="chip"><i data-lucide="wallet"></i>${fmtMoney(totalSpent)} recebido</span>

        </div>

        ${c.notes ? `<div style="margin-top:14px;padding:12px 14px;background:#111922;border:1px solid #223042;border-radius:12px;font-size:13px;color:#cfdae6;line-height:1.7"><strong style="color:#eaf2f9">Observações:</strong> ${escapeHtml(c.notes)}</div>` : ''}

      </div>

      <div class="tabs" id="clientTabs">

        <button class="tab-btn active" data-tab="equipments">Equipamentos</button>

        <button class="tab-btn" data-tab="history">Histórico</button>

        <button class="tab-btn" data-tab="notes">Anotações</button>

        <button class="tab-btn" data-tab="budgets">Orçamentos</button>

      </div>

      <div class="tab-pane active" id="tab-equipments">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap">

          <div class="subtle">Aparelhos cadastrados para este cliente</div>

          <button class="btn btn-primary btn-sm" onclick="openEquipmentModal('${c.id}')"><i data-lucide="plus"></i>Adicionar equipamento</button>

        </div>

        <div id="clientEquipmentsList">${renderClientEquipments(c)}</div>

      </div>

      <div class="tab-pane" id="tab-history">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap">

          <div class="subtle">Serviços e atendimentos vinculados</div>

          <button class="btn btn-primary btn-sm" onclick="openServiceModal(null, '${c.id}')"><i data-lucide="plus"></i>Registrar serviço</button>

        </div>

        <div id="clientHistoryList">${renderClientHistory(services)}</div>

      </div>

      <div class="tab-pane" id="tab-notes">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap">

          <div class="subtle">Anotações vinculadas ao cliente</div>

          <button class="btn btn-primary btn-sm" onclick="openNoteModal(null, '${c.id}')"><i data-lucide="plus"></i>Nova anotação</button>

        </div>

        <div class="notes-grid">${notes.length ? notes.map(noteCard).join('') : `<div class="panel" style="grid-column:1/-1">${emptyState('notebook-pen','Nenhuma anotação vinculada','Crie uma anotação para guardar detalhes técnicos deste cliente.')}</div>`}</div>

      </div>

      <div class="tab-pane" id="tab-budgets">

        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap">

          <div class="subtle">Orçamentos e pagamentos deste cliente</div>

          <button class="btn btn-primary btn-sm" onclick="openBudgetModal(null, '${c.id}')"><i data-lucide="plus"></i>Novo orçamento</button>

        </div>

        <div class="panel"><div class="table-wrap"><table>

          <thead><tr><th>Data</th><th>Descrição</th><th class="num">Total</th><th class="num">Pago</th><th>Status</th><th></th></tr></thead>

          <tbody>${budgets.length ? budgets.map(b => `

            <tr><td>${escapeHtml(fmtDate(b.date))}</td><td>${escapeHtml(b.description || 'Orçamento')}</td><td class="num">${fmtMoney(b.total)}</td><td class="num">${fmtMoney(b.paid)}</td><td>${statusPill(b.status)}</td>

            <td class="nowrap"><button class="mini-btn" onclick="openBudgetModal('${b.id}')" title="Editar"><i data-lucide="pencil"></i></button></td></tr>`).join('') : `<tr><td colspan="6" style="padding:0"><div class="empty" style="padding:26px 16px"><div class="empty-title">Nenhum orçamento</div><div class="empty-text">Crie um orçamento para este cliente.</div></div></td></tr>`}

          </tbody></table></div></div>

      </div>`;

    container.querySelectorAll('.tab-btn').forEach(btn => {

      btn.addEventListener('click', () => {

        container.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));

        container.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));

        btn.classList.add('active');

        container.querySelector('#tab-' + btn.dataset.tab).classList.add('active');

      });

    });

    refreshIcons();

  }



  function renderClientEquipments(client){

    const list = client.equipments || [];

    if(!list.length) return `<div class="panel">${emptyState('air-vent','Nenhum equipamento cadastrado','Adicione os aparelhos do cliente para vincular serviços e histórico.')}</div>`;

    return list.map(e => {

      const warrantyLabel = e.warranty ? (isPast(e.warranty) ? `<span class="pill red">Garantia vencida</span>` : `<span class="pill green">Garantia até ${escapeHtml(fmtDate(e.warranty))}</span>`) : `<span class="pill gray">Garantia não informada</span>`;

      return `<div class="service-card">

        <div class="service-card-top">

          <div style="display:flex;gap:12px;align-items:flex-start;">

            <div class="li-icon"><i data-lucide="air-vent"></i></div>

            <div>

              <div class="service-type">${escapeHtml(e.brand)} ${escapeHtml(e.model)}</div>

              <div class="service-meta">

                <span><i data-lucide="gauge"></i>${escapeHtml(String(e.btus||''))} BTUs</span>

                <span><i data-lucide="tag"></i>${escapeHtml(e.type || 'Tipo não informado')}</span>

                ${e.location ? `<span><i data-lucide="map-pin"></i>${escapeHtml(e.location)}</span>` : ''}

              </div>

            </div>

          </div>

          <div>${warrantyLabel}</div>

        </div>

        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:10px">

          <div class="mini-stat"><div class="k">Nº de série</div><div class="v" style="font-size:14px;font-weight:700">${escapeHtml(e.serial || '—')}</div></div>

          <div class="mini-stat"><div class="k">Instalação</div><div class="v" style="font-size:14px;font-weight:700">${escapeHtml(fmtDate(e.installDate))}</div></div>

          <div class="mini-stat"><div class="k">Local</div><div class="v" style="font-size:14px;font-weight:700">${escapeHtml(e.location || '—')}</div></div>

          <div class="mini-stat"><div class="k">Tipo</div><div class="v" style="font-size:14px;font-weight:700">${escapeHtml(e.type || '—')}</div></div>

        </div>

        ${e.notes ? `<div class="service-desc" style="margin-top:12px"><span class="muted">Obs. técnica:</span> ${escapeHtml(e.notes)}</div>` : ''}

        <div class="service-footer">

          <div class="subtle">ID interno: ${escapeHtml((e.id||'').slice(-6).toUpperCase())}</div>

          <div class="row">

            <button class="btn btn-ghost btn-sm" onclick="openEquipmentModal('${client.id}','${e.id}')"><i data-lucide="pencil"></i>Editar</button>

            <button class="btn btn-danger btn-sm" onclick="deleteEquipment('${client.id}','${e.id}')"><i data-lucide="trash-2"></i>Excluir</button>

          </div>

        </div>

      </div>`;

    }).join('');

  }



  function renderClientHistory(services){

    if(!services.length) return `<div class="panel">${emptyState('history','Nenhum serviço registrado','Os atendimentos deste cliente aparecerão aqui.')}</div>`;

    return services.map(serviceCard).join('');

  }



  function serviceCard(s){

    const c = getClient(s.clientId);

    const eq = getEquipment(s.clientId, s.equipmentId);

    return `<div class="service-card">

      <div class="service-card-top">

        <div style="display:flex;gap:12px;align-items:flex-start;min-width:0">

          <div class="li-icon ${s.status==='Concluído'?'green':s.status==='Em andamento'?'blue':'amber'}"><i data-lucide="${serviceIcon(s.type)}"></i></div>

          <div style="min-width:0">

            <div class="service-type">${escapeHtml(s.type)}</div>

            <div class="service-meta">

              <span><i data-lucide="hash"></i>${escapeHtml(s.code || 'OS')}</span>

              <span><i data-lucide="user"></i>${escapeHtml(c ? c.name : 'Cliente removido')}</span>

              <span><i data-lucide="calendar"></i>${escapeHtml(fmtDate(s.date))}</span>

              ${eq ? `<span><i data-lucide="air-vent"></i>${escapeHtml(equipmentShort(eq))}</span>` : ''}

            </div>

          </div>

        </div>

        <div>${statusPill(s.status)}</div>

      </div>

      ${s.description ? `<div class="service-desc">${escapeHtml(s.description)}</div>` : ''}

      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">

        ${s.materials ? `<span class="tag"><i data-lucide="package" style="width:13px;height:13px"></i>${escapeHtml(s.materials.length>42 ? s.materials.slice(0,42)+'…' : s.materials)}</span>` : ''}

        ${(s.photos||[]).length ? `<span class="tag"><i data-lucide="image" style="width:13px;height:13px"></i>${s.photos.length} foto(s)</span>` : ''}

      </div>

      <div class="service-footer">

        <div class="price">${fmtMoney(s.value)}</div>

        <div class="row">

          <button class="btn btn-ghost btn-sm" onclick="openRouteForClient('${s.clientId}')"><i data-lucide="navigation"></i>Rota</button>

          <button class="btn btn-ghost btn-sm" onclick="openServiceModal('${s.id}')"><i data-lucide="pencil"></i>Editar</button>

          <button class="btn btn-danger btn-sm" onclick="deleteService('${s.id}')"><i data-lucide="trash-2"></i></button>

        </div>

      </div>

    </div>`;

  }



