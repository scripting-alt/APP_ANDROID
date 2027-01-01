  /* ---------- Finance / Orçamentos ---------- */

  function renderFinance(){
    const q = (document.getElementById('budgetSearch')?.value || '').toLowerCase().trim();
    const fStatus = document.getElementById('budgetStatusFilter')?.value || 'all';
    let list = sortByDateDesc(db.budgets);
    if(fStatus && fStatus !== 'all') list = list.filter(b => b.status === fStatus);
    if(q) list = list.filter(b => {
      const c = getClient(b.clientId);
      const blob = `${b.description||''} ${b.status||''} ${c?.name||''} ${c?.phone||''}`.toLowerCase();
      return blob.includes(q);
    });

    const totalBudgeted = db.budgets.reduce((s,b)=>s + Number(b.total||0), 0);
    const totalReceived = db.budgets.reduce((s,b)=>s + Number(b.paid||0), 0);
    const totalPending = Math.max(0, totalBudgeted - totalReceived);

    const set = (id,val) => { const el=document.getElementById(id); if(el) el.textContent = val; };
    set('finReceived', fmtMoney(totalReceived));
    set('finPending', fmtMoney(totalPending));
    set('finTotal', fmtMoney(totalBudgeted));
    set('finCount', `${db.budgets.length} ${db.budgets.length===1?'orçamento':'orçamentos'}`);

    const tbody = document.getElementById('budgetTableBody');
    const empty = document.getElementById('budgetEmpty');
    if(tbody){
      if(!list.length){
        tbody.innerHTML = '';
        if(empty) empty.classList.remove('hidden');
      } else {
        if(empty) empty.classList.add('hidden');
        tbody.innerHTML = list.map(b => {
          const c = getClient(b.clientId);
          const pending = Math.max(0, Number(b.total||0) - Number(b.paid||0));
          const status = b.status || (pending<=0 && Number(b.total||0)>0 ? 'Pago' : 'Pendente');
          return `<tr>
            <td>${escapeHtml(fmtDate(b.date))}</td>
            <td>${escapeHtml(c?.name || 'Cliente removido')}</td>
            <td>${escapeHtml(b.description || 'Orçamento')}</td>
            <td class="num">${fmtMoney(b.total)}</td>
            <td class="num">${fmtMoney(b.paid)}</td>
            <td class="num">${fmtMoney(pending)}</td>
            <td>${statusPill(status)}</td>
            <td class="nowrap">
              <button class="mini-btn" onclick="generateBudgetPDF('${b.id}')" title="Gerar PDF"><i data-lucide="file-text"></i></button>
              <button class="mini-btn" onclick="openBudgetModal('${b.id}')" title="Editar"><i data-lucide="pencil"></i></button>
              <button class="mini-btn" onclick="deleteBudget('${b.id}')" title="Excluir"><i data-lucide="trash-2"></i></button>
            </td>
          </tr>`;
        }).join('');
      }
    }
    refreshIcons();
    renderBudgetDocs();
  }

  function getBudgetDocs(){
    return Array.isArray(db.budgetDocs) ? db.budgetDocs.slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))) : [];
  }

  function renderBudgetDocs(){
    const el = document.getElementById('budgetDocsList');
    if(!el) return;
    const docs = getBudgetDocs();
    if(!docs.length){
      el.innerHTML = `<div class="empty" style="padding:18px 10px"><div class="empty-icon"><i data-lucide="file-text"></i></div><div class="empty-title">Nenhum PDF de orçamento gerado</div><div class="empty-text">Gere o PDF pelo botão na tabela. O histórico fica salvo com data de criação e modificação.</div></div>`;
      refreshIcons();
      return;
    }
    el.innerHTML = docs.map(d => {
      const b = (db.budgets||[]).find(x=>x.id===d.budgetId);
      const c = b ? getClient(b.clientId) : null;
      const name = d.fileName || `orcamento-${(c?.name||d.clientName||'cliente').replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.pdf`;
      const when = d.updatedAt && d.updatedAt !== d.createdAt
        ? `Criado: ${escapeHtml(fmtDateTime(d.createdAt))} • Modificado: ${escapeHtml(fmtDateTime(d.updatedAt))}`
        : `Criado: ${escapeHtml(fmtDateTime(d.createdAt))}`;
      return `<div class="list-item">
        <div class="li-icon blue"><i data-lucide="file-text"></i></div>
        <div class="li-body">
          <div class="li-title">${escapeHtml(name)}</div>
          <div class="li-sub">${escapeHtml(c?.name || d.clientName || 'Cliente')} • ${when}</div>
        </div>
        <div class="li-meta" style="gap:6px;display:flex;align-items:center">
          ${(d.dataUrl || d.overlay) ? `<button class="mini-btn" onclick="downloadBudgetDoc('${d.id}')" title="Baixar/Abrir PDF"><i data-lucide="download"></i></button>` : ''}
          <button class="mini-btn" onclick="regenerateBudgetDoc('${d.id}')" title="Gerar novamente"><i data-lucide="refresh-cw"></i></button>
          <button class="mini-btn" onclick="deleteBudgetDoc('${d.id}')" title="Excluir registro"><i data-lucide="trash-2"></i></button>
        </div>
      </div>`;
    }).join('');
    refreshIcons();
  }

  function deleteBudgetDoc(id){
    if(!confirmDialog('Excluir este registro de PDF?')) return;
    db.budgetDocs = (db.budgetDocs||[]).filter(d=>d.id!==id);
    saveDB();
    renderBudgetDocs();
    showToast('Registro de PDF excluído.', 'success');
  }

  async function downloadBudgetDoc(id){
    const d = (db.budgetDocs||[]).find(x=>x.id===id);
    if(!d || (!d.dataUrl && !d.overlay)){ showToast('Arquivo não encontrado neste registro.', 'error'); return; }
    let href = d.dataUrl;
    if(d.overlay){
      try {
        const templateBytes = await loadQuoteTemplatePdf();
        href = pdfToDataUrl(mergeQuoteTemplatePdf(templateBytes, d.overlay));
      } catch(e) {
        console.warn('Falha ao remontar PDF do histórico.', e);
        showToast('Não foi possível abrir o PDF deste registro.', 'error'); return;
      }
    }
    const a = document.createElement('a');
    a.href = href;
    a.download = d.fileName || 'orcamento.pdf';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function regenerateBudgetDoc(id){
    const d = (db.budgetDocs||[]).find(x=>x.id===id);
    if(!d || !d.budgetId){ showToast('Orçamento original não encontrado.', 'error'); return; }
    generateBudgetPDF(d.budgetId, d.id);
  }

  function escapePdfText(str){
    return String(str||'')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/\r/g, ' ')
      .replace(/\n/g, ' ')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, function(ch){
        const map = { 'á':'a','à':'a','ã':'a','â':'a','ä':'a','Á':'A','À':'A','Ã':'A','Â':'A','Ä':'A','é':'e','è':'e','ê':'e','ë':'e','É':'E','È':'E','Ê':'E','Ë':'E','í':'i','ì':'i','î':'i','ï':'i','Í':'I','Ì':'I','Î':'I','Ï':'I','ó':'o','ò':'o','õ':'o','ô':'o','ö':'o','Ó':'O','Ò':'O','Õ':'O','Ô':'O','Ö':'O','ú':'u','ù':'u','û':'u','ü':'u','Ú':'U','Ù':'U','Û':'U','Ü':'U','ç':'c','Ç':'C','ñ':'n','Ñ':'N','º':'o','ª':'a','°':'o','–':'-','—':'-','“':'"','”':'"','‘':"'",'’':"'" };
        return map[ch] || ' ';
      });
  }

  function buildSimpleBudgetPdf({company, tech, client, budget}){
    const lines = [];
    const W = 595, H = 842;
    const left = 48;
    let y = 800;
    const add = (text, size=11, dy=16, font='F1') => {
      const t = escapePdfText(text);
      lines.push(`BT /${font} ${size} Tf 1 0 0 1 ${left} ${y.toFixed(1)} Tm (${t}) Tj ET`);
      y -= dy;
    };
    const addRight = (text, size=10, yy=y, font='F1') => {
      const t = escapePdfText(text);
      const x = Math.max(left, W - 48 - (t.length * size * 0.5));
      lines.push(`BT /${font} ${size} Tf 1 0 0 1 ${x.toFixed(1)} ${yy.toFixed(1)} Tm (${t}) Tj ET`);
    };
    const hr = () => { lines.push(`0.85 G ${left} ${(y+6).toFixed(1)} ${W-left*2} 0.5 re f 0 G`); y -= 10; };

    lines.push(`0.16 0.58 0.90 rg ${left} ${y-6} 8 28 re f 0 G`);
    lines.push(`BT /F2 20 Tf 1 0 0 1 ${left+16} ${y+4} Tm (${escapePdfText(company || 'Victor Refrigerações')}) Tj ET`);
    lines.push(`BT /F1 10 Tf 1 0 0 1 ${left+16} ${y-12} Tm (${escapePdfText('Orçamento de serviço / manutenção')}) Tj ET`);
    addRight(`Data: ${fmtDate(budget.date || todayISO())}`, 10, y+4, 'F1');
    addRight(`Nº: ${String(budget.id||'').slice(-6).toUpperCase()}`, 10, y-10, 'F1');
    y -= 42;
    hr();

    add('DADOS DO CLIENTE', 11, 18, 'F2');
    add(`Cliente: ${client?.name || '-'}`, 10, 14);
    add(`Telefone: ${client?.phone || '-'}`, 10, 14);
    add(`Endereço: ${[client?.address, client?.city].filter(Boolean).join(', ') || '-'}`, 10, 14);
    y -= 4; hr();

    add('DADOS DO ORÇAMENTO', 11, 18, 'F2');
    add(`Descrição: ${budget.description || 'Serviço de climatização/refrigeração'}`, 10, 14);
    add(`Status: ${budget.status || 'Pendente'}    Forma de pagamento: ${budget.paymentMethod || '-'}`, 10, 14);
    add(`Responsável/Técnico: ${tech || '-'}`, 10, 14);
    y -= 4; hr();

    add('VALORES', 11, 18, 'F2');
    const col1 = left; const col2 = 320;
    const row = (label, value) => {
      lines.push(`BT /F1 10 Tf 1 0 0 1 ${col1} ${y.toFixed(1)} Tm (${escapePdfText(label)}) Tj ET`);
      lines.push(`BT /F2 11 Tf 1 0 0 1 ${col2} ${y.toFixed(1)} Tm (${escapePdfText(value)}) Tj ET`);
      y -= 18;
    };
    row('Mão de obra:', fmtMoney(budget.labor || 0));
    row('Materiais:', fmtMoney(budget.materials || 0));
    row('Valor total:', fmtMoney(budget.total || 0));
    row('Valor pago:', fmtMoney(budget.paid || 0));
    row('Valor pendente:', fmtMoney(Math.max(0, Number(budget.total||0) - Number(budget.paid||0))));
    y -= 6; hr();

    add('OBSERVAÇÕES', 11, 18, 'F2');
    const notes = String(budget.notes || 'Sem observações.').trim();
    const maxChars = 86;
    const noteLines = [];
    for(let i=0;i<notes.length;i+=maxChars) noteLines.push(notes.slice(i,i+maxChars));
    noteLines.slice(0,6).forEach(n => add(n, 10, 14));
    y -= 10; hr();

    add('Assinatura do cliente: ____________________________________________', 10, 16);
    add('Assinatura do técnico: ____________________________________________', 10, 16);
    y -= 8;
    lines.push(`BT /F1 8 Tf 1 0 0 1 ${left} 40 Tm (${escapePdfText('Gerado por Victor Refrigerações App em ' + fmtDateTime(nowISO()) + ' | Registro interno para histórico/contestação de preço.')}) Tj ET`);

    const content = lines.join('\n');
    const contentBytes = unescape(encodeURIComponent(content)).length;

    const objects = [];
    const addObj = (str) => { objects.push(str); return objects.length; };
    const font1 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const font2 = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const contentObjNum = addObj(null);
    const pageObjNum = addObj(null);
    const pagesObjNum = addObj(null);
    const catalogObjNum = addObj(null);

    objects[contentObjNum-1] = `<< /Length ${contentBytes} >>\nstream\n${content}\nendstream`;
    objects[pageObjNum-1] = `<< /Type /Page /Parent ${pagesObjNum} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >> >> /Contents ${contentObjNum} 0 R >>`;
    objects[pagesObjNum-1] = `<< /Type /Pages /Kids [${pageObjNum} 0 R] /Count 1 >>`;
    objects[catalogObjNum-1] = `<< /Type /Catalog /Pages ${pagesObjNum} 0 R >>`;

    let pdf = '%PDF-1.4\n%\xFF\xFF\xFF\xFF\n';
    const offsets = [0];
    for(let i=0;i<objects.length;i++){
      offsets.push(pdf.length);
      pdf += `${i+1} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length+1}\n`;
    pdf += `0000000000 65535 f \n`;
    for(let i=1;i<offsets.length;i++){
      pdf += String(offsets[i]).padStart(10,'0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objects.length+1} /Root ${catalogObjNum} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
    return pdf;
  }

  function pdfToDataUrl(pdfString){
    const bytes = new Uint8Array(pdfString.length);
    for(let i=0;i<pdfString.length;i++) bytes[i] = pdfString.charCodeAt(i) & 0xff;
    let binary = '';
    const chunk = 0x8000;
    for(let i=0;i<bytes.length;i+=chunk){
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i+chunk));
    }
    return 'data:application/pdf;base64,' + btoa(binary);
  }

  async function generateBudgetPDF(budgetId, existingDocId=null){
    const b = (db.budgets||[]).find(x=>x.id===budgetId);
    if(!b){ showToast('Orçamento não encontrado.', 'error'); return; }
    const c = getClient(b.clientId) || {};
    const company = (db.settings?.companyName || 'Victor Refrigerações').trim();
    const phone = (db.settings?.businessPhone || '').trim();
    const tech = (typeof getProfile==='function' ? (getProfile().name || '') : (db.settings?.userName || '')).trim();
    try{
      let pdf = null;
      let overlay = null;
      try{
        const templateBytes = await loadQuoteTemplatePdf();
        overlay = buildTemplateBudgetOverlay({company, phone, tech, client:c, budget:b});
        pdf = mergeQuoteTemplatePdf(templateBytes, overlay);
      }catch(tplErr){
        console.warn('Template PDF indisponível, usando PDF simples.', tplErr);
        overlay = null;
        pdf = buildSimpleBudgetPdf({company, tech, client:c, budget:b});
      }
      const dataUrl = pdfToDataUrl(pdf);
      const safeName = (c.name || 'cliente').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-+|-+$/g,'').toLowerCase() || 'cliente';
      const datePart = String(b.date || todayISO()).slice(0,10);
      const fileName = `orcamento-${safeName}-${datePart}.pdf`;
      const now = nowISO();
      db.budgetDocs = Array.isArray(db.budgetDocs) ? db.budgetDocs : [];
      let doc = null;
      if(existingDocId) doc = db.budgetDocs.find(d=>d.id===existingDocId);
      if(doc){
        doc.updatedAt = now;
        doc.fileName = fileName;
        // PDF do template: guarda só o overlay (leve); o arquivo completo é remontado do template no download
        doc.dataUrl = overlay ? '' : dataUrl;
        doc.overlay = overlay || '';
        doc.templatePdf = !!overlay;
        doc.budgetId = b.id;
        doc.clientName = c.name || '';
        doc.total = Number(b.total||0);
      } else {
        doc = { id: uid(), budgetId: b.id, clientName: c.name || '', fileName, createdAt: now, updatedAt: now, dataUrl: overlay ? '' : dataUrl, overlay: overlay || '', templatePdf: !!overlay, total: Number(b.total||0) };
        db.budgetDocs.unshift(doc);
      }
      b.updatedAt = now;
      b.lastPdfAt = now;
      saveDB();
      renderBudgetDocs();

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('PDF do orçamento gerado e salvo no histórico.', 'success');
    }catch(e){
      console.error('generateBudgetPDF', e);
      try{
        const html = buildTemplatePrintableHtml({company, phone, tech, client:c, budget:b});
        const blob = new Blob([html], {type:'text/html;charset=utf-8'});
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        showToast('Não foi possível gerar PDF direto. Abri versão para impressão/salvar como PDF.', 'warning', 5000);
      }catch(e2){
        showToast('Falha ao gerar PDF do orçamento.', 'error');
      }
    }
  }

  function buildBudgetPrintableHtml({company, tech, client, budget}){
    const pending = Math.max(0, Number(budget.total||0)-Number(budget.paid||0));
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orçamento - ${escapeHtml(client?.name||'Cliente')}</title>
    <style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{margin:0 0 4px 0;font-size:24px}.muted{color:#555}.box{border:1px solid #ccc;border-radius:8px;padding:14px;margin:14px 0}.row{display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px dashed #ddd}.row:last-child{border-bottom:none}.label{font-weight:700}.total{font-size:18px;font-weight:800}.small{font-size:12px;color:#555;margin-top:18px} @media print{button{display:none}}</style></head>
    <body>
      <button onclick="window.print()" style="padding:10px 14px;margin-bottom:12px">Imprimir / Salvar PDF</button>
      <h1>${escapeHtml(company||'Victor Refrigerações')}</h1>
      <div class="muted">Orçamento de serviço / manutenção</div>
      <div class="box">
        <div class="row"><span class="label">Cliente</span><span>${escapeHtml(client?.name||'-')}</span></div>
        <div class="row"><span class="label">Telefone</span><span>${escapeHtml(client?.phone||'-')}</span></div>
        <div class="row"><span class="label">Endereço</span><span>${escapeHtml([client?.address,client?.city].filter(Boolean).join(', ')||'-')}</span></div>
        <div class="row"><span class="label">Data</span><span>${escapeHtml(fmtDate(budget.date||todayISO()))}</span></div>
        <div class="row"><span class="label">Técnico</span><span>${escapeHtml(tech||'-')}</span></div>
      </div>
      <div class="box">
        <div class="row"><span class="label">Descrição</span><span>${escapeHtml(budget.description||'-')}</span></div>
        <div class="row"><span class="label">Mão de obra</span><span>${escapeHtml(fmtMoney(budget.labor||0))}</span></div>
        <div class="row"><span class="label">Materiais</span><span>${escapeHtml(fmtMoney(budget.materials||0))}</span></div>
        <div class="row"><span class="label">Total</span><span class="total">${escapeHtml(fmtMoney(budget.total||0))}</span></div>
        <div class="row"><span class="label">Pago</span><span>${escapeHtml(fmtMoney(budget.paid||0))}</span></div>
        <div class="row"><span class="label">Pendente</span><span>${escapeHtml(fmtMoney(pending))}</span></div>
        <div class="row"><span class="label">Status</span><span>${escapeHtml(budget.status||'-')}</span></div>
        <div class="row"><span class="label">Pagamento</span><span>${escapeHtml(budget.paymentMethod||'-')}</span></div>
      </div>
      <div class="box"><div class="label" style="margin-bottom:8px">Observações</div><div>${escapeHtml(budget.notes||'Sem observações.').replace(/\n/g,'<br>')}</div></div>
      <div class="small">Gerado por Victor Refrigerações App em ${escapeHtml(fmtDateTime(nowISO()))}. Registro interno para histórico/contestação de preço.</div>
    </body></html>`;
  }
