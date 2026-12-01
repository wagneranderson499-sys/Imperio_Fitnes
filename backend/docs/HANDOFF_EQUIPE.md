# Integração da equipe

## Entrega de Francisco

Branch `feature/francisco-springboot-postgresql`; backend em `backend/`.
Sem PR/merge automático. Fontes HTML/DOCX preservadas e nenhuma interface
de colega alterada. As notas antigas em `docs/integrantes/` representam
a divisão inicial React/Fastify; não definem sozinhas a nova distribuição
das telas Cadastro/Login, Portal do Aluno e Admin do Portal.

| Responsável na divisão original | Integração que já pode consumir |
|---|---|
| Adriana — Home | GET /api/public/home, /api/public/planos, mídia pública por UUID; tratar estado não publicado e links oficiais |
| Wagner — login/dashboard/identidade | Cookie + CSRF, /auth/me, dashboards admin/aluno, permissões e oito cores do rascunho |
| Igor — banner/apresentação/galeria/contato | Upload multipart, rascunho completo com revisão, campos tipados, preview autenticado |
| Janilson — planos/prévia/publicação | CRUD comercial, snapshots, versões, publicação e restauração; substituir links Next Fit pelo cadastro interno |
| Francisco — banco/API/operação | Contratos, migrations, segurança, evidências, suporte à integração e homologação da VM |

A equipe deve atribuir explicitamente as novas telas/módulos. O backend não
pressupõe que a divisão antiga cubra todo o novo escopo.

## Sequência de integração

1. Usar [API_SPRING_BOOT.md](contratos/API_SPRING_BOOT.md), [OpenAPI](contratos/openapi.json)
   e [matriz de ações](MATRIZ_PROTOTIPOS_API.md).
2. Levantar ambiente local com banco e admin próprios; cadastrar planos reais
   de homologação. Não copiar UUIDs de teste nem credenciais.
3. Integrar CSRF/login/identidade primeiro; depois carregar dados e mutações.
4. Tratar revisão/409, sessões expiradas, estados vazios e falhas de entrega.
5. Validar a tela contra resposta HTTP e banco; somente então remover mock
   daquela interação. Os protótipos originais ficam preservados.
6. Homologar fluxo completo com a equipe e registrar evidência visual separada.

## Pendências externas e funcionais delimitadas

| Item | Situação / próxima decisão |
|---|---|
| VM Debian/Proxmox | Sem acesso fornecido; instalar/homologar conforme runbook |
| TLS/DNS/WhatsApp/Instagram/endereço | Domínio e dados oficiais não confirmados |
| SMTP | Adaptador e configuração disponíveis; entrega real não homologada |
| Gateway/comprovantes/estornos | Não contratado; só registro administrativo de recebimento |
| Catraca/facial | GatePort sem adaptador; sem coleta biométrica |
| Política comercial | Confirmar preços, periodicidades, carência, bloqueio, cancelamento, troca e pró-rata |
| Inadimplência | Situação vencida calculada e suspensão manual; bloqueio automático/portaria pendentes |
| Recorrência financeira | Cobrança inicial automática; demais cobranças por admin, sem scheduler |
| Termos/menores/LGPD | Validar documento jurídico, menor de idade, retenção e direitos do titular |
| Fichas | Aprovação livre configurável; atribuição começa hoje, sem editor de vigências futuras |
| Notificações | Opt-in e fila; acionamento manual, sem agendamento ou push/WhatsApp real |
| Convite expirado | Não há endpoint de reenvio de ativação; definir operação assistida antes de uso público |
| Métricas | Presença não equivale a execução de treino; meta é configurável pelo aluno |
| Catálogo/mídia histórica | Mídia já publicada segue acessível por referência histórica; remoção definitiva precisa política própria |
| Portal/admin visual | Donos das telas devem integrar e executar E2E/mobile/acessibilidade |
| SLA/capacidade | Metas e testes de carga ainda não definidos |

Não considerar a implantação ou as integrações externas concluídas apenas
pela existência dos controllers, portas ou scripts.
