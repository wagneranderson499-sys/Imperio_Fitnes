# Segurança e privacidade

## Controles implementados

- BCrypt custo 12; senha 12..64 caracteres, <=72 bytes; confirmação obrigatória.
- Login/cadastro/recuperação com mensagens genéricas onde há risco de enumeração.
  Comparação com hash fictício no login de usuário ausente.
- Sessão JDBC, ID rotacionado no login, cookie HttpOnly/SameSite=Lax,
  Secure obrigatório em produção. 30min ociosa/8h absoluta.
- Senha/e-mail requerem senha atual; troca de e-mail só após token no destino.
  Tokens 256 bits, apenas SHA-256 persistido, expiração e consumo único.
- Revogação por exclusão da sessão + `auth_version`, conferida em cada acesso.
  Desativação administrativa bloqueia a sessão existente.
- Spring Security: rotas públicas explicitamente listadas, admin exige ADMIN,
  `/me` exige ALUNO, restantes negadas. Propriedade conferida nas consultas.
- CSRF servidor em todas as mutações; CORS de origem única com credenciais.
  Campos JSON desconhecidos são recusados, impedindo mass assignment de papel.
- Rate limit persistido por conta/IP, 20 tentativas/15min por ação no padrão;
  Nginx adiciona limite por IP. Chaves armazenadas como SHA-256.
- SQL parametrizado, paginação limitada, ordenação em lista permitida.
- Conteúdo Home em texto simples, links/cores tipados, CSP, nosniff.
  Clientes devem renderizar texto com escaping, nunca `innerHTML` de conteúdo.
- Upload PNG/JPEG conferido por MIME/extensão/conteúdo; reencodificação,
  limites de bytes/pixels, UUID de storage, permissões 0600 e acesso controlado.
- Runtime não tem DDL; alterações de históricos críticos são revogadas
  por grants. Auditoria evita hashes, senhas, tokens e cópia integral de perfil.
- Produção recusa cookie inseguro, origem sem HTTPS, storage relativo,
  documentação pública habilitada e Flyway rodando como aplicação.

## Dados pessoais e limitações explícitas

Biometria não é coletada: nenhum rosto/template/embedding é armazenado.
`statusBiometria=NAO_CONFIGURADA` é o estado implementado; API não aceita
mudança arbitrária pelo navegador. A porta de catraca não tem fornecedor.

Preferências são por finalidade/canal, opt-out por padrão. Alterações geram
registros de aceite/revogação específicos; envio respeita estado atual.
Mensagens de segurança usam o fluxo separado de ativação/recuperação.
Os códigos não aparecem em resposta HTTP nem em log.

Termos e idade mínima dependem da equipe. A versão de termos é registrada,
mas não há conteúdo jurídico aprovado incluído, fluxo de responsável por menor,
exportação/eliminação LGPD, retenção automatizada ou painel de direitos do titular.
Não declarar conformidade jurídica apenas por possuir esses controles.
Pedidos de suporte e acesso a dados devem ser tratados pelo responsável designado.

Frequência e financeiro não geram bloqueio automático por inadimplência:
vencimento é calculado e contrato pode ser suspenso pelo admin com motivo.
Aluno autenticado conserva acesso ao próprio financeiro. Regra física e
eventual limitação de funcionalidades aguardam política comercial definida.

## Dependências

SBOM CycloneDX reproduzível e consulta OSV:

```bash
cd backend
./mvnw -B -ntp org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom
cd ..
python3 scripts/audit-backend-dependencies.py
```

Após a primeira consulta, versões transitivas foram atualizadas no `pom.xml`:
Tomcat 10.1.62, Jackson 2.21.8, JDBC PostgreSQL 42.7.14, Log4j 2.26.1,
Commons Lang 3.22.0. O parent continua Spring Boot 3.5.16.

Spring Framework 6.2.19 é a versão pública disponível da linha 6.2 consultada
no Maven Central. Dois avisos são registrados como não aplicáveis ao código
atual em `backend/dependency-review.json`, **não como correções do framework**:

| Aviso | Pré-condição ausente |
|---|---|
| GHSA-j9f9-w8pj-32f8 | Fluxos SSE com renderização de fragmentos |
| GHSA-pc63-qcmh-9cmg | XsltView/resolver e mapeamento genérico que renderiza views |

Os controllers são REST JSON; não existem essas classes/configurações.
Reavaliar antes de introduzir renderização de views/SSE ou alterar versões.
Script mantém os achados brutos e análise; retorna erro para achado sem análise.
Evidência datada em `docs/evidencias/dependency-audit.json`.
Escopo: dependências Maven de runtime; não inclui OS/JDK, plugins de build
ou dependências Node do legado. Consulta sem achado não equivale a ausência
de vulnerabilidades nem substitui revisão de código.
