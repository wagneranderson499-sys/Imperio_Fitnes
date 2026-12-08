# Planos "só no administrador"

## Por quê

A academia quer planos que o aluno não escolhe sozinho, como o plano família de R$ 1, dado só a quem a academia decidir. Hoje o plano já tem `ativo` e `publico`, mas a tela chama isso de "Público/Oculto", o cadastro de aluno novo no admin não lista planos ocultos (nem o servidor aceita) e o botão "Ativar" torna o plano público de novo.

## Objetivo

Cada plano tem a escolha de visibilidade:

- **Visível para todos**: aparece na Home, no cadastro pelo site e na escolha ou troca de plano do portal.
- **Só no administrador**: não aparece em nenhum desses lugares; só a academia atribui ao aluno em Gerenciar alunos (cadastro novo ou botão Plano).

Um plano "só no administrador" funciona como qualquer outro depois de atribuído: mensalidades, pagamento pelo portal ou na recepção, lembretes e bloqueio por atraso.

## Não objetivos

- Nada muda no banco: `publico=false` passa a significar "só no administrador".
- O aluno não pede nem escolhe plano "só no administrador" por nenhum caminho.

## Abordagens consideradas

1. **Reaproveitar `publico` com novos nomes na tela (escolhida).** Sem migração; o servidor já recusa plano não público no cadastro pelo site, na escolha e na troca do portal, e já aceita no botão Plano do admin. Falta só aceitar no cadastro feito pelo admin.
2. Novo campo `visibilidade` (TODOS/ADMIN). Mais explícito, mas exige migração e muda os mesmos lugares sem ganho para a academia.

## Desenho

- Servidor: regra pura `PlanVisibility.canEnroll(ativo, publico, pelaAcademia)` = `ativo && (publico || pelaAcademia)`, usada na criação de conta (`AuthService.create`): origem ADMIN aceita plano ativo não público; origem PUBLICO continua recusando com o mesmo 404 de antes.
- Admin da Home > Planos: no formulário, a chave "Público" vira a escolha "Visível para todos" / "Só no administrador"; a linha do plano mostra "Visível para todos" ou "Só no administrador"; "Ativar" mantém a visibilidade escolhida; os avisos explicam onde o plano aparece.
- Admin do Portal: cadastro de aluno novo e botão Plano listam todos os planos ativos, com "(só no administrador)" nos ocultos; Planos cadastrados mostra "Visível para todos", "Só no administrador" ou "Inativo".
