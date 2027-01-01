/* ==========================================================================
   CRM — lista e kanban de clientes, ficha do cliente e procedimentos
   ========================================================================== */

let clients = [];              // carregado do Supabase
let crmView = 'list';          // 'list' | 'kanban'
let stageFilt = 'all';
let selClientId = null;
let procTargetId = null;       // cliente que recebe o procedimento no modal
let fichaAberta = false;       // ficha ocupando a tela inteira
let viewAntesDaFicha = null;   // 'list' | 'kanban' — para onde o voltar leva

// ── Criação ──
function newClient(fields) {
  return {
    id: Date.now(),
    phone: '—',
    bday: '—',
    visits: 0,
    spent: 0,
    last: '—',
    tipo: TIPO_PADRAO,
    midia: '',
    metodo: '',
    procs: [],
    obs: '',
    procedimentos: [],
    av: AVATAR_CLASSES[clients.length % 4],
    ...fields,
  };
}

function addClient(c) {
  clients.unshift(c);
  sbUpsertCliente(c);
  refreshCRM();
}

// Cliente já cadastrado com o mesmo telefone (compara os últimos 8 dígitos)
function findClientByPhone(phone) {
  const key = phoneKey(phone);
  return key ? clients.find(c => phoneKey(c.phone) === key) : null;
}

// Junta os dados de um novo cadastro em um cliente que já existe
function mergeIntoClient(c, fields) {
  (fields.procs || []).forEach(p => { if (!c.procs.includes(p)) c.procs.push(p); });
  if (fields.obs && !(c.obs || '').includes(fields.obs)) c.obs = c.obs ? c.obs + ' | ' + fields.obs : fields.obs;
  if ((!c.bday || c.bday === '—') && fields.bday && fields.bday !== '—') c.bday = fields.bday;
  sbUpsertCliente(c);
  refreshCRM();
}

// Cadastra um cliente, mas antes procura duplicado pelo telefone; devolve o cliente usado (existente ou novo)
// Marca o local só quando não é a sala própria, para a lista não virar poluição
function localTag(c) {
  const l = c.local || LOCAL_PADRAO;
  return l === LOCAL_PADRAO ? '' : ` <span class="local-tag">${l}</span>`;
}

// Quem aluga a máquina não é cliente da clínica: fica marcada para não se misturar
function tipoTag(c) {
  return isLocataria(c) ? ' <span class="locataria-tag">Locatária</span>' : '';
}

function addOrMergeClient(fields) {
  const existing = findClientByPhone(fields.phone);
  const useExisting = existing && confirm(
    'Já existe "' + existing.name + '" com esse telefone (' + existing.phone + ').\n\n' +
    'OK: usar esse cadastro e juntar as informações\n' +
    'Cancelar: criar um cadastro separado (ex.: pessoas diferentes com o mesmo número)');
  if (useExisting) {
    mergeIntoClient(existing, fields);
    return existing;
  }
  const novo = newClient(fields);
  addClient(novo);
  return novo;
}

function refreshCRM() {
  filterCRM();
  if (crmView === 'kanban') renderKanban();
}

// Abre a ficha do cliente a partir de outra tela
function openClientFicha(id) {
  goTo('crm', document.querySelector('[title=Clientes]'));
  setTimeout(() => selClient(id), 80);
}

// ── Filtros e visualização ──
function setCRMView(view, el) {
  crmView = view;
  document.querySelectorAll('.vt-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  $('crmListView').style.display = view === 'list' ? 'block' : 'none';
  $('crmKanbanView').style.display = view === 'kanban' ? 'block' : 'none';
  if (view === 'kanban') renderKanban();
  else filterCRM();
}

function setStageFilt(stage, el) {
  stageFilt = stage;
  document.querySelectorAll('.ftab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  if (crmView === 'kanban') renderKanban();
  else filterCRM();
}

function filterCRM() {
  const q = $('crmSearch').value.toLowerCase();
  let list = clients;
  if (stageFilt !== 'all') list = list.filter(c => c.stage === stageFilt);
  if (q) list = list.filter(c => c.name.toLowerCase().includes(q) || c.phone.includes(q));
  renderCRMList(list);
}

// ── Lista ──
function renderCRMList(list = clients) {
  if (!list.length) {
    $('clientList').innerHTML = '<div class="list-empty">Nenhum cliente encontrado.</div>';
    return;
  }
  $('clientList').innerHTML = list.map(c => {
    const st = stageInfo(c.stage);
    const procTags = c.procs.map(p => `<span class="proc-tag proc-tag-grey">${PROC_LABELS[p]}</span>`).join('');
    return `
      <div class="client-card${selClientId === c.id ? ' active' : ''}" data-client-id="${c.id}" onclick="selClient(${c.id})">
        <div class="avatar ${c.av}">${getIn(c.name)}</div>
        <div class="fill">
          <div class="client-card-name">${c.name}${tipoTag(c)}${localTag(c)}</div>
          <div class="tag-row">${procTags}</div>
        </div>
        <div class="client-card-side">
          <span class="stage-pill" style="background:${st.bg};color:${st.color}">${st.label}</span>
          ${c.visits > 0 ? `<div class="client-card-sessions">${c.visits} sessões</div>` : ''}
        </div>
      </div>`;
  }).join('');
}

// Clicar no card abre a ficha ocupando a tela: a lista e o funil somem até o voltar
function selClient(id) {
  const c = clients.find(x => x.id === id);
  if (!c) return;
  selClientId = id;
  if (!fichaAberta) {
    viewAntesDaFicha = crmView;
    fichaAberta = true;
  }
  renderCRMList();
  $('detailPanel').innerHTML = buildClientDetail(c);
  $('page-crm').classList.add('crm-ficha');
  const cont = document.querySelector('.content');
  if (cont) cont.scrollTop = 0;
}

// Volta para a tela de onde a ficha foi aberta (lista ou funil)
function fecharFicha() {
  if (!fichaAberta) return;
  const voltarPara = viewAntesDaFicha || 'list';
  const alvo = selClientId;
  fichaAberta = false;
  viewAntesDaFicha = null;
  selClientId = null;
  $('page-crm').classList.remove('crm-ficha');
  $('detailPanel').innerHTML = '';
  setCRMView(voltarPara, $(voltarPara === 'kanban' ? 'vtKanban' : 'vtList'));
  // deixa o card de onde veio visível, para não perder o lugar na lista
  const card = document.querySelector(`[data-client-id="${alvo}"]`);
  if (card) card.scrollIntoView({ block: 'center' });
}

// Sair da aba Clientes fecha a ficha, para não voltar nela depois
function resetFichaCRM() {
  if (!fichaAberta) return;
  fichaAberta = false;
  viewAntesDaFicha = null;
  selClientId = null;
  $('page-crm').classList.remove('crm-ficha');
  $('detailPanel').innerHTML = '';
}

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !fichaAberta) return;
  // um modal aberto em cima da ficha tem prioridade
  if (document.querySelector('.modal-overlay.open')) return;
  fecharFicha();
});

// Histórico do cliente na agenda, para comparar com as sessões registradas na ficha
function clientApptStats(clientId) {
  const s = { done: 0, cancelled: 0, rescheduled: 0 };
  Object.values(apptsByDate).forEach(arr => arr.forEach(a => {
    if (a.clientId !== clientId) return;
    if (a.status === 'done') s.done++;
    if (a.status === 'cancelled') s.cancelled++;
    s.rescheduled += a.reagendamentos || 0;
  }));
  return s;
}

// A avaliação de retorno não tem número de sessão, então o campo some do modal.
function onProcTipoChange() {
  const tipo = $('pmTipo').value;
  $('pmSessaoGroup').style.display = PROCS_SEM_SESSAO.includes(tipo) ? 'none' : '';
  $('pmMetodoGroup').style.display = temMetodo(tipo) ? '' : 'none';
}

function buildClientDetail(c) {
  const st = stageInfo(c.stage);
  const hist = clientApptStats(c.id);

  const procHtml = c.procedimentos && c.procedimentos.length
    ? c.procedimentos.map(p => `
        <div class="proc-item">
          <div class="proc-num${PROCS_SEM_SESSAO.includes(p.tipo) ? ' proc-num-retorno' : ''}">${PROCS_SEM_SESSAO.includes(p.tipo) ? '&#8635;' : p.sessao}</div>
          <div class="fill">
            <div class="proc-title">${PROC_LABELS[p.tipo] || p.tipo}${p.metodo ? `<span class="proc-metodo">${metodoLabel(p.metodo)}</span>` : ''}<span class="proc-region"> · ${p.regiao}</span></div>
            ${p.obs ? `<div class="proc-obs">${p.obs}</div>` : ''}
          </div>
          <div class="proc-date">${p.data}</div>
        </div>`).join('')
    : '<div class="proc-empty">Nenhum procedimento registrado.</div>';

  const stageOpts = STAGES.map(s => `<option value="${s.id}"${c.stage === s.id ? ' selected' : ''}>${s.label}</option>`).join('');
  const procTags = c.procs.map(p => `<span class="proc-tag proc-tag-lg">${PROC_LABELS[p]}</span>`).join('');
  const perSession = c.visits ? Math.round(c.spent / c.visits) : 0;

  return `
    <div class="detail-panel">
      <button class="dp-back" onclick="fecharFicha()">${icon('chevronLeft')}<span>${viewAntesDaFicha === 'kanban' ? 'Voltar ao funil' : 'Voltar para a lista'}</span></button>
      <div class="dp-top">
        <div class="dp-avatar ${c.av}">${getIn(c.name)}</div>
        <div class="dp-name">${c.name}${isLocataria(c) ? ' <span class="locataria-tag">Locatária</span>' : ''}</div>
        <div class="dp-since">${c.phone && c.phone !== '—' ? c.phone + ' · ' : ''}desde ${c.since}</div>
        <div class="dp-tags">
          <select class="form-select stage-select" style="background-color:${st.bg};color:${st.color};border-color:${st.color}40" onchange="changeStage(${c.id},this.value)">${stageOpts}</select>
          ${procTags}
        </div>
      </div>
      <div class="dp-stats">
        <div class="dps"><div class="dps-val">${c.visits}</div><div class="dps-label">sessões</div></div>
        <div class="dps"><div class="dps-val">R$${c.spent.toLocaleString('pt-BR')}</div><div class="dps-label">investido</div></div>
        <div class="dps"><div class="dps-val">R$${perSession}</div><div class="dps-label">p/ sessão</div></div>
      </div>
      <div class="dp-section dp-section-bordered">
        <div class="section-label">histórico na agenda</div>
        <div class="dp-agenda">
          <div class="dpa dpa-done"><div class="dpa-val">${hist.done}</div><div class="dpa-label">concluídos</div></div>
          <div class="dpa dpa-cancel"><div class="dpa-val">${hist.cancelled}</div><div class="dpa-label">cancelados</div></div>
          <div class="dpa dpa-resched"><div class="dpa-val">${hist.rescheduled}</div><div class="dpa-label">reagendados</div></div>
        </div>
      </div>
      <div class="dp-section dp-section-bordered">
        <div class="section-label">informações</div>
        <div class="info-row"><span class="info-label">Telefone</span><span>${c.phone}</span></div>
        <div class="info-row"><span class="info-label">Local</span><span><select class="info-select" onchange="changeLocal(${c.id},this.value)">${optsLocais(c.local || LOCAL_PADRAO)}</select></span></div>
        <div class="info-row"><span class="info-label">Aniversário</span><span>${c.bday}</span></div>
        <div class="info-row"><span class="info-label">Mídia de origem</span><span><select class="info-select" onchange="changeMidia(${c.id},this.value)">${optsMidia(c.midia)}</select></span></div>
        <div class="info-row"><span class="info-label">Última sessão</span><span>${c.last}</span></div>
        ${c.obs ? `<div class="info-row info-row-top"><span class="info-label">Obs.</span><span class="info-obs">${c.obs}</span></div>` : ''}
      </div>
      <div class="dp-section">
        <div class="dp-section-head">
          <div class="section-label">procedimentos</div>
          <button class="btn-mini" onclick="openProcModal(${c.id})">${icon('plus')}Adicionar</button>
        </div>
        ${procHtml}
      </div>
      <div class="dp-actions">
        <button class="btn-ghost" onclick="goTo('agenda',document.querySelector('[title=Agenda]'))">${icon('calendar')}<span>Agendar</span></button>
      </div>
    </div>`;
}

function changeLocal(id, local) {
  const c = clients.find(x => x.id === id);
  if (!c || c.local === local) return;
  c.local = local;
  sbUpsertCliente(c);
  renderCRMList();
  if (crmView === 'kanban') renderKanban();
}

// Lista de mídias, com a opção de deixar em branco
function optsMidia(atual) {
  const opts = ['', ...MIDIAS_ORIGEM];
  return opts.map(m =>
    `<option value="${m}"${(atual || '') === m ? ' selected' : ''}>${m || '— não informado —'}</option>`).join('');
}

function changeMidia(id, midia) {
  const c = clients.find(x => x.id === id);
  if (!c || (c.midia || '') === midia) return;
  c.midia = midia;
  sbUpsertCliente(c);
}

function changeStage(id, stage) {
  const c = clients.find(x => x.id === id);
  if (c) {
    c.stage = stage;
    sbUpsertCliente(c);
  }
  renderCRMList();
  if (crmView === 'kanban') renderKanban();
}

// ── Kanban ──
function renderKanban() {
  const q = $('crmSearch').value.toLowerCase();
  const stages = stageFilt === 'all' ? STAGES : STAGES.filter(s => s.id === stageFilt);

  $('kanbanBoard').innerHTML = stages.map(st => {
    let cards = clients.filter(c => c.stage === st.id);
    if (q) cards = cards.filter(c => c.name.toLowerCase().includes(q));
    return `
      <div class="kb-col">
        <div class="kb-col-head">
          <span class="kb-col-title"><span class="kb-dot" style="background:${st.color}"></span>${st.label}</span>
          <span class="kb-count" style="background:${st.bg};color:${st.color}">${cards.length}</span>
        </div>
        ${cards.map(renderKanbanCard).join('')}
        <button class="kb-add" onclick="openClientModal()">+ Novo</button>
      </div>`;
  }).join('');
}

function renderKanbanCard(c) {
  const procTags = c.procs.map(p => `<span class="proc-tag proc-tag-rose">${PROC_LABELS[p]}</span>`).join('');
  const moves = STAGES.filter(s => s.id !== c.stage).slice(0, 3).map(s => `
    <button class="kb-move" style="background:${s.bg};color:${s.color};border:0.5px solid ${s.color}40"
            onclick="event.stopPropagation();changeStage(${c.id},'${s.id}')">→ ${s.label}</button>`).join('');
  return `
    <div class="kb-card" data-client-id="${c.id}" onclick="selKanban(${c.id})">
      <div class="kb-card-head">
        <div class="avatar avatar-sm ${c.av}">${getIn(c.name)}</div>
        <div class="kb-card-name">${c.name}${tipoTag(c)}</div>
      </div>
      <div class="tag-row kb-tags">${procTags}</div>
      <div class="kb-card-meta">${c.phone} · ${c.visits || 0} sessões</div>
      <div class="kb-moves">${moves}</div>
    </div>`;
}

function selKanban(id) {
  selClient(id);
}

// ── Modal: novo cliente ──
function openClientModal() {
  $('cnLocal').innerHTML = optsLocais(LOCAIS_ATENDIMENTO[0] || LOCAL_PADRAO);
  $('cnMidia').innerHTML = '<option value="">— não informado —</option>' +
    MIDIAS_ORIGEM.map(m => `<option value="${m}">${m}</option>`).join('');
  $('cnTipo').value = TIPO_PADRAO;
  onTipoCadastroChange();
  onProcChipChange();
  openModal('clientModal');
}

// Locatária não é lead: o funil e o procedimento de interesse saem do formulário
function onTipoCadastroChange() {
  const loc = $('cnTipo').value === 'locataria';
  $('cnStageGroup').style.display = loc ? 'none' : '';
  $('cnProcChips').closest('.form-group').style.display = loc ? 'none' : '';
  if (loc) $('cnMetodoGroup').style.display = 'none';
  else onProcChipChange();
}

// O método só é perguntado quando uma das remoções está marcada
function onProcChipChange() {
  const marcados = [...document.querySelectorAll('#cnProcChips input:checked')].map(x => x.value);
  const mostra = marcados.some(temMetodo) && $('cnTipo').value !== 'locataria';
  $('cnMetodoGroup').style.display = mostra ? '' : 'none';
}

function saveClient() {
  const name = $('cnName').value.trim();
  if (!name) return;
  const procs = [...document.querySelectorAll('#cnProcChips input:checked')].map(x => x.value);
  const tipo = $('cnTipo').value || TIPO_PADRAO;
  const now = new Date();
  addOrMergeClient({
    name,
    phone: $('cnPhone').value || '—',
    local: $('cnLocal').value || LOCAL_PADRAO,
    bday: $('cnBday').value ? fmtDateBR($('cnBday').value) : '—',
    since: MONTHS[now.getMonth()].slice(0, 3) + ' ' + now.getFullYear(),
    stage: tipo === 'locataria' ? 'cliente_ativo' : $('cnStage').value,
    tipo,
    midia: $('cnMidia').value || '',
    procs: tipo === 'locataria' ? [] : procs,
    metodo: procs.some(temMetodo) && tipo !== 'locataria' ? $('cnMetodo').value : '',
    obs: $('cnObs').value,
  });
  closeModal('clientModal');
  $('cnName').value = '';
  $('cnObs').value = '';
  $('cnPhone').value = '';
  document.querySelectorAll('#cnProcChips input').forEach(i => { i.checked = false; });
}

// ── Modal: procedimento ──
function openProcModal(id) {
  procTargetId = id;
  const c = clients.find(x => x.id === id);
  $('pmData').value = fmtDateKey(new Date());
  $('pmSessao').value = countSessions(c.procedimentos) + 1;
  onProcTipoChange();
  openModal('procModal');
}

function saveProc() {
  const c = clients.find(x => x.id === procTargetId);
  if (!c) return;
  if (!c.procedimentos) c.procedimentos = [];

  const tipo = $('pmTipo').value;
  const dt = $('pmData').value;
  const data = dt ? fmtDateBR(dt) : new Date().toLocaleDateString('pt-BR');
  c.procedimentos.unshift({
    tipo,
    sessao: PROCS_SEM_SESSAO.includes(tipo) ? null : (parseInt($('pmSessao').value) || 1),
    metodo: temMetodo(tipo) ? $('pmMetodo').value : undefined,
    data,
    regiao: $('pmRegiao').value,
    obs: $('pmObs').value,
  });
  c.visits = countSessions(c.procedimentos);
  c.last = data;
  if (!c.procs.includes(tipo) && !PROCS_SEM_SESSAO.includes(tipo)) c.procs.push(tipo);
  sbUpsertCliente(c);

  closeModal('procModal');
  $('pmRegiao').value = '';
  $('pmObs').value = '';
  selClient(procTargetId);
}
