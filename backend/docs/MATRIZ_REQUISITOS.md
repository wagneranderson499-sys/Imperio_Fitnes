# Matriz requisito → entidade → endpoint → teste

IDs preservam o Documento de Requisitos original de 15/11/2026.
Rotas abaixo omitem `/api`. **API** significa backend implementado/testado,
não tela integrada. **UI** depende dos colegas; **parcial/externo** identifica
limite real. Nomes de testes referem-se a `ApiIT`, salvo indicação.
Os cenários estão detalhados em [evidências](evidencias/test-summary.json).

## Cadastro/login

| ID | Entidade | Endpoint / ação | Evidência e estado |
|---|---|---|---|
| AUTH-01 | — | Alternar aba Entrar | UI; sem escrita |
| AUTH-02 | plano | GET /public/planos; seleção por UUID | `registrationCreatesAccountStudentEnrollmentAndConsentAtomically`; UI preserva query |
| AUTH-03 | usuario | POST /auth/login | `invalidLoginAndAdminLoginAreGeneric`; API |
| AUTH-04 | — | Mostrar/ocultar senha local | UI; nunca consultar senha |
| AUTH-05 | usuario, spring_session | POST /auth/login | `sessionIsPersistedLogoutInvalidatesCapturedCookie`; API |
| AUTH-06 | token_seguranca | POST /auth/forgot-password e /reset-password | `recoveryUsesHashedSingleUseTokenAndRevokesOldSessions`, `expiredRecoveryTokenIsRejected`; SMTP externo |
| AUTH-07 | usuario | POST /auth/register | `registrationCreatesAccountStudentEnrollmentAndConsentAtomically`; API |
| AUTH-08 | aluno | POST /auth/register | Mesmo teste; normalização no serviço; máscara UI |
| AUTH-09 | aluno | POST /auth/register | `registrationCannotEscalateRoleAndInvalidBirthIsRejected`; menor de idade pendente |
| AUTH-10 | usuario | POST /auth/register | `duplicateEmailIsGenericAndDoesNotDuplicateRows`; API |
| AUTH-11 | plano, matricula | GET /public/planos; POST /auth/register | `unavailablePlanRollsBackWholeRegistration`; API |
| AUTH-12 | usuario | POST /auth/register | `RulesTest.passwordRejectsShortAndMismatched`, `passwordRejectsBcryptTruncation`; API |
| AUTH-13 | consentimento, aluno, matricula | POST /auth/register | `registrationCreatesAccountStudentEnrollmentAndConsentAtomically`; API |
| AUTH-14 | matricula, contrato, cobranca | POST /admin/matriculas/{id}/decisao | `approvalSnapshotsPriceAndWaitsForPayment`; API |
| AUTH-15 | usuario | GET /auth/me | `anonymousAndStudentCannotAccessAdministrativeEndpoints`; redirecionamento UI |

## Portal do Aluno

| ID | Entidade | Endpoint / ação | Evidência e estado |
|---|---|---|---|
| ALU-01 | contrato, cobranca | GET /me/dashboard | `profileDashboardAndConsentsUsePersistedData`; API |
| ALU-02 | acesso_catraca, aluno | GET /me/dashboard | Mesmo teste; parcial: presença não prova treino concluído |
| ALU-03 | ficha_treino | GET /me/treinos | `templateAssignmentAndLoadPersist`; navegação UI |
| ALU-04 | evolucao_carga | GET/POST /me/cargas | Mesmo teste; foco no campo é UI |
| ALU-05 | rotina_semanal | GET /me/rotina | `weeklyRoutineValidatesCardinalityAndExceptionIsIndependent`; UI abre seção |
| ALU-06 | entrega_notificacao, cobranca | GET /me/dashboard e /me/notificacoes | `profileDashboardAndConsentsUsePersistedData`, `notificationsRespectPreferencesTrackReadsAndDeduplicate`; API |
| ALU-07 | ficha_exercicio, exercicio | GET /me/treinos/{id} | `templateAssignmentAndLoadPersist`; API |
| ALU-08 | evolucao_carga | GET/POST /me/cargas | Mesmo teste; carga negativa e ficha vencida recusadas |
| ALU-09 | evolucao_carga | POST /me/cargas | Mesmo teste; persistência API |
| ALU-10 | ficha_treino | PATCH /me/treinos/{id} | `ownSheetNeedsApprovalBeforeLoads`; API |
| ALU-11 | modelo_treino, ficha_treino | GET /me/modelos; POST /me/treinos | `templateAssignmentAndLoadPersist`; API |
| ALU-12 | ficha_exercicio | POST/PUT /me/treinos[/{id}] | `draftSheetExercisesCanBeEditedBeforeReview`; API |
| ALU-13 | ficha_treino | POST /me/treinos e /{id}/aprovacao | `ownSheetNeedsApprovalBeforeLoads`; API |
| ALU-14 | rotina_dia | PUT /me/rotina | `weeklyRoutineValidatesCardinalityAndExceptionIsIndependent`; API |
| ALU-15 | rotina_semanal, auditoria | PUT /me/rotina | Mesmo teste; API |
| ALU-16 | excecao_rotina | POST /me/rotina/excecoes | Mesmo teste; API |
| ALU-17 | rotina_semanal, excecao_rotina | GET /me/rotina | Mesmo teste; API |
| ALU-18 | acesso_catraca, aluno | GET /me/frequencia | `frequencyOnlyUsesStoredIdempotentEvents`; dados persistidos, fornecedor externo |
| ALU-19 | acesso_catraca | GET /me/frequencia | Mesmo teste; API paginada |
| ALU-20 | aluno | statusBiometria no GET /me | Externo; nenhuma coleta/integração facial |
| ALU-21 | contrato, cobranca | GET /me/contratos e /me/cobrancas | `approvalSnapshotsPriceAndWaitsForPayment`; API |
| ALU-22 | pagamento | GET /me/pagamentos | `financialHistoryFiltersByDateAndStatus`; parcial: sem comprovante de gateway |
| ALU-23 | solicitacao_contrato | POST /me/solicitacoes | `planChangeClosesOldContractAndSnapshotsNewConditions`; impacto sem pró-rata |
| ALU-24 | solicitacao_contrato, contrato | POST /me/solicitacoes | `cancellationRequiresDecisionAndKeepsFinancialHistory`; API |
| ALU-25 | contrato, cobranca | GET /me/cobrancas; PATCH admin status | Parcial: vencida calculada e suspensão manual; política automática/catraca pendentes |
| ALU-26 | preferencia_notificacao | GET/PUT /me/preferencias | `notificationsRespectPreferencesTrackReadsAndDeduplicate`; API |
| ALU-27 | preferencia_notificacao, consentimento | PUT /me/preferencias | `notificationOptOutIsRecordedAsIgnored`; API |
| ALU-28 | notificacao, processamento_notificacao | POST /admin/notificacoes/ausencias | `absencesCreateDeduplicatedCampaignsWithoutInventingAttendance`; API opt-in, sem scheduler |
| ALU-29 | usuario, aluno, token_seguranca | PATCH /me; POST /auth/email-change | `emailChangeRequiresReauthenticationAndProofOfNewAddress`; API |
| ALU-30 | aluno | GET /me | Externo; NAO_CONFIGURADA, sem coleta |
| ALU-31 | usuario, aluno | PATCH /me | `profileDashboardAndConsentsUsePersistedData`; API |
| ALU-32 | secao_home | GET /public/home, conteudo.contato.waLink | API de contato; telefone oficial e abertura do link dependem da equipe |

## Admin do Portal

| ID | Entidade | Endpoint / ação | Evidência e estado |
|---|---|---|---|
| ADM-01 | aluno, contrato, matricula | GET /admin/dashboard e /admin/alunos | `administrativeEditsHaveOptimisticLockAndAudit`, `paginationAndSortRejectUnboundedOrInjectedValues`; API |
| ADM-02 | aluno, contrato, cobranca | GET /admin/alunos/{id}; consultas por alunoId | Mesmos cenários cadastrais/financeiros; UI compõe modal |
| ADM-03 | — | Atalhos de seção | UI |
| ADM-04 | matricula | GET /admin/matriculas; POST /{id}/decisao | `approvalSnapshotsPriceAndWaitsForPayment`; API |
| ADM-05 | usuario, aluno | POST /admin/alunos | `administrativeInvitationRequiresActivation`; API |
| ADM-06 | plano, aluno | POST /admin/alunos | Mesmo teste; sem aceitar estado facial/role arbitrário |
| ADM-07 | usuario, matricula, auditoria | POST /admin/alunos | Mesmo teste; convite 48h, SMTP externo |
| ADM-08 | — | Limpar formulário | UI; sem chamada |
| ADM-09 | usuario, aluno, auditoria | PATCH /admin/alunos/{id} | `administrativeEditsHaveOptimisticLockAndAudit`; API |
| ADM-10 | modelo_treino, modelo_exercicio | POST /admin/modelos | `templateAssignmentAndLoadPersist`; API |
| ADM-11 | modelo_treino, modelo_exercicio | PUT /admin/modelos/{id} | `templateEditsDoNotRewriteAssignedSheets`; API |
| ADM-12 | modelo_treino | GET/DELETE /admin/modelos/{id} | Consulta/arquivamento implementados; regressão de cópia no teste anterior |
| ADM-13 | ficha_treino, ficha_exercicio | POST /admin/treinos/atribuicoes | `templateAssignmentAndLoadPersist`; vigência começa na data atual |
| ADM-14 | ficha_treino, auditoria | POST /admin/treinos/{id}/decisao | `ownSheetNeedsApprovalBeforeLoads`; API |
| ADM-15 | contrato, cobranca | GET /admin/contratos e /admin/cobrancas | `financialHistoryFiltersByDateAndStatus`; bloqueio automático pendente |
| ADM-16 | solicitacao_contrato, contrato | Consultas e decisões de solicitação | Parcial: não há edição arbitrária do vencimento contratual |
| ADM-17 | contrato, auditoria | PATCH /admin/contratos/{id}/status | `suspensionCannotBypassInitialPaymentAndPreservesFinancialAccess`; API |
| ADM-18 | pagamento, cobranca | POST /admin/pagamentos | `paymentsAreIdempotentAndActivateOnlyAfterSettlement`, `concurrentDuplicatePaymentCreatesOneReceipt`; API |
| ADM-19 | pagamento | GET /admin/pagamentos | `financialHistoryFiltersByDateAndStatus`; API |
| ADM-20 | usuario, contrato | Sessão ativa e status contratual | Parcial: revogação funcional; autorização física GatePort sem implementação |
| ADM-21 | notificacao | POST /admin/notificacoes | `notificationsRespectPreferencesTrackReadsAndDeduplicate`; preview/templates visuais UI |
| ADM-22 | entrega_notificacao | POST /admin/notificacoes | Alcance persistido; TODOS/ATIVOS/ALUNO; sem endpoint de prévia de alcance |
| ADM-23 | notificacao, entrega_notificacao | POST campanha e /processamento | `notificationsRespectPreferencesTrackReadsAndDeduplicate`, `missingProviderIsFailureNotSuccessfulDelivery`; API |
| ADM-24 | entrega_notificacao, tentativa_entrega | GET /admin/notificacoes/{id}/entregas | Falhas/tentativas contadas; histórico detalhado de tentativas no banco |

## Admin da Home

| ID | Entidade | Endpoint / ação | Evidência e estado |
|---|---|---|---|
| HOME-01 | — | Menu/atalhos | UI |
| HOME-02 | versao_home e filhas | PUT /admin/home/rascunho | `homeDraftIsPrivateAndPublishingPreservesHistory`; API |
| HOME-03 | versao_home e filhas | GET /admin/home/previa | Mesmo serviço de rascunho; renderização UI |
| HOME-04 | home_estado, historico_publicacao | POST /admin/home/publicar | `concurrentPublicationHasOneWinnerAndOnePublicVersion`, `publicationFailureRollsBackPointerAndAllStatuses`; API |
| HOME-05 | arquivo_midia, banner_home | POST /admin/uploads; PUT rascunho | `uploadIsPrivateUntilReferencedByPublishedVersion`, `uploadRejectsActiveContentAndNonAdmin`; API |
| HOME-06 | banner_home | PUT /admin/home/rascunho | `homeDraftIsPrivateAndPublishingPreservesHistory`; DTO texto simples |
| HOME-07 | banner_home | PUT /admin/home/rascunho | Destinos internos permitidos no DTO; UI seleciona plano |
| HOME-08 | banner_home | PUT /admin/home/rascunho | Campo ativo persistido; renderização UI |
| HOME-09 | arquivo_midia, banner_home | PUT rascunho com imagemId escolhido | UI/confirmação; foto padrão oficial não fornecida |
| HOME-10 | secao_home | PUT /admin/home/rascunho | Conteúdo persistido; horários em contato.horarios |
| HOME-11 | secao_home | PUT /admin/home/rascunho | Array ordenado de diferenciais, validação tipada |
| HOME-12 | plano | POST /admin/planos | `approvalSnapshotsPriceAndWaitsForPayment`; API |
| HOME-13 | plano, contrato | PUT/DELETE /admin/planos/{id} | Snapshot testado; arquivamento lógico e proteção de contrato no serviço |
| HOME-14 | galeria_item, arquivo_midia | POST uploads; PUT rascunho | `uploadIsPrivateUntilReferencedByPublishedVersion`; múltiplo = uma chamada por imagem |
| HOME-15 | secao_home | PUT rascunho; GET /public/home | Validação HTTPS/wa.me e número; número real pendente |
| HOME-16 | secao_home | PUT /admin/home/rascunho | Instagram HTTPS permitido, sem URL arbitrária |
| HOME-17 | secao_home | PUT /admin/home/rascunho | Endereço/canais persistidos; conteúdo oficial pendente |
| HOME-18 | secao_home | PUT /admin/home/rascunho | Oito cores obrigatórias #RRGGBB |
| HOME-19 | secao_home | UI escolhe cores; PUT rascunho | Não publica automaticamente |
| HOME-20 | versao_home, home_estado | Salvar → GET prévia → POST publicar | `homeDraftIsPrivateAndPublishingPreservesHistory`, `staleDraftCannotOverwriteOrPublish`; API |
| HOME-21 | home_estado | GET /public/home | `databaseRejectsDraftPublicPointer`; abrir site é UI |
| HOME-22 | plano | DELETE /admin/planos/{id} após confirmação | Serviço protege contratos; cancelar modal não chama API |
| HOME-23 | versao_home e filhas | Mesmo fluxo de rascunho/publicação | Testes Home anteriores; não existe publicação parcial por aba |

## Não funcionais e critérios de aceite

| Critério | Evidência / pendência |
|---|---|
| CT-01, CT-02, CT-03, CT-13 | Menus, navegação, mobile e acessibilidade: responsabilidade UI, não testados nesta entrega |
| CT-04 | Cadastro/matrícula persistidos; seleção prévia/fluxo visual requer integração |
| CT-05, CT-06, CT-11 | Login genérico, sessões e isolamento reais; testes nomeados acima |
| CT-07 | Ficha/carga persistem em PostgreSQL e são relidas via HTTP; atualização visual pendente |
| CT-08 | Exceção semanal testada sem sobrescrever rotina fixa |
| CT-09 | Pagamento sequencial e concorrente idempotente, saldo e ativação testados |
| CT-10 | Rascunho privado, versão pública, histórico, concorrência e rollback testados |
| CT-12 | Deduplicação de ajuste admin testada; callback/reprocessamento de catraca real não existe |
| SQL/integridade | `relationalConstraintsRejectOrphansNegativeValuesAndSecondContract`, `leastPrivilegeRoleCannotChangeSchemaOrAudit` |
| CSRF/CORS/papel | `csrfRejectsAuthenticatedMutationWithoutHeader`, `corsRejectsUnapprovedOriginsAndCookiesAreHttpOnly`, `registrationCannotEscalateRoleAndInvalidBirthIsRejected` |
| Limitação/injeção | `loginRateLimitIsPersistentAndBounded`, `paginationAndSortRejectUnboundedOrInjectedValues` |
| Operação | Ensaio isolado de roles/migration/bootstrap/backup/restore; VM e carga não homologadas |
