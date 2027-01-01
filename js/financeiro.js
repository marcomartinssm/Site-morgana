/* ==========================================================================
   Financeiro — KPIs por período, gráficos, lançamentos,
   centros de custo e formas de pagamento
   ========================================================================== */

let curPeriod = 'mar';   // trocado pelo mês atual na inicialização (initPeriod)
let transactions = [];     // carregado do Supabase
let txType = 'income';     // tipo do novo lançamento: 'income' | 'expense'
let txFilter = 'todos';    // filtro da lista de lançamentos
let regime = 'competencia';   // 'competencia' (dia do atendimento) | 'caixa' (dia em que o dinheiro entra/sai)
let selCC = null, selFP = null;

// Padrões — substituídos pelos cadastros do Supabase quando existirem
let centros = [
  { id: 'loc',  name: 'Locações',               color: '#f4a5a5', tc: '#8b2020' },
  { id: 'dist', name: 'Distribuição de lucros', color: '#a8c8f0', tc: '#1a4a7a' },
  { id: 'est',  name: 'Estética',               color: '#c8b0e0', tc: '#4a2a70' },
  { id: 'diz',  name: 'Dízimo',                 color: '#6a3d9a', tc: '#fff' },
];
let formasPag = [
  { id: 'pix',  name: 'Pix',               color: '#b8e0c0', tc: '#1a5a2a' },
  { id: 'cred', name: 'Cartão de crédito', color: '#c8dff0', tc: '#1a3a5a' },
  { id: 'bol',  name: 'Boleto',            color: '#d0e8d8', tc: '#2a4a32' },
  { id: 'din',  name: 'Dinheiro',          color: '#1a6a50', tc: '#fff' },
];

// Cores das barras de "Receitas por serviço"
const SVC_COLORS = ['#9b7fa6', '#5c4470', '#8a7a6a', '#7c9cbf', '#4a9068', '#c2b8cc'];

const TX_ICONS = { est: '🔆', loc: '🏠', dist: '💸', diz: '🙏' };

const PERIOD_MAP = {
  jan: { m: 0, label: 'Janeiro' },  fev: { m: 1, label: 'Fevereiro' }, mar: { m: 2, label: 'Março' },
  abr: { m: 3, label: 'Abril' },    mai: { m: 4, label: 'Maio' },      jun: { m: 5, label: 'Junho' },
  jul: { m: 6, label: 'Julho' },    ago: { m: 7, label: 'Agosto' },    set: { m: 8, label: 'Setembro' },
  out: { m: 9, label: 'Outubro' },  nov: { m: 10, label: 'Novembro' }, dez: { m: 11, label: 'Dezembro' },
  ano: { m: -1, label: anoSel + ' — Anual' },
};
const PERIOD_ORDER = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const FALLBACK_CATALOG_ITEM = { name: '—', color: '#eee', tc: '#666' };
const getCC = id => centros.find(c => c.id === id) || FALLBACK_CATALOG_ITEM;
const getFP = id => formasPag.find(f => f.id === id) || FALLBACK_CATALOG_ITEM;
const sumValues = list => list.reduce((a, x) => a + x.v, 0);
const isIncome = x => x.t === 'receita';
// Pendente: receita a receber ou despesa a pagar
const isPending = x => !x.rec;
const isPendingIncome = x => isIncome(x) && !x.rec;
const isPendingExpense = x => !isIncome(x) && !x.rec;
// Chip colorido de centro de custo / forma de pagamento
const catalogChip = (item, cls, selected, onclick) =>
  `<span class="${cls}${selected ? ' sel' : ''}" style="background:${item.color};color:${item.tc}" onclick="${onclick}">${item.name}</span>`;
const brl = v => 'R$ ' + fmtMoney(v);   // sempre com centavos

// ── Cálculos ──
// Dia em que o dinheiro entrou ou saiu do caixa: a data de quitação, ou a do lançamento
const cashDate = x => parseDt(x.quit || x.dt);

// Lançamentos de um período em um regime:
// 'competencia' usa o dia do lançamento; 'caixa' usa o dia da quitação e ignora o que ainda não entrou/saiu
function listByRegime(p, reg) {
  let list = reg === 'caixa' ? transactions.filter(x => !isPending(x)) : transactions;
  if (p === 'ano') return list;
  const { m } = PERIOD_MAP[p];
  return list.filter(x => {
    const d = reg === 'caixa' ? cashDate(x) : parseDt(x.dt);
    return d.getMonth() === m && d.getFullYear() === anoSel;
  });
}

// Receita, despesa e lançamentos de um período (no regime escolhido na tela)
function calcPeriod(p, reg = regime) {
  const list = listByRegime(p, reg);
  return {
    i: sumValues(list.filter(isIncome)),
    e: sumValues(list.filter(x => x.t === 'despesa')),
    list,
  };
}

// Ponte entre os dois regimes no mês: o que saiu para outro mês e o que veio de outros meses
function regimeBridge(p) {
  if (p === 'ano') return null;
  const { m } = PERIOD_MAP[p];
  const noMes = d => d.getFullYear() === anoSel && d.getMonth() === m;
  const r = { compI: 0, compE: 0, caixaI: 0, caixaE: 0, foraI: 0, foraE: 0, veioI: 0, veioE: 0 };
  transactions.forEach(x => {
    const comp = noMes(parseDt(x.dt));
    const cx = !isPending(x) && noMes(cashDate(x));
    const inc = isIncome(x);
    if (comp) inc ? r.compI += x.v : r.compE += x.v;
    if (cx) inc ? r.caixaI += x.v : r.caixaE += x.v;
    if (comp && !cx) inc ? r.foraI += x.v : r.foraE += x.v;   // competência aqui, dinheiro em outro mês (ou pendente)
    if (!comp && cx) inc ? r.veioI += x.v : r.veioE += x.v;   // dinheiro aqui, competência de outro mês
  });
  return r;
}

// Saldo acumulado (fluxo de caixa) desde o saldo inicial até o final do período.
// Pendências (a receber / a pagar) só entram no saldo projetado.
function getSaldoCaixa(p, projetado = false) {
  return transactions.reduce((saldo, x) => {
    if (!projetado && isPending(x)) return saldo;
    if (p !== 'ano') {
      const d = cashDate(x);
      if (d.getFullYear() !== anoSel || d.getMonth() > PERIOD_MAP[p].m) return saldo;
    }
    return saldo + (isIncome(x) ? x.v : -x.v);
  }, saldoInicialDoAno());
}

// Variação em relação ao mês anterior
function getPeriodLabel(p) {
  if (p === 'ano') return { id: 'Anual ' + anoSel, ed: 'Anual ' + anoSel, pd: 'Anual ' + anoSel };
  const prevIdx = PERIOD_ORDER.indexOf(p) - 1;
  if (prevIdx < 0) return { id: 'base ' + anoSel, ed: 'base ' + anoSel, pd: 'base ' + anoSel };

  const c = calcPeriod(p);
  const prev = calcPeriod(PERIOD_ORDER[prevIdx]);
  const prevLabel = PERIOD_MAP[PERIOD_ORDER[prevIdx]].label.slice(0, 3).toLowerCase();
  const pct = (v, r) => r > 0 ? Math.round((v - r) / r * 100) : 0;
  const delta = (cur, before, base) => (cur - before >= 0 ? '▲ ' : '▼ ') + Math.abs(pct(cur, base)) + '% vs ' + prevLabel;
  const liq = c.i - c.e, prevLiq = prev.i - prev.e;
  return {
    id: delta(c.i, prev.i, prev.i),
    ed: delta(c.e, prev.e, prev.e),
    pd: delta(liq, prevLiq, prevLiq || 1),
  };
}

// Barras do gráfico: 4 semanas do mês, ou 4 trimestres no anual
function getBarData(p) {
  if (p === 'ano') {
    return [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11]].map(months => {
      let i = 0, e = 0;
      months.forEach(m => {
        const r = calcPeriod(PERIOD_ORDER[m]);
        i += r.i;
        e += r.e;
      });
      return { i, e };
    });
  }
  const weeks = [{ i: 0, e: 0 }, { i: 0, e: 0 }, { i: 0, e: 0 }, { i: 0, e: 0 }];
  calcPeriod(p).list.forEach(x => {
    const day = (regime === 'caixa' ? cashDate(x) : parseDt(x.dt)).getDate();
    const w = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
    if (isIncome(x)) weeks[w].i += x.v;
    else weeks[w].e += x.v;
  });
  return weeks;
}

// Lançamentos do período selecionado
const periodList = () => calcPeriod(curPeriod).list;
const DIZIMO_PCT = 0.10;                    // 10% do resultado
const DIZIMO_CENTROS = ['loc', 'est'];      // Locações e Estética formam a base
const REGIMES = {
  competencia: { kpi: ['Receita (competência)', 'Despesas (competência)', 'Resultado do mês'], dica: 'Competência: conta pelo dia do atendimento ou do vencimento, mesmo que o dinheiro entre ou saia em outro mês.' },
  caixa: { kpi: ['Entradas (caixa)', 'Saídas (caixa)', 'Resultado de caixa'], dica: 'Caixa: conta pelo dia em que o dinheiro entrou ou saiu. O que está a receber ou a pagar não aparece aqui.' },
  dizimo: { kpi: [], dica: 'Dízimo: 10% do resultado de Locações e Estética no mês escolhido, para realizar no mês seguinte. A base usa a competência.' },
};

// Base do dízimo: receitas menos despesas de Locações e Estética, pela competência
function dizimoDoPeriodo(p) {
  const list = listByRegime(p, 'competencia').filter(x => DIZIMO_CENTROS.includes(x.cc));
  const receitas = sumValues(list.filter(isIncome));
  const despesas = sumValues(list.filter(x => x.t === 'despesa'));
  const base = receitas - despesas;
  return { receitas, despesas, base, dizimo: Math.max(0, base * DIZIMO_PCT) };
}

// Mês seguinte ao escolhido (é quando o dízimo é realizado)
function mesSeguinte(p) {
  if (p === 'ano') return null;
  const i = PERIOD_ORDER.indexOf(p);
  return i < 11 ? { p: PERIOD_ORDER[i + 1], label: PERIOD_MAP[PERIOD_ORDER[i + 1]].label, ano: anoSel }
                : { p: 'jan', label: 'Janeiro', ano: anoSel + 1 };
}

// Dízimo já lançado em um mês (centro de custo Dízimo)
function dizimoLancado(p) {
  if (!p) return 0;
  return sumValues(listByRegime(p, 'competencia').filter(x => x.cc === 'diz' && x.t === 'despesa'));
}

// Procedimento de cada receita gerada por um atendimento concluído: { idDaReceita: 'Remoção micropig.' }
function apptSvcByTxId() {
  const map = {};
  Object.values(apptsByDate).forEach(arr => arr.forEach(a => {
    if (a.txId) map[String(a.txId)] = a.svc;
  }));
  return map;
}

// ── Ano, período e seções ──
// Desenha os botões de ano. O ano em uso fica em destaque; os outros ficam
// disponíveis para consulta, sem tirar o ano corrente da frente.
function renderYearBars() {
  const html = ANOS.map(a =>
    `<button class="yr-btn${a === anoSel ? ' active' : ''}" data-ano="${a}" onclick="setAno(${a})">${a}</button>`).join('');
  ['yearBarFin', 'yearBarPainel'].forEach(id => { if ($(id)) $(id).innerHTML = html; });
}

// Troca o ano do financeiro e do painel de uma vez só
function setAno(ano) {
  if (ano === anoSel) return;
  anoSel = ano;
  PERIOD_MAP.ano.label = ano + ' — Anual';
  document.querySelectorAll('.ptab-year').forEach(t => { t.textContent = ano; });
  renderYearBars();
  const p = periodoDeAbertura();
  abrirPeriodo('#finTabs', p, setPeriod);
  abrirPeriodo('#pnTabs', p, setPainelPeriod);
}

// Mês corrente quando o ano escolhido é o de hoje; o ano inteiro nos demais
function periodoDeAbertura() {
  const hoje = new Date();
  return hoje.getFullYear() === anoSel ? PERIOD_ORDER[hoje.getMonth()] : 'ano';
}

function abrirPeriodo(escopo, p, fn) {
  const tab = document.querySelector(`${escopo} .ptab[data-p="${p}"]`);
  if (tab) fn(p, tab);
}

// O financeiro abre no mês atual; em outro ano, abre no anual
function initPeriod() {
  curPeriod = periodoDeAbertura();
  document.querySelectorAll('#finTabs .ptab').forEach(t =>
    t.classList.toggle('active', t.dataset.p === curPeriod));
}

// Aba do período atual, mesmo antes do primeiro clique
const periodTab = () => document.querySelector('#finTabs .ptab.active')
                     || document.querySelector(`#finTabs .ptab[data-p="${curPeriod}"]`)
  || document.querySelectorAll('.ptab')[PERIOD_ORDER.indexOf(curPeriod)]
  || document.querySelector('.ptab-year');

function renderFinanceiro() {
  setPeriod(curPeriod, periodTab());
  renderTxFilters();
  renderTxList();
}

function setRegime(r, el) {
  regime = r;
  document.querySelectorAll('.rg-btn').forEach(b => b.classList.remove('active'));
  if (el) el.classList.add('active');
  $('regimeHint').textContent = REGIMES[r].dica;

  // A tela do dízimo substitui os indicadores e as seções
  const soDizimo = r === 'dizimo';
  document.querySelector('.kpi-grid').hidden = soDizimo;
  document.querySelector('.stabs').hidden = soDizimo;
  $('regimeBridge').hidden = soDizimo;
  $('addForm').hidden = soDizimo;
  document.querySelectorAll('.fin-section').forEach(sec => { sec.hidden = soDizimo; });
  $('dizimoPanel').hidden = !soDizimo;
  if (soDizimo) {
    renderDizimo(curPeriod);
    return;
  }
  document.querySelectorAll('.regime-badge').forEach(b => {
    b.textContent = r === 'caixa' ? 'caixa' : 'competência';
    b.classList.toggle('is-caixa', r === 'caixa');
  });
  setPeriod(curPeriod, periodTab());
}

// Linha que explica a diferença entre competência e caixa no mês
function renderRegimeBridge(p) {
  const b = regimeBridge(p);
  const box = $('regimeBridge');
  if (!b || (Math.abs(b.compI - b.caixaI) < 0.01 && Math.abs(b.compE - b.caixaE) < 0.01)) {
    box.innerHTML = '';
    return;
  }
  const linha = (titulo, comp, fora, veio, caixa) => `
    <div class="bridge-line">
      <span class="bridge-tag">${titulo}</span>
      <span class="bridge-step">competência <b>R$ ${fmtMoney(comp)}</b></span>
      ${fora >= 0.01 ? `<span class="bridge-step neg">− R$ ${fmtMoney(fora)} em outro mês ou em aberto</span>` : ''}
      ${veio >= 0.01 ? `<span class="bridge-step pos">+ R$ ${fmtMoney(veio)} de meses anteriores</span>` : ''}
      <span class="bridge-step">caixa <b>R$ ${fmtMoney(caixa)}</b></span>
    </div>`;
  box.innerHTML = `
    <div class="bridge">
      <div class="bridge-head">${icon('refresh')} Competência x caixa em ${PERIOD_MAP[p].label}</div>
      ${Math.abs(b.compI - b.caixaI) >= 0.01 ? linha('Entradas', b.compI, b.foraI, b.veioI, b.caixaI) : ''}
      ${Math.abs(b.compE - b.caixaE) >= 0.01 ? linha('Saídas', b.compE, b.foraE, b.veioE, b.caixaE) : ''}
    </div>`;
}

function setPeriod(p, el) {
  if (!el) return;
  document.querySelectorAll('#finTabs .ptab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  curPeriod = p;

  const c = calcPeriod(p);
  const lucro = c.i - c.e;
  const rotulos = REGIMES[regime].kpi;
  $('kILabel').textContent = rotulos[0];
  $('kELabel').textContent = rotulos[1];
  $('kPLabel').textContent = rotulos[2];
  $('kI').textContent = 'R$ ' + fmtMoney(c.i);
  $('kE').textContent = 'R$ ' + fmtMoney(c.e);
  $('kP').textContent = (lucro >= 0 ? '+R$ ' : '-R$ ') + fmtMoney(Math.abs(lucro));
  $('kP').style.color = lucro >= 0 ? 'var(--success)' : 'var(--danger)';
  const saldo = getSaldoCaixa(p);
  const saldoProjetado = getSaldoCaixa(p, true);
  $('kT').textContent = 'R$ ' + fmtMoney(saldo);

  const lbl = getPeriodLabel(p);
  $('kId').textContent = lbl.id;
  $('kEd').textContent = lbl.ed;
  $('kPd').textContent = lbl.pd;
  $('kTd').textContent =
    Math.abs(saldoProjetado - saldo) >= 0.01 ? 'Projetado: R$ ' + fmtMoney(saldoProjetado) :
    p === 'jan' ? 'Saldo inicial de ' + anoSel + ': R$ ' + fmtMoney(saldoInicialDoAno()) :
    p === 'ano' ? 'Acumulado ' + anoSel :
    'Acumulado até ' + PERIOD_MAP[p].label.slice(0, 3);

  const labels = p === 'ano' ? ['Q1', 'Q2', 'Q3', 'Q4'] : ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'];
  renderBars(getBarData(p), labels);
  renderRegimeBridge(p);
  if (regime === 'dizimo') renderDizimo(p);
  renderSvcs();
  renderFPDonut();
  renderCCSummary();
  if ($('fsec-lancamentos').classList.contains('active')) renderTxList();
  if ($('fsec-centros').classList.contains('active')) renderCCDetail();
  if ($('fsec-pagamentos').classList.contains('active')) renderFPDetail();
}

function setFinSection(section, el) {
  document.querySelectorAll('.stab').forEach(t => t.classList.remove('active'));
  if (el) el.classList.add('active');
  document.querySelectorAll('.fin-section').forEach(x => x.classList.remove('active'));
  $('fsec-' + section).classList.add('active');

  if (section === 'lancamentos') { renderTxList(); renderTxFilters(); }
  if (section === 'centros') { renderCCDetail(); renderCatalogManage('cc'); }
  if (section === 'pagamentos') { renderFPDetail(); renderCatalogManage('fp'); }
}

// ── Dízimo ──
function renderDizimo(p) {
  const d = dizimoDoPeriodo(p);
  const prox = mesSeguinte(p);
  const jaLancado = prox ? dizimoLancado(prox.p) : 0;
  const mesBase = p === 'ano' ? anoSel + ' inteiro' : PERIOD_MAP[p].label;

  $('dzEyebrow').textContent = prox
    ? 'A realizar em ' + prox.label + (prox.ano !== anoSel ? ' de ' + prox.ano : '')
    : 'Dízimo do ano';
  $('dzValor').textContent = 'R$ ' + fmtMoney(d.dizimo);
  $('dzSub').textContent = '10% do resultado de Locações e Estética em ' + mesBase;

  const linha = (rotulo, valor, cls = '') =>
    `<div class="dz-line"><span>${rotulo}</span><b class="${cls}">R$ ${fmtMoney(valor)}</b></div>`;
  $('dzBreak').innerHTML =
    linha('Receitas de Locações e Estética', d.receitas, 'text-pos')
    + linha('Despesas de Locações e Estética', d.despesas, 'text-neg')
    + `<div class="dz-line dz-line-total"><span>Base de cálculo</span><b>R$ ${fmtMoney(d.base)}</b></div>`
    + linha('Dízimo (10%)', d.dizimo);

  $('dzStatus').innerHTML = !prox ? ''
    : jaLancado > 0
      ? `<div class="dz-status ok">${icon('check')} Já lançado em ${prox.label}: R$ ${fmtMoney(jaLancado)}${Math.abs(jaLancado - d.dizimo) >= 0.01 ? ' · diferença de R$ ' + fmtMoney(Math.abs(jaLancado - d.dizimo)) : ''}</div>`
      : `<div class="dz-status pend">${icon('clock')} Ainda não lançado em ${prox.label}</div>`;

  // Histórico: base de cada mês, 10% e o que foi lançado no mês seguinte
  const linhas = PERIOD_ORDER.map(mes => {
    const calc = dizimoDoPeriodo(mes);
    const seg = mesSeguinte(mes);
    return { mes, calc, lancado: dizimoLancado(seg && seg.ano === anoSel ? seg.p : null), seg };
  }).filter(l => l.calc.receitas || l.calc.despesas || l.lancado);

  $('dzHist').innerHTML = `
    <div class="dz-hist-head"><span>Mês da base</span><span>Base</span><span>Dízimo (10%)</span><span>Lançado no mês seguinte</span></div>
    ${linhas.map(l => {
      const dif = l.lancado - l.calc.dizimo;
      return `
      <div class="dz-hist-row${l.mes === p ? ' is-atual' : ''}">
        <span>${PERIOD_MAP[l.mes].label}</span>
        <span>R$ ${fmtMoney(l.calc.base)}</span>
        <span>R$ ${fmtMoney(l.calc.dizimo)}</span>
        <span>${l.lancado ? 'R$ ' + fmtMoney(l.lancado) + (Math.abs(dif) >= 0.01 ? ` <i class="${dif > 0 ? 'text-pos' : 'text-neg'}">(${dif > 0 ? '+' : '−'}R$ ${fmtMoney(Math.abs(dif))})</i>` : '') : '—'}</span>
      </div>`;
    }).join('')}`;
}

// ── Visão geral ──
function renderBars(weeks, labels) {
  const max = Math.max(...weeks.map(x => x.i), 1);
  $('barChart').innerHTML = weeks.map((x, i) => `
    <div class="bar-group">
      <div class="bar-wrap">
        <div class="bar bi" style="height:${Math.round(x.i / max * 100)}%"></div>
        <div class="bar be" style="height:${Math.round(x.e / max * 100)}%"></div>
      </div>
      <div class="bar-lbl">${labels[i]}</div>
    </div>`).join('');
}

function renderSvcs() {
  const svcMap = apptSvcByTxId();
  const tot = {};
  periodList().filter(isIncome).forEach(x => {
    // Atendimento concluído traz o procedimento; lançamento avulso entra pelo centro de custo
    const label = svcMap[String(x.id)] || getCC(x.cc).name;
    tot[label] = (tot[label] || 0) + x.v;
  });

  const total = Object.values(tot).reduce((a, b) => a + b, 0);
  if (!total) {
    $('svcList').innerHTML = '<div class="card-empty">Sem receitas neste período.</div>';
    return;
  }
  const ordered = Object.entries(tot).sort((a, b) => b[1] - a[1]);
  const linhas = ordered.slice(0, 5);
  const resto = ordered.slice(5).reduce((s, [, v]) => s + v, 0);
  if (resto > 0) linhas.push(['Outros', resto]);

  $('svcList').innerHTML = linhas.map(([nome, v], i) => {
    const pct = Math.round(v / total * 100);
    return `
    <div class="svc-item" title="R$ ${fmtMoney(v)}">
      <span class="svc-name">${nome}</span>
      <div class="svc-bg"><div class="svc-fill" style="width:${pct}%;background:${SVC_COLORS[i % SVC_COLORS.length]}"></div></div>
      <span class="svc-pct">${pct}%</span>
    </div>`;
  }).join('');
}

// Rosca de receitas por forma de pagamento (SVG)
function renderFPDonut() {
  const tot = {};
  formasPag.forEach(f => { tot[f.id] = 0; });
  periodList().filter(isIncome).forEach(x => { if (tot[x.fp] !== undefined) tot[x.fp] += x.v; });
  const soma = Object.values(tot).reduce((a, b) => a + b, 0);
  const total = soma || 1;

  const R = 36, r = 20, C = 45;
  const pt = (radius, ang) => (C + radius * Math.cos(ang)).toFixed(1) + ',' + (C + radius * Math.sin(ang)).toFixed(1);
  let ang = -Math.PI / 2, paths = '';
  formasPag.forEach(f => {
    const pct = tot[f.id] / total;
    const end = ang + pct * 2 * Math.PI;
    const large = pct * 2 * Math.PI > Math.PI ? 1 : 0;
    if (pct > 0.01) {
      paths += `<path d="M${pt(R, ang)} A${R},${R} 0 ${large},1 ${pt(R, end)} L${pt(r, end)} A${r},${r} 0 ${large},0 ${pt(r, ang)} Z" fill="${f.color}" stroke="#fff" stroke-width="1"/>`;
    }
    ang = end;
  });
  $('fpDonut').innerHTML = paths;

  if (!soma) {
    $('fpLegend').innerHTML = '<div class="card-empty">Sem receitas neste período.</div>';
    return;
  }
  $('fpLegend').innerHTML = formasPag.map(f => `
    <div class="fp-leg-item">
      <div class="fp-leg-dot" style="background:${f.color}"></div>
      <span class="fp-leg-name">${f.name}</span>
      <span class="fp-leg-pct">${Math.round(tot[f.id] / total * 100)}%</span>
    </div>`).join('');
}

function renderCCSummary() {
  const tot = {};
  centros.forEach(c => { tot[c.id] = 0; });
  periodList().filter(x => x.t === 'despesa').forEach(x => { if (tot[x.cc] !== undefined) tot[x.cc] += x.v; });
  const soma = Object.values(tot).reduce((a, b) => a + b, 0);
  const total = soma || 1;
  if (!soma) {
    $('ccSummary').innerHTML = '<div class="card-empty">Sem despesas neste período.</div>';
    return;
  }

  $('ccSummary').innerHTML = centros.map(cc => {
    const pct = Math.round(tot[cc.id] / total * 100);
    return `
      <div class="cc-sum-card">
        <span class="pill" style="background:${cc.color};color:${cc.tc}">${cc.name}</span>
        <div class="cc-sum-val">${brl(tot[cc.id])}</div>
        <div class="cc-sum-pct">${pct}% das despesas</div>
        <div class="cc-sum-bar"><div class="cc-sum-fill" style="width:${pct}%;background:${cc.color}"></div></div>
      </div>`;
  }).join('');
}

// ── Novo lançamento ──
function toggleAddForm() {
  const form = $('addForm');
  form.classList.toggle('open');
  if (form.classList.contains('open')) {
    $('fDt').value = fmtDateKey(new Date());
    selCC = null;
    selFP = null;
    renderFormChips();
    setTxType(txType);
  }
}

function renderFormChips() {
  $('formCCChips').innerHTML = centros.map(c => catalogChip(c, 'cc-chip', selCC === c.id, `selCC='${c.id}';renderFormChips()`)).join('');
  $('formFPChips').innerHTML = formasPag.map(f => catalogChip(f, 'fp-chip', selFP === f.id, `selFP='${f.id}';renderFormChips()`)).join('');
}

function setTxType(t) {
  txType = t;
  $('btnI').className = 'type-btn' + (t === 'income' ? ' ti' : '');
  $('btnE').className = 'type-btn' + (t === 'expense' ? ' te' : '');
  // Situação inicial: receitas a receber, despesas já pagas
  $('fSit').innerHTML = t === 'income'
    ? '<option value="pendente">A receber</option><option value="quitado">Recebido</option>'
    : '<option value="quitado">Pago</option><option value="pendente">A pagar</option>';
}

function afterTxChange() {
  setPeriod(curPeriod, periodTab());
  renderTxList();
}

function addTx() {
  const desc = $('fDesc').value.trim();
  const val = parseFloat($('fVal').value);
  if (!desc || !val) return;

  const dt = $('fDt').value;
  const novo = {
    id: 'tx' + Date.now(),
    t: txType === 'income' ? 'receita' : 'despesa',
    d: desc,
    cc: selCC || 'est',
    fp: selFP || 'pix',
    v: val,
    dt: dt ? fmtDateBR(dt) : 'hoje',
    ic: TX_ICONS[selCC] || '📋',
    parc: $('fParc').value,
    rec: $('fSit').value === 'quitado',
  };
  transactions.unshift(novo);
  sbAddTx(novo);

  toggleAddForm();
  $('fDesc').value = '';
  $('fVal').value = '';
  afterTxChange();
}

// Centro de custo da receita de um agendamento: locação ou estética
const apptCostCenter = appt =>
  (PROCS_CENTRO_LOCACAO.includes(appt.svc_key) || /^loca/i.test(appt.svc || '') ? 'loc' : 'est');

// Receita lançada automaticamente ao concluir um agendamento
function addApptIncome(appt, dateKey, valor) {
  const cc = apptCostCenter(appt);
  const novo = {
    id: 'tx' + Date.now(),
    t: 'receita',
    d: appt.name + ' · ' + appt.svc,
    cc,
    fp: appt.fpag || 'pix',
    v: valor,
    dt: fmtDateBR(dateKey),
    ic: TX_ICONS[cc] || '📋',
    parc: 'À vista',
    rec: false,
  };
  transactions.unshift(novo);
  sbAddTx(novo);
  if (curPage === 'fin') afterTxChange();
  return novo;
}

// Receita de um atendimento concluído: pelo vínculo salvo ou, nos antigos, pela descrição e data
function findApptIncome(appt, dateKey) {
  if (appt.txId) return transactions.find(t => t.id === appt.txId) || null;
  return transactions.find(t => isIncome(t) && t.d === appt.name + ' · ' + appt.svc && t.dt === fmtDateBR(dateKey)) || null;
}

function deleteTx(id) {
  if (!confirm('Excluir este lançamento?')) return;
  const idx = transactions.findIndex(x => x.id === id);
  if (idx >= 0) transactions.splice(idx, 1);
  sbDeleteTx(id);
  afterTxChange();
}

// ── Lançamentos ──
function renderTxFilters() {
  const chip = item => {
    const active = txFilter === item.id;
    const style = active ? ` style="background:${item.color};color:${item.tc};border-color:${item.color}"` : '';
    return `<div class="tx-filter-chip${active ? ' active' : ''}"${style} onclick="setTxFilter('${item.id}',this)">${item.name}</div>`;
  };
  $('ccFilterChips').innerHTML = centros.map(chip).join('');
  $('fpFilterChips').innerHTML = formasPag.map(chip).join('');
}

function setTxFilter(f, el) {
  txFilter = f;
  document.querySelectorAll('.tx-filter-chip').forEach(c => {
    c.classList.remove('active');
    c.removeAttribute('style');
  });
  const item = centros.find(x => x.id === f) || formasPag.find(x => x.id === f);
  if (item) el.style.cssText = `background:${item.color};color:${item.tc};border-color:${item.color}`;
  el.classList.add('active');
  renderTxList();
  renderTxFilters();
}

function renderTxList() {
  const periodList = calcPeriod(curPeriod).list;
  const pendentes = listByRegime(curPeriod, 'competencia');   // pendência é sempre vista pela competência
  renderTxSummary(pendentes.filter(isPendingIncome), pendentes.filter(isPendingExpense));

  let list = periodList;
  if (txFilter === 'income') list = list.filter(isIncome);
  else if (txFilter === 'expense') list = list.filter(x => x.t === 'despesa');
  else if (txFilter === 'pendente') list = list.filter(isPendingIncome);
  else if (txFilter === 'apagar') list = list.filter(isPendingExpense);
  else if (txFilter !== 'todos') list = list.filter(x => x.cc === txFilter || x.fp === txFilter);

  // Receitas primeiro; cada grupo em ordem de data
  list = [...list].sort((a, b) => a.t === b.t ? parseDt(a.dt) - parseDt(b.dt) : (isIncome(a) ? -1 : 1));

  if (!list.length) {
    $('txList').innerHTML = '<div class="tx-empty">Nenhum lançamento para este período</div>';
    return;
  }

  let lastType = null;
  $('txList').innerHTML = list.map(x => {
    const cc = getCC(x.cc), fp = getFP(x.fp);
    const income = isIncome(x);
    let sep = '';
    if (x.t !== lastType) {
      lastType = x.t;
      const porCaixa = regime === 'caixa';
      sep = `<div class="tx-sep">${income ? 'Receitas' : 'Despesas'} — por ${porCaixa ? 'data de quitação' : (income ? 'competência' : 'vencimento')}</div>`;
    }
    const pending = isPending(x);
    const receiptBadge = pending
      ? `<span class="mini-badge mini-badge-pending">${income ? 'A receber' : 'A pagar'}</span>`
      : `<button class="mini-badge mini-badge-received" onclick="undoReceipt('${x.id}')" title="Quitado em ${x.quit || x.dt} — clique para desmarcar">${icon('check')}${income ? 'Recebido' : 'Pago'}</button>`;
    const confirmLabel = income ? 'Confirmar recebimento' : 'Confirmar pagamento';
    const signed = income ? x.v : -x.v;   // despesa com valor negativo na planilha vira entrada
    return sep + `
      <div class="tx-item">
        <div class="tx-icon ${income ? 'ico-i' : 'ico-e'}">${x.ic}</div>
        <div class="fill">
          <div class="tx-name">${x.d}</div>
          <div class="tx-sub">
            ${receiptBadge}
            <span class="mini-badge" style="background:${cc.color};color:${cc.tc}">${cc.name}</span>
            <span class="mini-badge" style="background:${fp.color};color:${fp.tc}">${fp.name}</span>
            ${x.parc && !/^[AÀ] vista$/.test(x.parc) ? `<span class="mini-badge mini-badge-gold">${x.parc}</span>` : ''}
          </div>
        </div>
        ${pending ? `<button class="tx-receive" onclick="openReceiptModal('${x.id}')" title="${confirmLabel}">${icon('checkCircle')}<span>${confirmLabel}</span></button>` : ''}
        <div class="tx-amount">
          <div class="${income ? 'tv-i' : 'tv-e'}">${signed >= 0 ? '+' : '-'}${brl(Math.abs(signed))}</div>
          <div class="tx-date">Comp. ${x.dt}</div>
          ${x.rec && x.quit && x.quit !== x.dt ? `<div class="tx-date tx-date-cash">Caixa ${x.quit}</div>` : ''}
        </div>
        ${x.id ? `<button class="tx-edit" onclick="openEditTx('${x.id}')" title="Editar lançamento">${icon('pencil')}</button>` : ''}
        ${x.id ? `<button class="tx-del" onclick="deleteTx('${x.id}')" title="Excluir">${icon('trash')}</button>` : ''}
      </div>`;
  }).join('');
}

// ── Confirmação de recebimento (receitas) e de pagamento (despesas) ──
let receiptTxId = null;
let receiptFP = null;

function renderTxSummary(pendingIncome, pendingExpense) {
  const card = (list, title, what) => list.length ? `
    <div class="tx-summary">
      <span class="tx-summary-icon">${icon('clock')}</span>
      <div class="fill">
        <div class="tx-summary-title">${title}</div>
        <div class="tx-summary-sub">${list.length} ${list.length === 1 ? 'lançamento aguardando' : 'lançamentos aguardando'} ${what}</div>
      </div>
      <div class="tx-summary-val">R$ ${fmtMoney(sumValues(list))}</div>
    </div>` : '';
  $('txSummary').innerHTML = card(pendingIncome, 'A receber no período', 'recebimento')
    + card(pendingExpense, 'A pagar no período', 'pagamento');
}

function openReceiptModal(id) {
  const tx = transactions.find(x => x.id === id);
  if (!tx) return;
  const income = isIncome(tx);
  receiptTxId = id;
  receiptFP = tx.fp;
  $('rcTitle').textContent = income ? 'Confirmar recebimento' : 'Confirmar pagamento';
  $('rcSave').textContent = $('rcTitle').textContent;
  $('rcFPLabel').textContent = income ? 'Forma de recebimento' : 'Forma de pagamento';
  $('rcHint').textContent = income
    ? 'Dia em que o dinheiro caiu na conta. No cartão de crédito pode ser outro dia.'
    : 'Dia em que o valor saiu da conta.';
  $('rcVal').classList.toggle('receipt-val-out', !income);
  $('rcDesc').textContent = tx.d;
  $('rcVal').textContent = 'R$ ' + fmtMoney(tx.v);
  $('rcDate').textContent = 'Competência ' + tx.dt;
  $('rcQuit').value = fmtDateKey(new Date());
  renderReceiptChips();
  openModal('receiptModal');
}

function renderReceiptChips() {
  $('rcFPChips').innerHTML = formasPag.map(f => catalogChip(f, 'fp-chip', receiptFP === f.id, `receiptFP='${f.id}';renderReceiptChips()`)).join('');
}

function saveReceipt() {
  const tx = transactions.find(x => x.id === receiptTxId);
  if (!tx) return;
  if (!formasPag.some(f => f.id === receiptFP)) {
    alert('Escolha a forma de ' + (isIncome(tx) ? 'recebimento.' : 'pagamento.'));
    return;
  }
  const quitKey = $('rcQuit').value;
  if (!quitKey) {
    alert('Informe a data de quitação.');
    return;
  }
  tx.fp = receiptFP;
  tx.rec = true;
  tx.quit = fmtDateBR(quitKey);
  sbUpdateTxReceipt(tx);
  closeModal('receiptModal');
  afterTxChange();
}

// ── Edição de um lançamento já feito ──
// Vale também depois de quitado: corrigir um valor digitado errado não deveria
// obrigar a desmarcar o pagamento, excluir e lançar tudo de novo.
let editTxId = null;
let editCC = null;
let editFP = null;

function openEditTx(id) {
  const tx = transactions.find(x => x.id === id);
  if (!tx) return;
  const income = isIncome(tx);
  editTxId = id;
  editCC = tx.cc;
  editFP = tx.fp;

  $('etDesc').value = tx.d;
  $('etVal').value = tx.v;
  $('etDt').value = dtToKey(tx.dt);
  $('etDtLabel').textContent = income ? 'Data de competência' : 'Data de vencimento';
  $('etFPLabel').textContent = income ? 'Forma de recebimento' : 'Forma de pagamento';
  $('etQuitGroup').style.display = tx.rec ? '' : 'none';
  $('etQuit').value = tx.quit ? dtToKey(tx.quit) : '';
  $('etQuitHint').textContent = income
    ? 'Dia em que o dinheiro caiu na conta.'
    : 'Dia em que o valor saiu da conta.';

  const warn = $('etWarn');
  const aviso = editTxWarning(tx);
  warn.textContent = aviso || '';
  warn.style.display = aviso ? '' : 'none';

  renderEditTxChips();
  openModal('editTxModal');
}

// De onde veio o lançamento muda o que a edição significa
function editTxWarning(tx) {
  if (apptSvcByTxId()[String(tx.id)]) {
    return 'Esta receita veio de um atendimento da agenda. Mudar o valor aqui não muda o valor no agendamento nem o total gasto na ficha da cliente.';
  }
  if (!String(tx.id).startsWith('tx')) {
    return 'Lançamento importado da planilha. Editando aqui, o sistema deixa de bater com ela neste item.';
  }
  return '';
}

function renderEditTxChips() {
  $('etCCChips').innerHTML = centros.map(c => catalogChip(c, 'cc-chip', editCC === c.id, `editCC='${c.id}';renderEditTxChips()`)).join('');
  $('etFPChips').innerHTML = formasPag.map(f => catalogChip(f, 'fp-chip', editFP === f.id, `editFP='${f.id}';renderEditTxChips()`)).join('');
}

function saveEditTx() {
  const tx = transactions.find(x => x.id === editTxId);
  if (!tx) return;
  const desc = $('etDesc').value.trim();
  const val = parseFloat($('etVal').value);
  const dtKey = $('etDt').value;
  if (!desc) { $('etDesc').focus(); return; }
  if (!(val > 0)) { $('etVal').focus(); return; }
  if (!dtKey) { $('etDt').focus(); return; }
  if (tx.rec && !$('etQuit').value) {
    alert('Informe a data de quitação.');
    return;
  }

  tx.d = desc;
  tx.v = val;
  tx.dt = fmtDateBR(dtKey);
  tx.cc = editCC || tx.cc;
  tx.fp = editFP || tx.fp;
  tx.ic = TX_ICONS[tx.cc] || tx.ic;
  if (tx.rec) tx.quit = fmtDateBR($('etQuit').value);

  sbUpdateTx(tx);
  closeModal('editTxModal');
  afterTxChange();
}

function undoReceipt(id) {
  const tx = transactions.find(x => x.id === id);
  if (!tx || !confirm('Marcar "' + tx.d + '" como não ' + (isIncome(tx) ? 'recebido' : 'pago') + '?')) return;
  tx.rec = false;
  tx.quit = null;
  sbUpdateTxReceipt(tx);
  afterTxChange();
}

// ── Centros de custo e formas de pagamento ──
function totalsBy(field, items, list) {
  const tot = {};
  items.forEach(it => { tot[it.id] = { i: 0, e: 0, count: 0 }; });
  list.forEach(x => {
    const t = tot[x[field]];
    if (!t) return;
    if (isIncome(x)) t.i += x.v;
    else t.e += x.v;
    t.count++;
  });
  return tot;
}

const statCardHead = (item, count) => `
  <div class="stat-card-head">
    <span class="pill pill-lg" style="background:${item.color};color:${item.tc}">${item.name}</span>
    <span class="stat-card-count">${count} ${count === 1 ? 'lançamento' : 'lançamentos'}</span>
  </div>`;
const miniStat = (value, label, cls) =>
  `<div class="cc-mini"><div class="cc-mini-val ${cls}">${value}</div><div class="cc-mini-lbl">${label}</div></div>`;

function renderCCDetail() {
  const list = periodList();
  const tot = totalsBy('cc', centros, list);
  $('ccDetail').innerHTML = centros.map(cc => {
    const t = tot[cc.id];
    const saldo = t.i - t.e;
    const recent = list.filter(x => x.cc === cc.id)
      .sort((a, b) => parseDt(b.dt) - parseDt(a.dt))
      .slice(0, 3).map(x => `
      <div class="cc-hist-item">
        <span class="cc-hist-name">${x.d}</span>
        <span class="cc-hist-val ${isIncome(x) ? 'text-pos' : 'text-neg'}">${isIncome(x) ? '+' : '-'}R$ ${fmtMoney(x.v)}</span>
      </div>`).join('') || '<div class="card-empty">Sem lançamentos neste período.</div>';
    return `
      <div class="cc-stat-card">
        ${statCardHead(cc, t.count)}
        <div class="cc-stat-inner">
          ${miniStat(brl(t.i), 'Receitas', 'text-pos')}
          ${miniStat(brl(t.e), 'Despesas', 'text-neg')}
          ${miniStat(brl(Math.abs(saldo)), 'Saldo', saldo >= 0 ? 'text-pos' : 'text-neg')}
        </div>
        ${recent}
      </div>`;
  }).join('');
}

function renderFPDetail() {
  const list = periodList();
  const tot = totalsBy('fp', formasPag, list);
  const totalIncome = sumValues(list.filter(isIncome)) || 1;
  $('fpDetail').innerHTML = formasPag.map(fp => {
    const t = tot[fp.id];
    const pct = Math.round(t.i / totalIncome * 100);
    return `
      <div class="fp-stat-card">
        ${statCardHead(fp, t.count)}
        <div class="fp-stat-inner">
          ${miniStat(brl(t.i), 'Receitas', 'text-pos')}
          ${miniStat(brl(t.e), 'Despesas', 'text-neg')}
        </div>
        <div class="fp-pct">${pct}% das receitas</div>
        <div class="fp-bar"><div class="fp-bar-fill" style="width:${pct}%;background:${fp.color}"></div></div>
      </div>`;
  }).join('');
}

// Cadastros editáveis: 'cc' (centros de custo) e 'fp' (formas de pagamento)
const CATALOGS = {
  cc: {
    get items() { return centros; },
    set items(v) { centros = v; },
    prefix: 'cc', form: 'addCCForm', nameInput: 'newCCName', colorInput: 'newCCColor', list: 'ccManageList',
    save: () => sbSaveCentros(),
    refresh() { renderCCDetail(); renderCatalogManage('cc'); renderFormChips(); renderCCSummary(); },
  },
  fp: {
    get items() { return formasPag; },
    set items(v) { formasPag = v; },
    prefix: 'fp', form: 'addFPForm', nameInput: 'newFPName', colorInput: 'newFPColor', list: 'fpManageList',
    save: () => sbSaveFormas(),
    refresh() { renderFPDetail(); renderCatalogManage('fp'); renderFormChips(); renderFPDonut(); },
  },
};

function renderCatalogManage(kind) {
  const cat = CATALOGS[kind];
  $(cat.list).innerHTML = cat.items.map(it => `
    <div class="manage-item">
      <div class="manage-dot" style="background:${it.color}"></div>
      <div class="manage-name">${it.name}</div>
      <button class="manage-del" onclick="deleteCatalogItem('${kind}','${it.id}')" title="Excluir">${icon('trash')}</button>
    </div>`).join('');
}

function toggleCatalogForm(kind) {
  const form = $(CATALOGS[kind].form);
  form.style.display = form.style.display === 'none' ? 'flex' : 'none';
}

function addCatalogItem(kind) {
  const cat = CATALOGS[kind];
  const name = $(cat.nameInput).value.trim();
  const color = $(cat.colorInput).value;
  if (!name) return;
  cat.items.push({ id: cat.prefix + Date.now(), name, color, tc: textColorFor(color) });
  $(cat.nameInput).value = '';
  cat.save();
  cat.refresh();
}

function deleteCatalogItem(kind, id) {
  const cat = CATALOGS[kind];
  cat.items = cat.items.filter(it => it.id !== id);
  cat.save();
  cat.refresh();
}
