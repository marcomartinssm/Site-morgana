# Página de vendas — rascunho para aprovação

Página estática (HTML, CSS e JS puros, sem build), servida pelo GitHub Pages em
`/vendas/`. É um **rascunho**: está com `noindex` para não aparecer no Google antes
de a Morgana aprovar. Ao publicar de verdade, remover a linha `<meta name="robots">`
do `index.html`.

O botão flutuante **"Revisão"** liga e desliga as marcações do que ainda falta.
Desligado, a página aparece como a cliente vai ver.

## De onde vem cada número

Nenhum dado da página foi inventado. Tudo abaixo é verificável:

| Afirmação na página | Fonte |
|---|---|
| 4,9 de 5 em 70 avaliações | Perfil público no Google (Morgana Pires \| Remoção a Laser) |
| Os três depoimentos e as três frases curtas | Avaliações públicas no mesmo perfil, com o nome como aparece lá |
| Mais de 1.000 atendimentos desde janeiro de 2025 | `agendamentos` do sistema: status concluído ou confirmado, já passados, sem locação |
| Mais de 450 clientes atendidas | Mesma consulta, pessoas distintas |
| Endereço e telefone | Perfil do Google |
| "Remova aquilo que não faz mais sentido para você" | Frase da própria Morgana, da bio do Instagram |
| Lembrete 3 dias antes, orientação pós-sessão e histórico registrado | Fluxos que já rodam no sistema (n8n + CRM) |
| Número de sessões de cada caso do antes e depois | Informado pela Morgana, caso a caso |

A explicação de como o laser funciona é geral e conservadora: fala de fragmentação do
pigmento e eliminação pelo sistema linfático, sem prometer resultado, número de sessões
ou ausência de risco.

## O que falta antes de publicar

1. **Formação, certificações e registro profissional** da Morgana, com o nome exato.
   No Google ela aparece como "Esteticista" — a página não afirma nenhuma formação
   que não tenha sido confirmada por ela.
2. **Retrato da Morgana** olhando para a câmera, para a seção "Quem é a Morgana".
   A foto dela atendendo já está no topo; falta o retrato.
3. **Autorização por escrito** das clientes dos oito casos antes de tirar o `noindex`.
4. **Horário de atendimento.**
5. **Brow Repair:** confirmar o que entra nesse serviço.

## Já respondido pela Morgana

**28/11/2026**

- **Equipamento:** Ômer Smart, da Medical San — laser Nd:YAG Q-Switched, dois
  comprimentos de onda (1064 nm e 532 nm), dedicado só a remoção de pigmento.
  Está na seção "Quem é a Morgana" e virou um argumento na parte técnica.
- **Preço:** não entra faixa na página; o valor sai só na avaliação.

**29/11/2026**

- **Cidades:** o atendimento fixo é em Araranguá. Nas outras cidades não há período
  definido — as viagens acontecem por demanda, quando fecha agenda. A resposta da
  pergunta "onde você atende?" diz isso e convida quem é de fora a entrar na fila.
- **Dor:** ela não usa anestésico nem resfriamento. O que oferece é respeitar o
  limite da cliente, ir com calma e conversar sobre isso na avaliação. A resposta
  de "dói?" reproduz essa posição, sem prometer que não dói.
- **Fotos:** chegaram a foto dela atendendo (topo da página), a do Ômer Smart (seção
  técnica) e oito casos de antes e depois — cinco de micropigmentação de sobrancelha
  e três de tatuagem.
- **Sessões:** ela marcou o número de sessões em cima de cada foto de sobrancelha.
  Na ordem em que aparecem na galeria: traço escuro e fechado, **6**; contorno
  endurecido, **2**; excesso de pigmento, **2**; pigmento acinzentado, **3**;
  contorno pesado, **2**. As tatuagens já estavam com 4, 4 e 4→5 sessões. Cada
  legenda mostra esse número em um selo.

## Depois de aprovada

- Trocar o `wa.me` por um número com rastreio, ou manter e marcar a origem na mensagem
  (hoje a mensagem já chega escrita: "Vim pelo site").
- Domínio próprio apontando para cá, em vez do endereço do GitHub Pages.
- Pixel do Meta e Google Analytics, se for rodar anúncio.
- Trocar os depoimentos fixos pelo widget do Google, que atualiza sozinho.
