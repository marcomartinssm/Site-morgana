# CRM da clínica — notas para o Claude

Site estático (HTML, CSS e JS puros, sem build), publicado pelo GitHub Pages a partir
da branch `main` do repositório **público** `marcomartinssm/Site-morgana`.

## Ao publicar: trocar o `?v=` do index.html

Os arquivos de `css/` e `js/` são servidos com `Cache-Control: max-age=600`. Sem um
parâmetro de versão, o navegador da Morgana pode carregar o HTML novo junto com CSS ou
JS velhos do cache e a tela quebra — foi o que aconteceu em 01/01/2027.

Antes de cada merge para a `main`, troque o `?v=` de **todos** os `<link>` e `<script>`
do `index.html` de uma vez:

```bash
sed -i '' 's/?v=[0-9a-z]*"/?v=AAAAMMDDx"/g' index.html
```

## O repositório é público

Nunca coloque valores financeiros, faturamento, nomes de clientes ou dados pessoais em
mensagem de commit, título ou corpo de PR. As pastas `backups/`, `relatorios/` e
`.claude/` estão no `.gitignore` e não devem entrar no repositório.

## Testar antes de publicar

`python3 -m http.server 8000` e abrir `localhost:8000`. **O localhost aponta para o banco
de produção**: bloqueie a escrita antes de mexer em qualquer coisa.

```js
window.sbWrite = async l => null;
```
