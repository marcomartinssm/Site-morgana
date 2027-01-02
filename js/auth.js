/* ==========================================================================
   Entrada no sistema — Supabase Auth

   O portão (#loginGate) vem visível no HTML e só é removido quando existe
   uma sessão válida. Se o JavaScript falhar, o sistema não aparece: é de
   propósito — é melhor não abrir do que abrir para qualquer um.

   O mesmo cliente do Supabase criado em api.js guarda a sessão, então toda
   chamada ao banco passa a ir assinada com o usuário logado. É isso que faz
   as políticas de RLS enxergarem um usuário em vez do papel anônimo.
   ========================================================================== */

let _sistemaAberto = false;
let _aoEntrar = null;

async function iniciarSessao(aoEntrar) {
  _aoEntrar = aoEntrar;

  const sb = getSB();
  if (!sb) return erroLogin('Não consegui falar com o servidor. Recarregue a página.');

  // Sessão perdida ou encerrada em outra aba: volta para o portão.
  sb.auth.onAuthStateChange(evento => {
    if (evento === 'SIGNED_OUT' && _sistemaAberto) location.reload();
  });

  const { data } = await sb.auth.getSession();
  if (data && data.session) return abrirSistema();

  const form = $('loginForm');
  if (form) form.addEventListener('submit', entrarComSenha);
  const campo = $('loginEmail');
  if (campo) campo.focus();
}

function abrirSistema() {
  if (_sistemaAberto) return;
  _sistemaAberto = true;
  const portao = $('loginGate');
  if (portao) portao.remove();
  document.body.classList.remove('travado');
  _aoEntrar();
}

async function entrarComSenha(e) {
  e.preventDefault();
  const btn = $('loginBtn');
  btn.disabled = true;
  btn.textContent = 'Entrando…';
  erroLogin('');

  const { error } = await getSB().auth.signInWithPassword({
    email: $('loginEmail').value.trim(),
    password: $('loginSenha').value,
  });

  btn.disabled = false;
  btn.textContent = 'Entrar';

  if (error) {
    erroLogin(textoDoErro(error));
    $('loginSenha').select();
    return;
  }
  abrirSistema();
}

// As mensagens do Supabase vêm em inglês e técnicas demais para a tela.
function textoDoErro(error) {
  const m = (error.message || '').toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha não conferem.';
  if (m.includes('email not confirmed')) return 'Esse e-mail ainda não foi confirmado.';
  if (m.includes('too many') || m.includes('rate limit')) return 'Muitas tentativas seguidas. Espere um minuto.';
  if (m.includes('fetch') || m.includes('network')) return 'Sem conexão com o servidor. Tente de novo.';
  return error.message;
}

function erroLogin(txt) {
  const el = $('loginErro');
  if (!el) return;
  el.textContent = txt || '';
  el.hidden = !txt;
}

async function sair() {
  if (!confirm('Sair do sistema?')) return;
  await getSB().auth.signOut();
  location.reload();
}
