/* ==========================================================================
   Configuração e constantes globais
   ========================================================================== */

// Supabase — chave pública "anon" (o acesso é controlado pelas políticas RLS)
const SUPA_URL = 'https://tvqbftidjhytnadyayoo.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2cWJmdGlkamh5dG5hZHlheW9vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0OTM0MTMsImV4cCI6MjA5MTA2OTQxM30.THkQ8mViDJaT4UEzLafU1yk0ag8KwLBM5uBF-aWgYG0';

// Intervalo de sincronização com outros dispositivos
const POLLING_MS = 30000;

// Financeiro
// Anos que o sistema mostra. O primeiro da lista é o que abre por padrão;
// os outros continuam acessíveis pelo seletor de ano.
const ANOS = [2027, 2026];
const ANO_PADRAO = ANOS[0];
// Saldo em caixa no dia 1º de cada ano. O de 2027 é o saldo com que 2026 fechou.
const SALDOS_INICIAIS = { 2026: 28537.50, 2027: 23623.54 };
// Ano em uso na tela (financeiro e painel). Trocado pelo seletor.
let anoSel = ANO_PADRAO;
const saldoInicialDoAno = () => SALDOS_INICIAIS[anoSel] || 0;

// Calendário
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WDAYS_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// Estágios do funil do CRM
const STAGES = [
  // bgDark/colorDark: os mesmos estágios no tema noturno, porque a pílula é
  // desenhada pelo JS e não herda as cores do CSS.
  { id: 'novo_lead',          label: 'Novo lead',     color: '#7c9cbf', bg: '#edf2f8', colorDark: '#9cc0e6', bgDark: '#1e2835' },
  { id: 'nutricao',           label: 'Nutrição',      color: '#c9a035', bg: '#fdf4e3', colorDark: '#dcb45c', bgDark: '#332a15' },
  { id: 'cliente_ativo',      label: 'Cliente ativo', color: '#4a9068', bg: '#eaf5ee', colorDark: '#73c295', bgDark: '#1b3127' },
  { id: 'cliente_finalizado', label: 'Finalizado',    color: '#6b4fa0', bg: '#f0eafe', colorDark: '#b398e0', bgDark: '#282040' },
  { id: 'descartado',         label: 'Descartado',    color: '#999',    bg: '#f5f5f5', colorDark: '#9b94a6', bgDark: '#272430' },
];

// Procedimentos: nome completo (CRM) e rótulo curto (gravado no agendamento)
const PROC_LABELS = {
  avaliacao: 'Avaliação',
  retorno: 'Avaliação de retorno',
  micropigmentacao: 'Remoção de micropigmentação',
  tatuagem: 'Remoção de tatuagem',
  locacao: 'Locação',
  depilacao: 'Depilação a laser',
};
const SVC_SHORT_LABELS = {
  avaliacao: 'Avaliação',
  retorno: 'Av. de retorno',
  micropigmentacao: 'Remoção micropig.',
  tatuagem: 'Remoção tatuagem',
  locacao: 'Locação',
  depilacao: 'Depilação laser',
};

// Como a remoção é feita. Microagulhamento é método, não procedimento: a remoção
// é a mesma, muda a técnica. Só as duas remoções perguntam o método.
const METODO_LABELS = { laser: 'Laser', microagulhamento: 'Microagulhamento' };
const PROCS_COM_METODO = ['micropigmentacao', 'tatuagem'];
const METODO_PADRAO = 'laser';
const temMetodo = svcKey => PROCS_COM_METODO.includes(svcKey);
const metodoLabel = m => METODO_LABELS[m] || '';
// Procedimentos que contam sessões na ficha do cliente
const PROCS_COM_SESSAO = ['micropigmentacao', 'tatuagem'];
// Procedimentos que entram no histórico da ficha mas NÃO somam sessão: a avaliação
// de retorno é gratuita e acompanha um tratamento que já está em andamento.
const PROCS_SEM_SESSAO = ['retorno'];
// Serviços em que quem senta na cadeira NÃO é cliente da Morgana: ela cede a sala
// e o equipamento para outra profissional. Na locação cobra o uso; na depilação a
// laser fica com um percentual dos atendimentos. Nos dois casos ela não tem o
// contato de quem foi atendido, então nenhuma mensagem sai e nada vai para a ficha.
const PROCS_SEM_CLIENTE = ['locacao', 'depilacao'];
// ...mas no financeiro só a locação vai para o centro "Locação", que é da máquina.
// A depilação a laser é sala cedida e entra em estética (decisão da Morgana).
const PROCS_CENTRO_LOCACAO = ['locacao'];

// Locais de atendimento. Além da sala própria, a Morgana atende em parceria em
// outras cidades: lá a agenda é da parceira, então muitas vezes ela só tem o
// primeiro nome da cliente e nenhum contato. A lista é editável em Ajustes.
const LOCAIS_PADRAO = ['Sala própria', 'Turvo', 'Sombrio', 'Jacinto', 'Criciúma'];
const LOCAL_PADRAO = 'Sala própria';

// Quem entra no cadastro pode ser cliente da clínica ou profissional que aluga a
// máquina. A locatária não é lead: fica fora do funil, da carteira e da recorrência.
const TIPOS_CADASTRO = [
  { id: 'cliente',   label: 'Lead / cliente' },
  { id: 'locataria', label: 'Locatária da máquina' },
];
const TIPO_PADRAO = 'cliente';
const isLocataria = c => (c.tipo || TIPO_PADRAO) === 'locataria';

// Por onde a cliente chegou. Campo opcional: "—" quando ela não disse.
const MIDIAS_ORIGEM = ['Instagram', 'Indicação', 'Google', 'Facebook', 'Outro'];

// Mensagem de pós-atendimento (WhatsApp) enviada ao concluir um atendimento.
// O envio sai pelo n8n, que espera POS_ATENDIMENTO_DELAY_MIN antes de mandar.
const POS_ATENDIMENTO_DELAY_MIN = 5;
const MSG_POS_ATENDIMENTO = `Oi {nome} 🤍
Quero te agradecer por ter confiado em mim e no meu trabalho hoje.
Foi um prazer te atender ✨

Para que você tenha o melhor resultado possível e uma boa recuperação da pele, seguem alguns cuidados importantes no pós-atendimento:

✔️ Evite exposição ao sol na região tratada.
✔️ Não utilize produtos ou cosméticos no local sem orientação.
✔️ Beba muita água.
✔️ Mantenha a pele limpa e observe a evolução nos próximos dias.

Esses cuidados fazem parte da experiência do meu atendimento e ajudam a garantir uma recuperação tranquila e segura 🤍

Qualquer dúvida ou se notar algo diferente, pode me chamar aqui sem receio.
Estarei acompanhando sua evolução ✨`;

const AVATAR_CLASSES = ['av-rose', 'av-gold', 'av-green', 'av-purple'];

// ── Painel de métricas ──
// Centros de custo que formam a operação (o resto é destinação do lucro)
const CC_OPERACAO = ['est', 'loc'];
const CC_RETIRADAS = 'dist';
const CC_DIZIMO = 'diz';

// Classificação das despesas no resultado em escada. A primeira regra que casar
// com a descrição vale; o que não casar entra em "Outras despesas" (nível fixo).
// `cc` limita a regra a um centro de custo.
const DRE_REGRAS = [
  // "Juros máquina" é o juro do boleto da máquina, então acompanha o financiamento
  // em vez de cair em custos fixos como "Outras despesas".
  { grupo: 'Financiamento da máquina', nivel: 'financiamento', cc: 'loc', re: /^(m[áa]quina|juros\s+m[áa]quina|seguro|suporte)/ },
  { grupo: 'Comissões',                nivel: 'variavel',      re: /^comiss/ },
  { grupo: 'Materiais e insumos',      nivel: 'variavel',      re: /^(material|materiais|produto|agulha|luva|lixo|espelho|m[áa]scara)/ },
  { grupo: 'Sala e estrutura',         nivel: 'fixo',          re: /^(aluguel|ring)/ },
  { grupo: 'Impostos',                 nivel: 'fixo',          re: /^(mei|imposto|das)/ },
  { grupo: 'Marketing',                nivel: 'fixo',          re: /(facebook|instagram|mkt|marketing|tr[áa]fego|an[úu]ncio)/ },
  { grupo: 'Deslocamento',             nivel: 'fixo',          re: /^(gasolina|estacionamento|ped[áa]gio|pedagio|lava|uber)/ },
  { grupo: 'Cursos e mentoria',        nivel: 'fixo',          re: /^(curso|mentoria|workshop)/ },
];
const DRE_GRUPO_OUTROS = { grupo: 'Outras despesas', nivel: 'fixo' };

// Dias sem atendimento a partir dos quais um cliente ativo entra na lista de reativação
const DIAS_PARA_REATIVAR = 60;
// Faixas de horário usadas na ocupação da agenda
const FAIXAS_HORARIO = [
  { label: 'Manhã (até 12h)', de: 0,  ate: 12 },
  { label: 'Tarde (12h–18h)', de: 12, ate: 18 },
  { label: 'Noite (18h+)',    de: 18, ate: 24 },
];
