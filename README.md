# Finanças do Casal

App web **instalável** (celular e computador) para o casal controlar o dinheiro como um **caixa único**:
lançamentos, faturas dos cartões, contas fixas, parcelamentos, metas e relatórios comparativos.

**Abrir o app:** https://henriquelunelli98-rgb.github.io/financas-casal/

O app começa **vazio**. Na primeira vez, uma configuração guiada pede, em 5 passos:

1. **Vocês**: os nomes. Eles servem só para registrar quem lançou cada item.
2. **Cartões e formas de pagamento**: para cada cartão, o dia de **fechamento** (e, se quiser, o de vencimento e o titular). Pix/Débito e Dinheiro já vêm na lista.
3. **Saldo de hoje**: quanto o casal tem em conta, e o mês em que o controle começa.
4. **Contas fixas**: aluguel, luz, internet… Dá para pular.
5. **Metas**: o limite mensal de cada categoria e quanto guardar por mês. Dá para pular.

Nada vem preenchido: nenhum lançamento, cartão, conta fixa ou meta. Para refazer tudo como se fosse a primeira vez, use **Ajustes → Recomeçar do zero**.

## Contas fixas, parcelas e totais

- **Contas fixas "Todo mês"** (aluguel, internet…) entram sozinhas em todos os meses seguintes, sem data para acabar.
- **Contas fixas "Parcelada"** (algo comprado no cartão em N vezes): informe o nº de parcelas e qual parcela é no mês de início. Ela aparece como "3/10", "4/10"… e some sozinha depois da última.
- **Compras lançadas em "Lançar" com parcelas** também aparecem só até a última parcela.
- Ao cadastrar contas fixas e metas (na configuração inicial e em Ajustes), o **valor total** fica sempre visível.

## Aparência

Em **Ajustes → Aparência**, cada aparelho escolhe a sua:

- **Modo**: Automático (segue o claro/escuro do celular), Claro ou Escuro.
- **Cor de destaque**: Verde-petróleo, Azul oceano, Ametista, Rosé, Terracota ou Grafite.
- **Papel de parede**: Alianças, Pontos, Ondas, Aurora ou Liso.

## Regras (as mesmas da planilha)

| | |
|---|---|
| **Cartão de crédito** | Uma compra **antes** do dia de fechamento entra na fatura do mês. **No dia** do fechamento ou depois, entra na fatura do mês seguinte. Os painéis usam o mês da fatura, que é quando o dinheiro sai. |
| **Pix, débito, dinheiro** | Contam no mês da própria data. |
| **Parcelado** | A compra é lançada uma vez, com o valor total e o nº de parcelas. Cada parcela cai na fatura certa, com os centavos exatos. |
| **Contas fixas** | Entram sozinhas todo mês. Se o valor de um mês for diferente, toque na conta e ajuste só aquele mês. |
| **Metas** | O app avisa quando o gasto passa de 80% (atenção) e de 100% (estourou). |

## Telas

- **Início**: sobra do mês, saldo acumulado, faturas, metas e últimos lançamentos. Os **Ajustes** ficam no botão do canto superior.
- **Lançamentos**: lista do mês, com filtros por tipo e pessoa.
- **Lançar** (botão +): despesa, receita ou investimento, com categoria, forma de pagamento, parcelas e quem lançou.
- **Faturas**: a fatura de cada cartão, separada em fixas, parcelas e dia a dia, além das parcelas futuras.
- **Relatórios**:
  - **Comparar meses**: escolha um mês A e um mês B e compare o caixa, os grupos, as categorias, os cartões e quem lançou. Aparecem também as categorias que mais subiram e as que mais caíram, e o mês B contra a média dos 3 meses anteriores.
  - **Evolução**: gráfico dos últimos 6 ou 12 meses, tabela mês a mês e resumo por trimestre.

## Instalar no celular

Abra o link uma vez com internet e instale:

- **iPhone**: abra no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
- **Android**: abra no Chrome, toque no menu ⋮ e depois em **Instalar app**.
- **Computador** (Chrome ou Edge): use o ícone de instalar na barra de endereço.

Depois de instalado, o app abre até sem internet. Quando o projeto for atualizado no GitHub, a versão nova é baixada sozinha na próxima vez que o app abrir com internet.

## Onde ficam os dados

### Modo aparelho (padrão)

Sem nenhuma configuração, os dados ficam **só no aparelho**, no navegador.

- Em **Ajustes → Backup** dá para salvar tudo num arquivo e restaurar em outro aparelho.
- Ainda em Ajustes, escolha **quem está usando** o aparelho.

### Modo nuvem (os dois juntos, em tempo real)

Neste modo, cada um entra com o próprio e-mail no próprio celular, e os dois veem tudo junto.

1. Crie uma conta gratuita em https://supabase.com e clique em **New project**. Use a região *South America (São Paulo)*.
2. Abra **SQL Editor → New query**, cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**.
3. *(Recomendado)* Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**.
4. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.
5. Aqui no GitHub, abra o arquivo [`config.js`](config.js), clique no lápis ✏️, cole os dois valores e clique em **Commit changes**. Em 1 a 2 minutos o app passa a pedir login.
6. Um de vocês cria a conta, escolhe **Começar o controle** e faz a configuração guiada. O **código de convite** aparece em Ajustes; o outro cria a própria conta e escolhe **Tenho um convite**.

> A chave *anon* pode ficar pública: ela é feita para isso. Quem protege os dados são as regras de segurança (RLS) do `schema.sql`, que só deixam cada casal ver os próprios lançamentos.

## Estrutura do repositório

| Caminho | O que é |
|---|---|
| `index.html`, `assets/`, `icons/`, `manifest.webmanifest`, `sw.js` | O app pronto, servido pelo GitHub Pages (não editar à mão) |
| `config.js` | Liga o modo nuvem (Supabase). Pode ser editado direto no GitHub |
| `supabase/schema.sql` | Tabelas, segurança (RLS), convite do casal e tempo real |
| `codigo-fonte/` | O código do app em React + TypeScript |
| `codigo-fonte/src/lib/finance.ts` | As regras: fatura, parcelas, contas fixas, resumo do mês, metas e comparativos (com testes) |
| `codigo-fonte/src/lib/setup.ts` | A configuração inicial |

### Para alterar o código

Precisa do Node.js 18 ou mais novo.

```bash
cd codigo-fonte
npm install
npm run dev        # abre em http://localhost:5173
npm test           # testes das regras
npm run publicar   # gera o app e atualiza os arquivos da raiz do repositório
```

Depois, é só fazer o commit e o push. O GitHub Pages publica a versão nova sozinho.
