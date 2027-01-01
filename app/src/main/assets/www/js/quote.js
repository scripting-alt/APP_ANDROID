  /* ==========================================================
     Orçamento no padrão do PDF (SERVIÇOS / MATERIAIS / CONDIÇÕES)
     Usa o arquivo orcamento-template.pdf como base e preenche
     somente os itens efetivamente utilizados no orçamento.
     ========================================================== */

  const QUOTE_SERVICES = [
    { key:'instalacao', label:'Instalação de ar-condicionado', desc:'Fixação das unidades, ligação e teste de funcionamento', unit:'serv.', priceKey:'instalacao' },
    { key:'montagem', label:'Montagem de ar-condicionado', desc:'Montagem do aparelho e de seus componentes', unit:'serv.', priceKey:'montagem' },
    { key:'higienizacao', label:'Higienização', desc:'Limpeza de filtros, serpentina e carenagem', unit:'serv.', priceKey:'higienizacao' },
    { key:'pontoEnergia', label:'Ponto de energia (quando não houver)', desc:'Somente se o local ainda não tiver o ponto', unit:'un.', priceKey:'pontoEnergia' },
    { key:'cargaGas', label:'Carga de gás', desc:'Reposição do gás refrigerante', unit:'carga', priceKey:'cargaGas' },
    { key:'taxaVisita', label:'Taxa de visita', desc:'Ida até o local para avaliação', unit:'visita', priceKey:'taxaVisita' },
    { key:'deslocamento', label:'Deslocamento para outra cidade', desc:'Cobrado por quilômetro rodado', unit:'km', priceKey:'deslocamentoKm' },
    { key:'outroServico', label:'Outro serviço', desc:'', unit:'serv.', priceKey:null }
  ];

  const QUOTE_MATERIALS = [
    { key:'tubulacaoCobre', label:'Tubulação de cobre', unit:'m', priceKey:'tubulacaoCobre' },
    { key:'isolamentoTermico', label:'Isolamento térmico', unit:'m', priceKey:'isolamentoTermico' },
    { key:'caboPP', label:'Cabo PP', unit:'m', priceKey:'caboPP' },
    { key:'suporteCondensadora', label:'Suporte da condensadora', unit:'un.', priceKey:'suporteCondensadora' },
    { key:'disjuntor', label:'Disjuntor', unit:'un.', priceKey:'disjuntor' },
    { key:'outroMaterial', label:'Outro material', unit:'un.', priceKey:null }
  ];

  const QUOTE_PROCEDURES = [
    'Instalação das unidades interna e externa',
    'Teste de vazamento',
    'Vácuo na tubulação',
    'Teste de funcionamento',
    'Limpeza de filtros e serpentina',
    'Instalação da tubulação'
  ];

  const QUOTE_EQUIP_TYPES = ['Split', 'Inverter', 'Janela'];
  const QUOTE_VOLTAGES = ['110 V', '220 V'];
  const QUOTE_PAYMENTS = [
    { key:'pix', label:'Pix' },
    { key:'din', label:'Dinheiro' },
    { key:'deb', label:'Débito' },
    { key:'cre', label:'Crédito' }
  ];

  function quoteServiceByKey(key){ return QUOTE_SERVICES.find(s => s.key === key || (key === 'deslocamentoKm' && s.key === 'deslocamento')) || QUOTE_SERVICES[QUOTE_SERVICES.length - 1]; }
  function quoteMaterialByKey(key){ return QUOTE_MATERIALS.find(m => m.key === key) || QUOTE_MATERIALS[QUOTE_MATERIALS.length - 1]; }

  function addDaysISO(iso, days){
    const base = String(iso || todayISO()).slice(0,10);
    const d = new Date(base + 'T12:00:00');
    if(isNaN(d.getTime())) return base;
    d.setDate(d.getDate() + Math.max(0, Number(days) || 0));
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off*60000).toISOString().slice(0,10);
  }

  function normalizeQuoteFromBudget(b){
    const tpl = getQuoteTemplate();
    const raw = (b && b.quote && typeof b.quote === 'object') ? b.quote : {};
    const num = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
    let services, materials;

    if(Array.isArray(raw.services) || Array.isArray(raw.materials)){
      services = (Array.isArray(raw.services) ? raw.services : []).map(it => {
        if(!it) return null;
        const def = quoteServiceByKey(it.key);
        return {
          key: def.key,
          desc: it.key === 'outroServico' ? String(it.desc || '') : '',
          unit: def.unit,
          qty: num(it.qty),
          unitPrice: num(it.unitPrice)
        };
      }).filter(it => it && it.qty > 0);
      materials = (Array.isArray(raw.materials) ? raw.materials : []).map(it => {
        if(!it) return null;
        const def = quoteMaterialByKey(it.key);
        return {
          key: def.key,
          desc: it.key === 'outroMaterial' ? String(it.desc || '') : '',
          unit: def.unit,
          qty: num(it.qty),
          unitPrice: num(it.unitPrice)
        };
      }).filter(it => it && it.qty > 0);
    } else {
      // Orçamentos criados antes do template: preserva os valores em linhas genéricas
      services = [];
      materials = [];
      const labor = num(b && b.labor);
      const mat = num(b && b.materials);
      const total = num(b && b.total);
      if(labor > 0 || (!mat && total > 0)){
        services.push({ key:'outroServico', desc: String((b && b.description) || 'Serviço de climatização'), unit:'serv.', qty:1, unitPrice: labor || total });
      }
      if(mat > 0){
        materials.push({ key:'outroMaterial', desc:'Materiais', unit:'un.', qty:1, unitPrice: mat });
      }
    }

    let payments = Array.isArray(raw.payments) ? raw.payments.filter(k => QUOTE_PAYMENTS.some(p => p.key === k)) : [];
    if(!payments.length && b && b.paymentMethod){
      const pm = String(b.paymentMethod).toLowerCase();
      if(pm.includes('pix')) payments.push('pix');
      if(pm.includes('dinheiro') || pm.includes('espécie')) payments.push('din');
      if(pm.includes('débito') || pm.includes('debito')) payments.push('deb');
      if(pm.includes('crédito') || pm.includes('credito') || pm.includes('cartão')) payments.push('cre');
    }

    return {
      number: String(raw.number || '').trim(),
      date: String((b && b.date) || raw.date || todayISO()).slice(0,10),
      validityDate: String(raw.validityDate || '').trim() || (Number(raw.validityDays) >= 0 ? addDaysISO((b && b.date) || todayISO(), raw.validityDays) : addDaysISO((b && b.date) || todayISO(), tpl.validityDays)),
      equip: String(raw.equip || '').trim(),
      equipType: QUOTE_EQUIP_TYPES.includes(raw.equipType) ? raw.equipType : '',
      voltage: QUOTE_VOLTAGES.includes(raw.voltage) ? raw.voltage : '',
      ambient: String(raw.ambient || '').trim(),
      services,
      materials,
      procedures: Array.isArray(raw.procedures) ? raw.procedures.map(Number).filter(n => n >= 0 && n < QUOTE_PROCEDURES.length) : [],
      warranty: String(raw.warranty !== undefined ? raw.warranty : tpl.warranty).trim(),
      executionDeadline: String(raw.executionDeadline !== undefined ? raw.executionDeadline : tpl.executionDeadline).trim(),
      payments,
      installments: String(raw.installments || '').trim(),
      notes: String((b && b.notes) || raw.notes || '').trim()
    };
  }

  function calcQuoteTotals(quote){
    const sv = (quote.services || []).reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
    const mt = (quote.materials || []).reduce((s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0), 0);
    return { services: sv, materials: mt, total: sv + mt };
  }

  /* ---------- Helpers de PDF (WinAnsi / Helvetica) ---------- */

  function escapePdfWinAnsi(str){
    const extra = {
      '€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,'ˆ':0x88,'‰':0x89,
      'Š':0x8A,'‹':0x8B,'Œ':0x8C,'Ž':0x8E,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,
      '–':0x96,'—':0x97,'˜':0x98,'™':0x99,'š':0x9A,'›':0x9B,'œ':0x9C,'ž':0x9E,'Ÿ':0x9F,
      '¨':0xA8,'ª':0xAA,'¬':0xAC,'¯':0xAF,'°':0xB0,'±':0xB1,'²':0xB2,'³':0xB3,'´':0xB4,
      'µ':0xB5,'¶':0xB6,'·':0xB7,'¸':0xB8,'¹':0xB9,'º':0xBA,'»':0xBB,'¼':0xBC,'½':0xBD,
      '¾':0xBE,'¿':0xBF,'À':0xC0,'Á':0xC1,'Â':0xC2,'Ã':0xC3,'Ä':0xC4,'Å':0xC5,'Æ':0xC6,
      'Ç':0xC7,'È':0xC8,'É':0xC9,'Ê':0xCA,'Ë':0xCB,'Ì':0xCC,'Í':0xCD,'Î':0xCE,'Ï':0xCF,
      'Ð':0xD0,'Ñ':0xD1,'Ò':0xD2,'Ó':0xD3,'Ô':0xD4,'Õ':0xD5,'Ö':0xD6,'×':0xD7,'Ø':0xD8,
      'Ù':0xD9,'Ú':0xDA,'Û':0xDB,'Ü':0xDC,'Ý':0xDD,'Þ':0xDE,'ß':0xDF,'à':0xE0,'á':0xE1,
      'â':0xE2,'ã':0xE3,'ä':0xE4,'å':0xE5,'æ':0xE6,'ç':0xE7,'è':0xE8,'é':0xE9,'ê':0xEA,
      'ë':0xEB,'ì':0xEC,'í':0xED,'î':0xEE,'ï':0xEF,'ð':0xF0,'ñ':0xF1,'ò':0xF2,'ó':0xF3,
      'ô':0xF4,'õ':0xF5,'ö':0xF6,'÷':0xF7,'ø':0xF8,'ù':0xF9,'ú':0xFA,'û':0xFB,'ü':0xFC,
      'ý':0xFD,'þ':0xFE,'ÿ':0xFF
    };
    let out = '';
    const s = String(str == null ? '' : str);
    for(let i=0;i<s.length;i++){
      let code = s.charCodeAt(i);
      if(code === 0x5C){ out += '\\\\'; continue; }
      if(code === 0x28){ out += '\\('; continue; }
      if(code === 0x29){ out += '\\)'; continue; }
      if(code >= 0x20 && code <= 0x7E){ out += s[i]; continue; }
      const mapped = extra[s[i]];
      if(mapped !== undefined) code = mapped;
      else if(code > 0xFF) code = 0x3F; // '?'
      if(code < 0x20 || code === 0x7F || code === 0xAD) code = 0x20;
      out += String.fromCharCode(code);
    }
    return out;
  }

  // Larguras aproximadas (pontos) para Helvetica / Helvetica-Bold, usadas no alinhamento à direita e quebra de linha
  const PDF_HELV_WIDTHS = {
    ' ':0.278,'!':0.278,'"':0.355,'#':0.556,'$':0.556,'%':0.889,'&':0.667,"'":0.191,
    '(':0.333,')':0.333,'*':0.389,'+':0.584,',':0.278,'-':0.333,'.':0.278,'/':0.278,
    '0':0.556,'1':0.556,'2':0.556,'3':0.556,'4':0.556,'5':0.556,'6':0.556,'7':0.556,
    '8':0.556,'9':0.556,':':0.278,';':0.278,'<':0.584,'=':0.584,'>':0.584,'?':0.556,
    '@':1.015,'A':0.667,'B':0.667,'C':0.722,'D':0.722,'E':0.667,'F':0.611,'G':0.778,
    'H':0.722,'I':0.278,'J':0.5,'K':0.667,'L':0.556,'M':0.833,'N':0.722,'O':0.778,
    'P':0.667,'Q':0.778,'R':0.722,'S':0.667,'T':0.611,'U':0.722,'V':0.667,'W':0.944,
    'X':0.667,'Y':0.667,'Z':0.611,'[':0.278,'\\':0.278,']':0.278,'^':0.469,'_':0.556,
    '`':0.333,'a':0.556,'b':0.556,'c':0.5,'d':0.556,'e':0.556,'f':0.278,'g':0.556,
    'h':0.556,'i':0.222,'j':0.222,'k':0.5,'l':0.222,'m':0.833,'n':0.556,'o':0.556,
    'p':0.556,'q':0.556,'r':0.333,'s':0.5,'t':0.278,'u':0.556,'v':0.5,'w':0.722,
    'x':0.5,'y':0.5,'z':0.5,'{':0.334,'|':0.26,'}':0.334,'~':0.584
  };

  function pdfTextWidth(str, size, bold){
    const s = String(str || '');
    let w = 0;
    for(let i=0;i<s.length;i++){
      const c = s[i];
      w += (PDF_HELV_WIDTHS[c] !== undefined ? PDF_HELV_WIDTHS[c] : 0.556) * (bold ? 1.05 : 1);
    }
    return w * size;
  }

  function pdfWrapLines(str, maxWidth, size, bold, maxLines){
    const words = String(str || '').replace(/\r/g,'').split(/\n/);
    const lines = [];
    for(const para of words){
      let cur = '';
      for(const word of para.split(/\s+/)){
        const test = cur ? cur + ' ' + word : word;
        if(cur && pdfTextWidth(test, size, bold) > maxWidth){
          lines.push(cur);
          cur = word;
        } else cur = test;
      }
      if(cur) lines.push(cur);
    }
    return maxLines ? lines.slice(0, maxLines) : lines;
  }

  const QUOTE_PDF_COLORS = {
    navy: '.043137 .164706 .356863',
    blue: '.039216 .321569 .741176',
    gray: '.290196 .333333 .407843',
    line: '.788235 .839216 .917647',
    headBg: '.890196 .921569 .972549',
    boxBg: '.933333 .956863 .992157',
    white: '1 1 1'
  };

  function buildTemplateBudgetPdf(templateBytes, opts){
    return mergeQuoteTemplatePdf(templateBytes, buildTemplateBudgetOverlay(opts));
  }

  function buildTemplateBudgetOverlay(opts){
    const q = normalizeQuoteFromBudget(opts.budget);
    const totals = calcQuoteTotals(q);
    const cmds = [];
    const C = QUOTE_PDF_COLORS;

    const text = (x, y, str, size, font, color) => {
      const t = escapePdfWinAnsi(str);
      if(!t) return;
      cmds.push(`BT /${font||'F1'} ${size} Tf ${color||C.navy} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${t}) Tj ET`);
    };
    const rightText = (xRight, y, str, size, font, color) => {
      const t = escapePdfWinAnsi(str);
      if(!t) return;
      const x = xRight - pdfTextWidth(String(str||''), size, font === 'F2' || font === 'F3');
      cmds.push(`BT /${font||'F1'} ${size} Tf ${color||C.navy} rg 1 0 0 1 ${Math.max(34, x).toFixed(2)} ${y.toFixed(2)} Tm (${t}) Tj ET`);
    };
    const fill = (x, y, w, h, color) => cmds.push(`${color} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    const line = (x1, y1, x2, y2, color) => cmds.push(`${color||C.line} RG .7 w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    const checkbox = (x, y, checked) => {
      cmds.push(`1 1 1 rg ${x.toFixed(2)} ${y.toFixed(2)} 9 9 re f`);
      line(x, y, x+9, y, C.line); line(x, y+9, x+9, y+9, C.line);
      line(x, y, x, y+9, C.line); line(x+9, y, x+9, y+9, C.line);
      if(checked) text(x+1.9, y+1.6, 'X', 8, 'F2', C.blue);
    };

    // 1) Limpa região variável do template (corpo + informações + condições)
    //    Mantém: topo/logo/dados do cliente (y >= 642.9) e barra final "Obrigado pela preferência!"
    fill(30, 154.9, 535.2756, 488.0, C.white);   // corpo: 154.9 .. 642.9
    fill(30, 76.0, 535.2756, 79.0, C.white);     // informações adicionais: 76 .. 155
    fill(30, 27.8898, 535.2756, 48.0, C.white);  // condições: 27.89 .. 75.89

    // 2) Cabeçalho: preenche somente campos com valor
    text(221.2, 738.5, opts.phone || '', 8.5, 'F1');
    text(449.5, 780.5, q.number || '', 8.5, 'F1');
    text(461.5, 760.5, fmtDate(q.date), 8.5, 'F1');
    text(478.1, 740.5, q.validityDate ? fmtDate(q.validityDate) : '', 8.5, 'F1');
    text(80.2, 704.5, opts.client?.name || '', 8.5, 'F1');
    text(90.6, 687.5, opts.client?.address || '', 8.5, 'F1');
    text(426.8, 687.5, opts.client?.phone || '', 8.5, 'F1');
    text(80.2, 670.5, opts.client?.city || '', 8.5, 'F1');
    text(458.0, 670.5, q.equip, 8.5, 'F1');

    const typeX = [44, 106, 168];
    QUOTE_EQUIP_TYPES.forEach((label, i) => {
      checkbox(typeX[i], 649.9, q.equipType === label);
      text(typeX[i] + 13, 651.9, label, 8, 'F1');
    });
    text(239, 651.9, 'Tensão:', 8.5, 'F2');
    const voltX = [282, 332];
    QUOTE_VOLTAGES.forEach((label, i) => {
      checkbox(voltX[i], 649.9, q.voltage === label);
      text(voltX[i] + 13, 651.9, label, 8, 'F1');
    });
    text(389, 651.9, 'Ambiente:', 8.5, 'F2');
    text(435.6, 652.5, q.ambient, 8.5, 'F1');

    // 3) Corpo dinâmico
    let y = 642.8898;
    const headerBar = (title) => {
      fill(34, y-19, 527.2756, 19, C.headBg);
      text(44, y-13.0, title, 11, 'F2');
      y -= 19;
    };
    const colHeaders = () => {
      text(44, y-7.8, 'Descrição', 8, 'F2');
      text(314, y-7.8, 'Unid.', 8, 'F2');
      text(359, y-7.8, 'Qtd.', 8, 'F2');
      text(404, y-7.8, 'Preço unit. (R$)', 8, 'F2');
      text(489, y-7.8, 'Valor (R$)', 8, 'F2');
      line(34, y-15, 561.2756, y-15);
      y -= 15;
    };
    const fmtNum = (v) => {
      const n = Number(v || 0);
      return n.toLocaleString('pt-BR', { minimumFractionDigits:2, maximumFractionDigits:2 });
    };

    if(q.services.length){
      headerBar('SERVIÇOS');
      colHeaders();
      q.services.forEach(it => {
        const def = quoteServiceByKey(it.key);
        const label = it.key === 'outroServico' ? (it.desc || def.label) : def.label;
        const desc = it.key === 'outroServico' ? '' : def.desc;
        const val = Number(it.qty || 0) * Number(it.unitPrice || 0);
        text(44, y-10, label, 8.5, 'F2');
        if(desc) text(44, y-17.5, desc, 7, 'F1', C.gray);
        text(314, y-11, def.unit, 8, 'F1', C.gray);
        text(357, y-10, String(it.qty).replace('.', ','), 8.5, 'F1');
        text(402, y-10, fmtNum(it.unitPrice), 8.5, 'F1');
        rightText(558.3, y-10, fmtNum(val), 8.5, 'F1');
        line(34, y-22, 561.2756, y-22);
        y -= 22;
      });
      if(q.procedures.length){
        text(44, y-10, 'Procedimentos (marque os que serão feitos):', 8, 'F2');
        y -= 18;
        const procX = [44, 234, 424];
        q.procedures.forEach((idx, pos) => {
          const col = pos % 3;
          if(pos > 0 && col === 0) y -= 14;
          checkbox(procX[col], y-9, true);
          text(procX[col] + 13, y-7, QUOTE_PROCEDURES[idx], 8, 'F1');
        });
        y -= 14;
      }
      text(44, y-8, 'Subtotal serviços', 9, 'F3');
      text(470, y-8, 'R$', 9, 'F2');
      rightText(558.3, y-8, fmtNum(totals.services), 9, 'F2');
      y -= 20;
    }

    if(q.materials.length){
      headerBar('MATERIAIS');
      colHeaders();
      q.materials.forEach(it => {
        const def = quoteMaterialByKey(it.key);
        const label = it.key === 'outroMaterial' ? (it.desc || def.label) : def.label;
        const val = Number(it.qty || 0) * Number(it.unitPrice || 0);
        text(44, y-10.5, label, 8.5, 'F1');
        text(314, y-10.5, def.unit, 8, 'F1', C.gray);
        text(357, y-10.5, String(it.qty).replace('.', ','), 8.5, 'F1');
        text(402, y-10.5, fmtNum(it.unitPrice), 8.5, 'F1');
        rightText(558.3, y-10.5, fmtNum(val), 8.5, 'F1');
        line(34, y-17.5, 561.2756, y-17.5);
        y -= 17.5;
      });
      text(44, y-8, 'Subtotal materiais', 9, 'F3');
      text(470, y-8, 'R$', 9, 'F2');
      rightText(558.3, y-8, fmtNum(totals.materials), 9, 'F2');
      y -= 20;
    }

    // BARRA VALOR TOTAL
    fill(34, y-28, 527.2756, 28, C.navy);
    text(44, y-19, 'VALOR TOTAL', 14, 'F2', C.white);
    text(464, y-19, 'R$', 12, 'F2', C.white);
    // caixa branca arredondada do valor
    cmds.push(`${C.white} rg 487 ${(y-25).toFixed(2)} m 553.2756 ${(y-25).toFixed(2)} l 554.934 ${(y-25).toFixed(2)} 556.2756 ${(y-23.6686).toFixed(2)} 556.2756 ${(y-22).toFixed(2)} c 556.2756 ${(y-10).toFixed(2)} l 556.2756 ${(y-8.3314).toFixed(2)} 554.934 ${(y-7).toFixed(2)} 553.2756 ${(y-7).toFixed(2)} c 487 ${(y-7).toFixed(2)} l 485.3416 ${(y-7).toFixed(2)} 484 ${(y-8.3314).toFixed(2)} 484 ${(y-10).toFixed(2)} c 484 ${(y-22).toFixed(2)} l 484 ${(y-23.6686).toFixed(2)} 485.3416 ${(y-25).toFixed(2)} 487 ${(y-25).toFixed(2)} c h f`);
    rightText(553, y-19, fmtNum(totals.total), 11, 'F2', C.navy);

    // 4) Informações adicionais (somente campos preenchidos)
    const hasWarrantyRow = !!(q.warranty || q.executionDeadline);
    const hasPaymentRow = !!(q.payments.length || q.installments);
    const hasNotes = !!q.notes;
    if(hasWarrantyRow || hasPaymentRow || hasNotes){
      let iy = 154.8898;
      text(44, iy, 'Informações adicionais', 10.5, 'F2');
      line(34, iy-6, 561.2756, iy-6, C.navy);
      iy -= 21;
      if(hasWarrantyRow){
        if(q.warranty){ text(44, iy, 'Garantia:', 8.5, 'F2'); text(86.3, iy, q.warranty, 8.5, 'F1'); }
        if(q.executionDeadline){ text(309, iy, 'Prazo de execução:', 8.5, 'F2'); text(393.4, iy, q.executionDeadline, 8.5, 'F1'); }
        line(44, iy-3, 551.2756, iy-3);
        iy -= 17;
      }
      if(hasPaymentRow){
        text(44, iy, 'Pagamento:', 8.5, 'F2');
        QUOTE_PAYMENTS.forEach((p, i) => {
          const px = [109, 174, 239, 304][i];
          const on = q.payments.includes(p.key);
          checkbox(px, iy-2, on);
          text(px + 13, iy, p.label, 8, 'F1');
        });
        if(q.installments){ text(384, iy, 'Parcelas:', 8.5, 'F2'); text(426.8, iy, q.installments, 8.5, 'F1'); }
        iy -= 17;
      }
      if(hasNotes){
        text(44, iy, 'Observações:', 8.5, 'F2');
        line(105.219, iy-3, 551.2756, iy-3);
        iy -= 14;
        const noteLines = pdfWrapLines(q.notes, 500, 8.5, false, Math.max(0, Math.floor((iy - 82) / 12)));
        noteLines.forEach(nl => { text(44, iy, nl, 8.5, 'F1'); iy -= 12; });
      }
    }

    // 5) Condições (apenas as aplicáveis ao que foi cobrado)
    const usesCopper = q.materials.some(m => m.key === 'tubulacaoCobre' || m.key === 'isolamentoTermico');
    const usesTravel = q.services.some(s => s.key === 'deslocamento');
    const conditions = [];
    if(q.validityDate) conditions.push('Valores válidos até a data de validade informada neste orçamento.');
    conditions.push('Serviços ou materiais adicionais são combinados com o cliente antes da execução.');
    if(usesCopper && usesTravel) conditions.push('Cobre e isolamento são cobrados pela metragem utilizada; deslocamento, pelos quilômetros rodados.');
    else if(usesCopper) conditions.push('Cobre e isolamento são cobrados conforme a metragem utilizada.');
    else if(usesTravel) conditions.push('Deslocamento é cobrado conforme os quilômetros rodados.');

    cmds.push(`${C.boxBg} rg 40 27.88976 m 555.2756 27.88976 l 558.5924 27.88976 561.2756 30.57296 561.2756 33.88976 c 561.2756 69.88976 l 561.2756 73.20656 558.5924 75.88976 555.2756 75.88976 c 40 75.88976 l 36.6832 75.88976 34 73.20656 34 69.88976 c 34 33.88976 l 34 30.57296 36.6832 27.88976 40 27.88976 c h f`);
    text(44, 64.88976, 'CONDIÇÕES', 8.5, 'F2', C.blue);
    const condStart = 53.88976;
    conditions.slice(0, 3).forEach((c, i) => text(44, condStart - i*10, '•  ' + c, 7.5, 'F1', C.gray));

    return cmds.join('\n');
  }

  function mergeQuoteTemplatePdf(templateBytes, overlay){
    const src = String(templateBytes || '');
    // Localiza o objeto /Page e o xref original
    let pageNum = 221, pageDict = '';
    const reObj = /(\d+) 0 obj\s*<<([\s\S]*?)>>\s*endobj/g;
    let m;
    while((m = reObj.exec(src)) !== null){
      if(/\/Type\s*\/Page\b/.test(m[2]) && !/\/Type\s*\/Pages\b/.test(m[2])){
        pageNum = Number(m[1]); pageDict = m[2]; break;
      }
    }
    let maxNum = 226;
    const reAll = /(\d+) 0 obj\b/g;
    while((m = reAll.exec(src)) !== null){ const n = Number(m[1]); if(n > maxNum) maxNum = n; }
    const rootMatch = /\/Root\s+(\d+)\s+0\s+R/.exec(src.slice(src.lastIndexOf('trailer')));
    const rootNum = rootMatch ? Number(rootMatch[1]) : 222;
    const prevMatch = /startxref\s+(\d+)/.exec(src);
    const prevXref = prevMatch ? Number(prevMatch[1]) : 0;
    if(!prevXref || !pageDict) throw new Error('Template PDF inválido.');

    const overlayNum = maxNum + 1;
    let newPageDict = pageDict.replace(/\/Annots\s*\[[\s\S]*?\]/g, '');
    newPageDict = newPageDict.replace(/\/Contents\s+(\d+)\s+0\s+R/, (all, contentNum) => `/Contents [${contentNum} 0 R ${overlayNum} 0 R]`);
    if(!/\/Contents\s*\[/.test(newPageDict)) newPageDict += `\n/Contents [225 0 R ${overlayNum} 0 R]`;

    // Catálogo sem /AcroForm: o PDF gerado fica pronto (não editável como formulário vazio)
    const catalogMatch = new RegExp('(' + rootNum + ' 0 obj\\s*<<)([\\s\\S]*?)(>>\\s*endobj)').exec(src);
    const newCatalogDict = catalogMatch ? catalogMatch[2].replace(/\/AcroForm\s+\d+\s+0\s+R/g, '') : '';

    const base = src.endsWith('\n') ? src : src + '\n';
    let pdf = base;
    const offsets = {};
    offsets[overlayNum] = pdf.length;
    pdf += `${overlayNum} 0 obj\n<< /Length ${overlay.length} >>\nstream\n${overlay}\nendstream\nendobj\n`;
    offsets[pageNum] = pdf.length;
    pdf += `${pageNum} 0 obj\n<<${newPageDict}>>\nendobj\n`;
    if(newCatalogDict){
      offsets[rootNum] = pdf.length;
      pdf += `${rootNum} 0 obj\n<<${newCatalogDict}>>\nendobj\n`;
    }

    const updated = Object.keys(offsets).map(Number).sort((a,b)=>a-b);
    const xrefStart = pdf.length;
    pdf += 'xref\n';
    updated.forEach(n => { pdf += `${n} 1\n` + String(offsets[n]).padStart(10,'0') + ' 00000 n \n'; });
    pdf += `trailer\n<< /Size ${overlayNum + 1} /Root ${rootNum} 0 R /Prev ${prevXref} >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    return pdf;
  }

  let quoteTemplatePdfCache = null;
  let quoteTemplatePdfPromise = null;

  function loadQuoteTemplatePdf(){
    if(quoteTemplatePdfCache) return Promise.resolve(quoteTemplatePdfCache);
    if(quoteTemplatePdfPromise) return quoteTemplatePdfPromise;
    quoteTemplatePdfPromise = fetch('orcamento-template.pdf')
      .then(r => { if(!r.ok) throw new Error('template HTTP ' + r.status); return r.arrayBuffer(); })
      .then(buf => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        const chunk = 0x8000;
        for(let i=0;i<bytes.length;i+=chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i+chunk));
        quoteTemplatePdfCache = bin;
        return bin;
      })
      .catch(e => { quoteTemplatePdfPromise = null; throw e; });
    return quoteTemplatePdfPromise;
  }

  // Versão HTML para impressão (fallback caso o navegador não abra o PDF)
  function buildTemplatePrintableHtml(opts){
    const q = normalizeQuoteFromBudget(opts.budget);
    const totals = calcQuoteTotals(q);
    const esc2 = escapeHtml;
    const row = (a,b,c,d,e) => `<tr><td>${esc2(a||'')}</td><td>${esc2(b||'')}</td><td>${esc2(c||'')}</td><td>${esc2(d||'')}</td><td>${esc2(e||'')}</td></tr>`;
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Orçamento - ${esc2(opts.client?.name||'Cliente')}</title>
    <style>body{font-family:Arial,sans-serif;margin:20px;color:#0b2b5b;font-size:12px}h1{margin:0;font-size:22px}h2{background:#e3eaf8;padding:6px;font-size:13px;margin:16px 0 0}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #c9d6ea;padding:5px;text-align:left}th{font-size:11px}td:nth-child(n+3),th:nth-child(n+3){text-align:right}.total{background:#0b2b5b;color:#fff;padding:10px;font-size:16px;font-weight:bold;margin-top:14px}.cond{background:#eef4fd;padding:10px;margin-top:14px;font-size:11px}@media print{button{display:none}}</style></head>
    <body><button onclick="window.print()" style="padding:8px 14px;margin-bottom:12px">Imprimir / Salvar PDF</button>
    <h1>${esc2(opts.company||'Victor Refrigerações')}</h1>
    <div>Telefone/WhatsApp: ${esc2(opts.phone||'')} • Orçamento Nº ${esc2(q.number||'')} • Data: ${esc2(fmtDate(q.date))} • Validade: ${esc2(fmtDate(q.validityDate))}</div>
    <p>Cliente: ${esc2(opts.client?.name||'-')}<br>Endereço: ${esc2(opts.client?.address||'-')} • Telefone: ${esc2(opts.client?.phone||'-')}<br>Cidade: ${esc2(opts.client?.city||'-')} • Aparelho/BTUs: ${esc2(q.equip||'-')}</p>
    ${q.services.length ? `<h2>SERVIÇOS</h2><table><tr><th>Descrição</th><th>Unid.</th><th>Qtd.</th><th>Preço unit.</th><th>Valor</th></tr>${q.services.map(it=>{const d=quoteServiceByKey(it.key);return row(it.key==='outroServico'?(it.desc||d.label):d.label,d.unit,Number(it.qty).toLocaleString('pt-BR'),fmtMoney(it.unitPrice),fmtMoney(Number(it.qty)*Number(it.unitPrice)));}).join('')}</table><p>Subtotal serviços: ${esc2(fmtMoney(totals.services))}</p>` : ''}
    ${q.procedures.length ? `<p>Procedimentos: ${esc2(q.procedures.map(i=>QUOTE_PROCEDURES[i]).join(' • '))}</p>` : ''}
    ${q.materials.length ? `<h2>MATERIAIS</h2><table><tr><th>Descrição</th><th>Unid.</th><th>Qtd.</th><th>Preço unit.</th><th>Valor</th></tr>${q.materials.map(it=>{const d=quoteMaterialByKey(it.key);return row(it.key==='outroMaterial'?(it.desc||d.label):d.label,d.unit,Number(it.qty).toLocaleString('pt-BR'),fmtMoney(it.unitPrice),fmtMoney(Number(it.qty)*Number(it.unitPrice)));}).join('')}</table><p>Subtotal materiais: ${esc2(fmtMoney(totals.materials))}</p>` : ''}
    <div class="total">VALOR TOTAL: ${esc2(fmtMoney(totals.total))}</div>
    ${(q.warranty||q.executionDeadline||q.payments.length||q.installments||q.notes) ? `<p>${q.warranty?'Garantia: '+esc2(q.warranty)+'<br>':''}${q.executionDeadline?'Prazo de execução: '+esc2(q.executionDeadline)+'<br>':''}${q.payments.length?'Pagamento: '+esc2(q.payments.map(k=>(QUOTE_PAYMENTS.find(p=>p.key===k)||{}).label).join(', '))+'<br>':''}${q.installments?'Parcelas: '+esc2(q.installments)+'<br>':''}${q.notes?'Observações: '+esc2(q.notes).replace(/\n/g,'<br>'):''}</p>` : ''}
    <div class="cond">CONDIÇÕES<br>${q.validityDate?'• Valores válidos até a data de validade informada neste orçamento.<br>':''}• Serviços ou materiais adicionais são combinados com o cliente antes da execução.${q.materials.some(m=>m.key==='tubulacaoCobre'||m.key==='isolamentoTermico')?'<br>• Cobre e isolamento são cobrados conforme a metragem utilizada.':''}${q.services.some(s=>s.key==='deslocamento')?'<br>• Deslocamento é cobrado conforme os quilômetros rodados.':''}</div>
    <p style="color:#0a52bd;font-weight:bold">Obrigado pela preferência!</p></body></html>`;
  }
