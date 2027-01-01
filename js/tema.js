/* ==========================================================================
   Tema claro e escuro
   A escolha fica no aparelho (localStorage), não no banco: cada um usa o
   sistema no seu celular ou computador e pode preferir um tema diferente.
   ========================================================================== */

const TEMAS = ['auto', 'claro', 'escuro'];
const TEMA_CHAVE = 'mp_tema';
const COR_BARRA = { claro: '#ffffff', escuro: '#141118' };

const temaEscolhido = () => {
  const t = localStorage.getItem(TEMA_CHAVE);
  return TEMAS.includes(t) ? t : 'auto';
};

const sistemaEstaEscuro = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

// O tema que está realmente na tela: 'claro' ou 'escuro'
const temaAtivo = () => {
  const e = temaEscolhido();
  return e === 'auto' ? (sistemaEstaEscuro() ? 'escuro' : 'claro') : e;
};

function setTema(escolha) {
  if (!TEMAS.includes(escolha)) escolha = 'auto';
  localStorage.setItem(TEMA_CHAVE, escolha);
  aplicarTema();
}

// O botão da barra superior vai direto de um tema ao outro, sem passar pelo
// automático: quem usa o atalho quer ver a mudança agora.
function alternarTema() {
  setTema(temaAtivo() === 'escuro' ? 'claro' : 'escuro');
}

function aplicarTema() {
  const ativo = temaAtivo();
  document.documentElement.setAttribute('data-theme', ativo === 'escuro' ? 'dark' : 'light');

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', COR_BARRA[ativo]);

  // Dois caminhos para a mesma troca: o atalho da barra superior e o item do
  // menu lateral, que no computador mostra por escrito para onde vai.
  const vaiParaClaro = ativo === 'escuro';
  const proximo = vaiParaClaro ? 'Tema claro' : 'Tema escuro';

  const btn = $('temaBtn');
  if (btn) {
    btn.innerHTML = icon(vaiParaClaro ? 'sun' : 'moon');
    btn.title = 'Mudar para o ' + proximo.toLowerCase();
  }

  const nav = $('navTema');
  if (nav) {
    $('navTemaIcone').innerHTML = icon(vaiParaClaro ? 'sun' : 'moon');
    $('navTemaLabel').textContent = proximo;
    nav.title = 'Mudar para o ' + proximo.toLowerCase();
  }

  const escolha = temaEscolhido();
  document.querySelectorAll('#temaOpcoes .tema-op').forEach(op =>
    op.classList.toggle('active', op.dataset.tema === escolha));

  // Os gráficos e as etiquetas coloridas são desenhados pelo JS com a cor do
  // tema em uso, então precisam ser refeitos quando ele muda.
  if (typeof redesenharTelas === 'function') redesenharTelas();
}

function initTema() {
  aplicarTema();
  // Quem deixou no automático acompanha a troca do sistema sem recarregar
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (temaEscolhido() === 'auto') aplicarTema();
  });
}
