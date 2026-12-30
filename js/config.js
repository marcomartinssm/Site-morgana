/* ==========================================================================
   Configuração e constantes globais
   ========================================================================== */

// Supabase — chave pública "anon" (o acesso é controlado pelas políticas RLS)
const SUPA_URL = 'https://tvqbftidjhytnadyayoo.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR2cWJmdGlkamh5dG5hZHlheW9vIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0OTM0MTMsImV4cCI6MjA5MTA2OTQxM30.THkQ8mViDJaT4UEzLafU1yk0ag8KwLBM5uBF-aWgYG0';

// Intervalo de sincronização com outros dispositivos
const POLLING_MS = 30000;

// Financeiro
const ANO_BASE = 2026;
const SALDO_INICIAL = 28537.50;

// Calendário
const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const WDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const WDAYS_FULL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

// Estágios do funil do CRM
const STAGES = [
  { id: 'novo_lead',          label: 'Novo lead',     color: '#7c9cbf', bg: '#edf2f8' },
  { id: 'nutricao',           label: 'Nutrição',      color: '#c9a035', bg: '#fdf4e3' },
  { id: 'cliente_ativo',      label: 'Cliente ativo', color: '#4a9068', bg: '#eaf5ee' },
  { id: 'cliente_finalizado', label: 'Finalizado',    color: '#6b4fa0', bg: '#f0eafe' },
  { id: 'descartado',         label: 'Descartado',    color: '#999',    bg: '#f5f5f5' },
];

// Procedimentos: nome completo (CRM) e rótulo curto (gravado no agendamento)
const PROC_LABELS = {
  avaliacao: 'Avaliação',
  retorno: 'Avaliação de retorno',
  micropigmentacao: 'Remoção de micropigmentação',
  tatuagem: 'Remoção de tatuagem',
  microagulhamento: 'Microagulhamento',
  locacao: 'Locação',
  depilacao: 'Depilação a laser',
};
const SVC_SHORT_LABELS = {
  avaliacao: 'Avaliação',
  retorno: 'Av. de retorno',
  micropigmentacao: 'Remoção micropig.',
  tatuagem: 'Remoção tatuagem',
  microagulhamento: 'Microagulhamento',
  locacao: 'Locação',
  depilacao: 'Depilação laser',
};
// Procedimentos que contam sessões na ficha do cliente
const PROCS_COM_SESSAO = ['micropigmentacao', 'tatuagem', 'microagulhamento'];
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
