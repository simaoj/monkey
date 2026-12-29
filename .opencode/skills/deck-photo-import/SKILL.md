---
name: deck-photo-import
description: Use when someone provides a photo showing an entire Yu-Gi-Oh! deck laid out side by side and asks to identify, verify, import, or register its cards in Monkey. Also use for bulk deck-photo catalog checks and registering both the deck and the user's physical card collection. Requires the Monkey remote MCP tools.
---

# Importar um deck fotografado no Monkey

Leia a imagem enviada pelo usuário; **não** envie o arquivo ao MCP. O MCP recebe apenas nomes/códigos/quantidades revisados. Se a imagem estiver borrada, cortada ou com cartas sobrepostas, peça outra foto ou recortes antes de prosseguir.

1. **Inventário visual.** Liste cada carta distinguível, a quantidade de cópias e a seção (`main`, `extra`, `side`) apenas se a disposição da foto permitir. Não invente nomes, passcodes, raridades ou códigos de edição. Se a seção não estiver clara, pergunte. Cartas iguais em duas seções exigem correção do usuário, pois o modelo atual do Monkey não permite isso.
2. **Verificação em lote.** Chame `verify_cards` **uma vez** com todas as cartas distintas visíveis, usando o nome legível ou passcode impresso. O resultado contém candidatos; não escolha automaticamente o primeiro para `review` ou `not_found`. Compare nome, arte e tipo com a foto; para candidatos ambíguos, peça recorte ou confirmação. Se alguma carta não puder ser verificada, interrompa a importação completa em vez de cadastrá-la por suposição.
3. **Edições e acervo.** Para cada cópia física, use o `setCode` impresso no cartão quando legível. Se não for legível, mostre `UNKNOWN` na prévia e peça autorização explícita para registrar a edição como desconhecida. Não use um código de edição do catálogo como se fosse o da cópia fotografada. Raridade é opcional: omita se incerta.
4. **Revisão antes da escrita.** Mostre ao usuário nome do deck, lista completa com nome, passcode, quantidade, seção, edição (inclusive `UNKNOWN`) e totais main/extra/side. Pergunte explicitamente se pode cadastrar **o deck e essas quantidades no acervo**. Sem confirmação, pare aqui.
5. **Gravação única.** Depois da confirmação, gere um UUID `importId`, mantenha o mesmo UUID em retentativas da *mesma* lista e chame `register_deck_bulk` uma vez com `confirmed: true`. Não chame a ferramenta para listas diferentes com o mesmo UUID. Informe o ID do deck retornado e se a chamada foi repetida (`replayed`). Não diga que a foto foi salva: ela não é armazenada pelo MCP.

Os nomes das ferramentas podem aparecer com prefixo do servidor (por exemplo, `monkey_verify_cards` e `monkey_register_deck_bulk`). A busca é em lote no MCP; não faça uma chamada por carta. Se o servidor não estiver conectado ou faltar credencial, oriente a pessoa a configurar o MCP conforme `backend/README.md` e não tente contornar a autenticação.
