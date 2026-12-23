# Império Fitness Academia

![Página inicial e tela de planos do site](docs/imagens/telas.png)

Sistema para uma academia de São Caetano de Odivelas, no Pará. Reúne o site público, o portal do aluno, o painel da administração e um aplicativo de celular, todos ligados ao mesmo servidor.

**Site:** https://imperio-fitnes.onrender.com

O projeto está em fase de testes. A hospedagem é gratuita, então o primeiro acesso pode levar cerca de um minuto.

## O que o sistema faz

- **Aluno:** cria a conta, escolhe o plano, paga por PIX ou cartão pelo Mercado Pago e acompanha treinos, evolução de cargas e vencimento.
- **Administração:** edita o site, cadastra planos e alunos, monta os treinos, registra pagamentos e envia avisos.
- **Lembretes:** o servidor avisa o aluno quando o mês de treino está acabando.
- **Catraca:** a liberação de entrada pelo leitor facial já está programada, mas ainda não foi ligada ao equipamento da academia.

## Tecnologias

| Parte | Pasta | Usa |
| --- | --- | --- |
| Servidor | `backend/` | Java 21, Spring Boot, Spring Security, PostgreSQL, Flyway |
| Site, portal e painel | `frontend/` | React, TypeScript, JavaScript, Tailwind CSS, Vite |
| Aplicativo | `mobile/` | React Native, Expo |
| Ligação com a catraca | `ponte-catraca/` | Node.js |

## Como rodar

Precisa de Node 22.12 ou mais novo, Java 21 e PostgreSQL 17.

Na raiz do projeto, para o site:

```bash
npm run setup
npm run dev
```

O site abre em http://localhost:5173. A configuração do banco e do servidor está em [backend/README.md](backend/README.md), e a do aplicativo em [mobile/README.md](mobile/README.md).

A arquitetura, os requisitos e o contrato da API ficam em [docs/](docs/).

## Equipe

Projeto iniciado em equipe. A divisão inicial do trabalho está em [docs/integrantes](docs/integrantes).
