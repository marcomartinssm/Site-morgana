/* ==========================================================================
   Configurações — integrações (webhook do n8n)
   ========================================================================== */

// Lista de locais de atendimento (ver LOCAIS_PADRAO em config.js)
let LOCAIS_ATENDIMENTO = load('locais_atendimento', LOCAIS_PADRAO);

function loadConfigForm() {
  $('cfgN8nUrl').value = N8N_WEBHOOK_URL || '';
  $('cfgLocais').value = LOCAIS_ATENDIMENTO.join('\n');
}

// Preenche um <select> com os locais; usado no cadastro e na ficha do cliente
function optsLocais(selecionado) {
  const lista = LOCAIS_ATENDIMENTO.slice();
  // um local antigo que saiu da lista continua aparecendo, para não sumir da ficha
  if (selecionado && !lista.includes(selecionado)) lista.push(selecionado);
  return lista.map(l => `<option value="${l}"${l === selecionado ? ' selected' : ''}>${l}</option>`).join('');
}

async function saveLocais() {
  const lista = $('cfgLocais').value.split('\n').map(l => l.trim()).filter(Boolean);
  if (!lista.length) {
    alert('Deixe pelo menos um local na lista.');
    return;
  }
  LOCAIS_ATENDIMENTO = lista;
  save('locais_atendimento', lista);
  await sbSaveConfig('locais_atendimento', lista.join('\n'));
  $('cfgLocais').value = lista.join('\n');
  alert('Locais salvos!');
}

async function saveConfig() {
  const url = $('cfgN8nUrl').value.trim();
  N8N_WEBHOOK_URL = url;
  save('n8n_webhook_url', url);
  await sbSaveConfig('n8n_webhook_url', url);   // sincroniza entre dispositivos
  alert('Configurações salvas!');
}

function testWebhook() {
  const url = $('cfgN8nUrl').value.trim();
  if (!url) {
    alert('Preencha a URL do webhook primeiro.');
    return;
  }
  postWebhook(url, { event: 'test', message: 'Teste de conexão do sistema Morgana' })
    .then(() => alert('Webhook testado com sucesso! Verifique seu n8n.'))
    .catch(err => alert('Erro ao testar webhook: ' + err.message));
}
