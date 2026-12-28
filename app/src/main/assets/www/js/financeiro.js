  /* ---------- Finance ---------- */

  function renderFinance(){

    const q = (document.getElementById('financeSearch')?.value || '').toLowerCase().trim();

    const fStatus = document.getElementById('financeStatusFilter')?.value || '';

    let list = sortByDateDesc(db.budgets);

    if(fStatus) list = list.filter(b => b.status === fStatus);

    if(q) list = list.filter(b => { const c=getClient(b.clientId); const blob=`${b.description} ${b.status} ${c?.name||''}`.toLowerCase(); return blob.includes(q); });



    const totalBudgeted = db.budgets.reduce((s,b)=>s + Number(b.total||0), 0);

    const totalReceived = db.budgets.reduce((s,b)=>s + Number(b.paid||0), 0);

    const totalPending = Math.max(0, totalBudgeted - totalReceived);

    const month = todayISO().slice(0,7);

    const monthTotal = db.budgets.filter(b => String(b.date||'').slice(0,7) === month).reduce((s,b)=>s + Number(b.total||0), 0);



    const set = (id,val) => { const el=document.getElementById(id); if(el) el.textContent = val; };

    set('finTotalBudgeted', fmtMoney(totalBudgeted));

    set('finTotalReceived', fmtMoney(totalReceived));

    set('finTotalPending', fmtMoney(totalPending));

    set('finMonthTotal', fmtMoney(monthTotal));

    const sub = document.getElementById('financeSubtitle'); if(sub) sub.textContent = `${list.length} ${list.length===1?'registro':'registros'} • ${fmtMoney(totalPending)} pendente(s)`;



    const el = document.getElementById('financeList'); if(!el) return;

    if(!list.length){ el.innerHTML = `<tr><td colspan="7" style="padding:0">${emptyState('wallet','Nenhum orçamento encontrado','Crie um orçamento para controlar valores e pagamentos.')}</td></tr>`; refreshIcons(); return; }

    el.innerHTML = list.map(b => {

      const c = getClient(b.clientId);

      const pending = Math.max(0, Number(b.total||0) - Number(b.paid||0));

      return `<tr>

        <td>${escapeHtml(fmtDate(b.date))}</td>

        <td>${escapeHtml(c?.name || 'Cliente removido')}</td>

        <td>${escapeHtml(b.description || 'Orçamento')}</td>

        <td class="num">${fmtMoney(b.total)}</td>

        <td class="num">${fmtMoney(b.paid)}</td>

        <td>${statusPill(b.status)}${pending>0 ? `<div style="font-size:11px;color:#94a7b8;margin-top:4px">Falta ${fmtMoney(pending)}</div>`:''}</td>

        <td class="nowrap">

          <button class="mini-btn" onclick="openBudgetModal('${b.id}')" title="Editar"><i data-lucide="pencil"></i></button>

          <button class="mini-btn" onclick="deleteBudget('${b.id}')" title="Excluir"><i data-lucide="trash-2"></i></button>

        </td>

      </tr>`;

    }).join('');

    refreshIcons();

  }



