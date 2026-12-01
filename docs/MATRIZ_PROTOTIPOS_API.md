# Matriz de ações dos protótipos → API

Fontes imutáveis em `docs/referencias/novo-escopo`; os HTMLs permanecem
demonstrativos. Mapeamento por ID/entidade/teste: [matriz de requisitos](MATRIZ_REQUISITOS.md).
Todas as mutações abaixo exigem cookie + CSRF. Prefixo `/api` implícito.

| Protótipo | Ação / dados | Chamada ou responsabilidade |
|---|---|---|
| Home V3 | Carregar banner/apresentação/galeria/contato/cores | GET /public/home; tratar publicada=false |
| Home V3 | Mostrar planos públicos atuais | GET /public/planos; snapshot visual na Home vem de conteudo.planos |
| Home V3 | Matricule-se / escolher plano | Navegar cadastro com UUID; não abrir Next Fit |
| Home V3 | WhatsApp / Instagram | Links HTTPS da versão publicada; vazios ocultam ação |
| cadastro-login | Abas Entrar/Criar conta, mostrar senha | Apenas estado local do formulário |
| cadastro-login | Carregar políticas e planos | GET /public/config + GET /public/planos |
| cadastro-login | Entrar no portal | GET /auth/csrf → POST /auth/login → renovar CSRF |
| cadastro-login | Criar conta / aceite | POST /auth/register, 202 genérico |
| cadastro-login | Esqueci senha / redefinir | POST /auth/forgot-password; POST /auth/reset-password |
| cadastro-login | Ativar convite/cadastro | POST /auth/activate com código e senha; SMTP configurável |
| portal-aluno | Cartões/resumo/próximo treino/avisos | GET /me/dashboard |
| portal-aluno | Ver meus treinos / selecionar A,B,C | GET /me/treinos e /me/treinos/{id}; agrupamento por diaTreino na UI |
| portal-aluno | Atualizar carga / salvar evolução | POST /me/cargas; reler GET /me/cargas?fichaExercicioId=... |
| portal-aluno | Renomear ficha | PATCH /me/treinos/{id}, nome/revisao |
| portal-aluno | Usar modelo pronto | GET /me/modelos e /{id}; POST /me/treinos com modeloId |
| portal-aluno | Começar do zero / adicionar/remover exercício | GET /me/exercicios; POST ficha / PUT ficha em rascunho |
| portal-aluno | Enviar ficha para revisão | POST /me/treinos/{id}/aprovacao |
| portal-aluno | Checkboxes / resumo rotina | GET /me/rotina; seleção local 0..6 |
| portal-aluno | Alterar rotina semanal | PUT /me/rotina |
| portal-aluno | Trocar apenas nesta semana | POST /me/rotina/excecoes |
| portal-aluno | Frequência / entradas / meta / sequência | GET /me/frequencia; meta em PATCH /me |
| portal-aluno | Integração facial | Mostrar NAO_CONFIGURADA; sem botão de captura funcional |
| portal-aluno | Meu plano / vencimentos | GET /me/contratos e /me/cobrancas |
| portal-aluno | Histórico de pagamentos | GET /me/pagamentos com período/status |
| portal-aluno | Troca/cancelamento / acompanhar solicitação | POST/GET /me/solicitacoes |
| portal-aluno | Preferências por assunto e canal | GET/PUT /me/preferencias |
| portal-aluno | Avisos e marcar leitura | GET /me/notificacoes; POST /me/notificacoes/{entregaId}/leitura |
| portal-aluno | Histórico de entrega | GET /me/notificacoes/entregas |
| portal-aluno | Salvar perfil | GET/PATCH /me com revisão |
| portal-aluno | Alterar e-mail / senha | POST /auth/email-change + /confirm-email; POST /auth/password |
| portal-aluno | Suporte | GET /public/home → contato.waLink oficial |
| portal-aluno | Sair | POST /auth/logout; limpar estado local |
| admin-portal | Entrar como administrador | POST /auth/admin/login; renovar CSRF |
| admin-portal | Indicadores / lista / filtros | GET /admin/dashboard e /admin/alunos |
| admin-portal | Ver detalhes | GET /admin/alunos/{id} + contratos/cobranças filtrados por alunoId |
| admin-portal | Matrículas / aprovar / rejeitar | GET /admin/matriculas; POST /{id}/decisao |
| admin-portal | Cadastrar aluno / convite 48h | POST /admin/alunos, sem senha nem status facial arbitrário |
| admin-portal | Limpar formulário | Local; não altera banco |
| admin-portal | Editar/salvar dados | PATCH /admin/alunos/{id}; revisão/motivo |
| admin-portal | Criar/editar catálogo de exercícios | POST/PUT /admin/exercicios[/{id}] |
| admin-portal | Novo modelo / salvar / editar / arquivar | GET/POST/PUT/DELETE /admin/modelos[/{id}] |
| admin-portal | Atribuir treino | POST /admin/treinos/atribuicoes |
| admin-portal | Revisar ficha do aluno | GET /admin/treinos[/{id}]; POST /{id}/decisao |
| admin-portal | Situação/financeiro por aluno | GET /admin/contratos, /admin/cobrancas, /admin/pagamentos |
| admin-portal | Salvar situação | PATCH /admin/contratos/{id}/status; ATIVO/SUSPENSO + motivo |
| admin-portal | Registrar cobrança/recebimento | POST /admin/cobrancas e /admin/pagamentos; referência única |
| admin-portal | Aprovar troca/cancelamento | GET /admin/solicitacoes; POST /{id}/decisao |
| admin-portal | Ajustar frequência com justificativa | POST /admin/frequencia/ajustes; não simula fornecedor |
| admin-portal | Título/categoria/mensagem/destinatário | Edição/preview local; POST /admin/notificacoes enfileira |
| admin-portal | Enviar lote / acompanhar | POST /admin/notificacoes/processamento; GET campanhas e /{id}/entregas |
| admin-portal | Processar ausências | POST /admin/notificacoes/ausencias; desabilitado por padrão |
| admin-home | Início / abas / alternar admins | Navegação UI; mesma identidade via GET /auth/me |
| admin-home | Carregar edição | GET /admin/home/rascunho; 404 inicia revisão 0 |
| admin-home | Salvar rascunho em qualquer seção | PUT /admin/home/rascunho com conteúdo completo tipado + revisão |
| admin-home | Ver prévia | GET /admin/home/previa; renderizar isolado da Home pública |
| admin-home | Publicar alterações / Publicar na Home | POST /admin/home/publicar com id/revisao |
| admin-home | Banner: upload / texto / botão / ativo | POST /admin/uploads + PUT rascunho |
| admin-home | Usar foto padrão | Confirmar na UI; usar UUID previamente cadastrado; PUT rascunho |
| admin-home | Apresentação / horários / diferenciais | PUT rascunho; horários em contato.horarios; array ordenado |
| admin-home | Novo plano / editar / benefícios / preço | POST/PUT /admin/planos[/{id}], depois atualizar snapshot do rascunho |
| admin-home | Modal excluir: cancelar / confirmar | Cancelar local; DELETE /admin/planos/{id} arquiva se permitido |
| admin-home | Galeria: múltiplas imagens / ordenar / ocultar | Uma chamada uploads por imagem; PUT rascunho galeria ordenada/ativo |
| admin-home | WhatsApp / Instagram / endereço / canais | PUT rascunho contato tipado; validar os valores oficiais |
| admin-home | Oito cores / restaurar originais | Seleção local + PUT rascunho; publicar separadamente |
| admin-home | Histórico / restaurar versão | GET /admin/home/versoes[/{id}]; POST /{id}/restaurar |
| admin-home | Abrir Home / versão vigente | GET /public/home e navegação para página pública |

## Diferenças que o frontend precisa tratar

- Sem timers que simulam sucesso: aguardar resposta real e tratar 400/401/403/409/429.
- Sem `localStorage` como banco, sessão ou publicação; pode haver apenas estado
  transitório de formulário ainda não salvo.
- Antes de PUT, transformar projeção de leitura em DTO de escrita, em especial
  `beneficiosJson` → `beneficios` no plano e referências mínimas no conteúdo Home.
- Somente dados persistidos alimentam indicadores; campo desconhecido é recusado.
- Sem botão de pagamento que “confirma PIX”, captura facial ou envio externo
  marcado como concluído sem fornecedor. Alcance de campanha não significa entrega.
- Notas antigas de responsabilidade dos colegas ficam preservadas como legado;
  a redistribuição das quatro interfaces deve ser combinada pela equipe.
