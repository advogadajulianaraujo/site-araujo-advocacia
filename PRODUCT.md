# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Duas partes no mesmo repositório, com públicos diferentes.

- **Site público** (araujoadvocaciasc.com.br): pessoas de Tubarão/SC e região que procuram advogado. Na maioria, trabalhadores que saíram da empresa, segurados do INSS e famílias. Chegam pelo Google, pelo Instagram ou por indicação, quase sempre pelo celular, muitas vezes preocupadas e com pouca familiaridade com termos jurídicos. Clientes que já têm processo voltam ao site para acompanhar o caso em /acompanhe/.
- **Painel do escritório** (/painel/): a equipe, no computador do escritório, muitas horas por dia. Advogadas e assistentes jurídicas cuidam de intimações, prazos, petições e audiências; secretaria e RH cuidam de avisos ao cliente, cobranças e assinaturas; a administração (Dra. Júlian) confere, aprova e acompanha números. O celular é uso ocasional.
- Dentro do painel há um painel à parte para a administração de um prédio (Edifício Future), usado por outra pessoa da família.

## Product Purpose

- **Site:** explicar cada área de atuação em linguagem simples e levar a pessoa a falar com o escritório pelo WhatsApp. Também oferece o "Acompanhe seu processo", calculadoras (rescisão, prazo para entrar com a ação) e o blog.
- **Painel:** sistema de gestão do escritório que junta, num lugar só, os PRAZOS (intimações dos tribunais) e a COBRANÇA DE HONORÁRIOS. Sucesso: nenhum prazo perdido, nenhuma audiência sem o cliente avisado, honorários recebidos em dia e cada pessoa da equipe sabendo o que fazer hoje.
- Hoje o painel atende a Araújo Advocacia; foi pensado para ser vendido depois a outros escritórios de advocacia.

## Positioning

O painel lê sozinho as intimações (portais eproc e PJe pelo login do advogado, Diário de Justiça Eletrônico Nacional e e-mails dos tribunais), calcula a data do prazo, cria a tarefa para quem cuida da área e liga tudo ao cliente e à cobrança (PIX, boleto, parcelas, recibos). Regras do escritório vêm embutidas: o portal do tribunal manda na data, prazo nunca fica sem data, na dúvida vale o prazo mais curto, e o robô prepara enquanto uma pessoa confere e dá o OK.

## Operating Context

- Tribunais mais usados: TJSC (eproc), TRT12 (PJe), Justiça Federal/TRF4 (eproc).
- O WhatsApp é o canal com o cliente; o painel monta as mensagens e a pessoa envia.
- Google Workspace do escritório: Drive (pastas dos clientes, modelos), Docs (documentos gerados), Agenda (audiências), Gmail (avisos dos tribunais e do banco).
- Fluxo fixo do cliente: documentos gerados → aguardando assinatura → assinado (honorário entra em Cobranças) → petição inicial → protocolo → processo em andamento.

## Capabilities and Constraints

- Painel em JavaScript puro, sem framework; site em HTML/CSS estático servido pelo GitHub Pages. Dados no Supabase com a planilha do Google como reserva; servidor no Google Apps Script.
- Política de segurança do painel (CSP): nada de `style="…"` no HTML; cor e tamanho dinâmicos só por `element.style.setProperty`. Bibliotecas externas só dos CDNs permitidos; gráficos são SVG/HTML feitos no próprio painel.
- O repositório é público: nenhum dado de cliente em código, exemplo ou teste (usar dados inventados).
- Perfis com permissões diferentes: administração, advogada, assistente, secretaria e RH (o RH não vê os totais a receber).
- Termos usados pela equipe: Intimações, Prazos, Audiências, Tarefas, Cobranças, Biblioteca (documentos), CRM, Acompanhe.
- Site segue o Provimento 205/2021 da OAB: sem promessa de resultado, sem preço, sem tom de venda; nome e OAB visíveis.

## Brand Commitments

- Nome: Araújo Advocacia; Dra. Júlian Araújo (OAB/SC) e Luís Fernando são o escritório (o site não fala em secretaria nem em equipe de apoio).
- Cores da logo: grafite e dourado, com fundo claro e cartões brancos. No painel, grafite só no menu e no botão principal, dourado só na marca e no item ativo. Decisões da usuária: não voltar ao verde-petróleo nem ao menu claro.
- Cores de situação no painel, sempre com o texto junto: vermelho = vencido ou em risco, âmbar = conferir, verde = feito.
- Letras: Jost nas telas do painel, Bodoni só no login, EB Garamond nos documentos gerados.
- Textos em português simples, na primeira pessoa ("nós"), sem jargão técnico e sem cara de texto de IA.
- Mudanças de visual já aprovadas pela usuária (Início por perfil, Intimações, Tarefas, Cobranças, Processos, Agenda, Audiências, CRM, Relatórios, Biblioteca) ficam; refazer só com prévia aprovada antes.

## Evidence on Hand

- Fotos reais: assets/julian-diplomas.webp, assets/sala-atendimento-2026.webp e outras do escritório em assets/.
- Logos: assets/logo-araujo-3x.png (site) e assets/logo-documentos.png (documentos).
- Textos do blog gerados a partir de notícias oficiais dos tribunais (blog/).
- Não há depoimentos, números de resultado nem preços para usar: não inventar.

## Product Principles

1. Nada pode se perder: todo prazo tem data, toda audiência tem aviso ao cliente, toda cobrança tem alguém cuidando.
2. O robô prepara, a pessoa confere: o painel sugere e faz o trabalho repetitivo; a equipe confirma com um clique e a administração dá o OK.
3. Uma ação clara por linha: cada item mostra o que é, até quando e o próximo passo, com um botão principal.
4. A linguagem do escritório, não a de sistema.
5. Mostrar a fonte: de onde veio a data (portal, diário, e-mail) e quem fez cada coisa.

## Accessibility & Inclusion

- Site: público amplo, inclusive pessoas mais velhas e com pouca leitura, no celular; linguagem simples, letra legível e botões grandes.
- Painel: uso de muitas horas seguidas; bom contraste, letra legível e informação de situação nunca só pela cor.
