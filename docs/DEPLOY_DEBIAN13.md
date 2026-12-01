# Implantação — Debian 13 / Proxmox

**Runbook preparado; implantação na VM ainda não realizada.** Os ensaios
locais usam PostgreSQL efêmero. Não comprovam HTTPS, DNS, firewall, recursos
ou configuração da VM. Não reutilizar credenciais de exemplo.

## 1. Pré-requisitos e inventário

Registrar hostname/IP, RAM, disco, Java, versão do PostgreSQL, clusters,
bancos/schemas existentes, portas, usuário SSH e domínio autorizado.
Confirmar backup dos dados existentes antes de executar DDL. Não remover
o backend legado nem suas tabelas. Evitar dois backends na mesma rota `/api`.

No Debian 13, instalar Java 21, PostgreSQL 17, cliente/contrib, Nginx e
ferramentas de certificados conforme os repositórios aprovados da VM:

```bash
sudo apt update
sudo apt install openjdk-21-jre-headless postgresql-17 postgresql-client-17 postgresql-contrib nginx
java -version
psql --version
```

Build e migrations exigem **JDK 21**, Git e acesso ao Maven Central.
Pode-se gerar o JAR em CI/estação e copiar um release verificado à VM.
Não instalar Docker como requisito de produção: PostgreSQL fica local.
Docker é usado apenas nos testes.

PostgreSQL deve escutar em loopback; `pg_hba.conf` permite só o banco e roles
necessários, com SCRAM-SHA-256. Não publicar 5432/8080 no firewall.
Nginx atende 80/443; SSH restrito conforme rede administrativa.

## 2. Roles e schema — somente banco novo confirmado

```bash
sudo -u postgres createdb imperio_fitness
sudo -u postgres psql -d imperio_fitness -v ON_ERROR_STOP=1 -f scripts/deploy/database-roles.sql
sudo -u postgres psql -d imperio_fitness
```

Dentro do psql, `\password fitness_migrator` e `\password fitness_app`.
Não colocar senha em SQL versionado, argumentos ou histórico.
O script cria `fitness_owner` NOLOGIN, migrador NOINHERIT e aplicação sem DDL.
Roles/banco existentes devem ser inspecionados; os CREATEs falham se já existem.
Para outro nome de banco, revisar as duas instruções `ALTER ROLE ... IN DATABASE`.

## 3. Release e migration separada

Checkout da branch de Francisco; registrar commit e hash SHA-256 do JAR:

```bash
cd backend
./mvnw -B -ntp clean verify
sha256sum target/fitness-api-1.0.0-SNAPSHOT.jar
```

`verify` exige daemon Docker disponível e executa integrações. Usar artefato
já testado para a VM. Para migrar, carregar credenciais privadas no ambiente
do processo de implantação; senha via entrada oculta/arquivo restrito:

```bash
export DB_URL='jdbc:postgresql://127.0.0.1:5432/imperio_fitness?options=-c%20role%3Dfitness_owner'
export DB_USER=fitness_migrator
read -rs -p 'Senha do migrador: ' DB_PASSWORD
export DB_PASSWORD
./mvnw -B -ntp flyway:migrate flyway:validate
unset DB_PASSWORD
```

Comandos `read -rs -p` acima são para Bash. A opção JDBC faz `SET ROLE`
antes do Flyway. `PGOPTIONS` sozinho não configura o driver JDBC.
Depois, aplicar grants como owner usando psql e `.pgpass` 0600:

```bash
PGHOST=127.0.0.1 PGUSER=fitness_migrator PGDATABASE=imperio_fitness \
PGOPTIONS='-c role=fitness_owner' \
psql -v ON_ERROR_STOP=1 -f ../scripts/deploy/database-grants.sql
```

O ensaio `scripts/smoke-operations.py` executa exatamente a separação
migrator/owner/app e confere ownership. A aplicação inicia com
`FLYWAY_ENABLED=false`; não possui credenciais do migrador.

## 4. Usuário e armazenamento do serviço

```bash
sudo useradd --system --home-dir /var/lib/imperio-fitness --shell /usr/sbin/nologin imperio-fitness
sudo install -d -m 0755 /opt/imperio-fitness/releases
sudo install -d -m 0700 -o imperio-fitness -g imperio-fitness /var/lib/imperio-fitness/uploads
sudo install -d -m 0750 -o imperio-fitness -g imperio-fitness /var/log/imperio-fitness
sudo install -d -m 0750 -o root -g imperio-fitness /etc/imperio-fitness
```

Cada release fica em `/opt/imperio-fitness/releases/COMMIT/fitness-api.jar`.
Proprietário root, leitura para serviço; `current` aponta ao release ativo.
Copiar artefato, conferir hash no destino e trocar symlink durante a janela
de implantação. Nunca colocar uploads dentro do release ou do Git.

Criar `/etc/imperio-fitness/backend.env`, root:imperio-fitness, modo 0640.
Valores mínimos (substituir host/domínio/credencial, sem aspas de shell
desnecessárias em EnvironmentFile):

```dotenv
DB_URL=jdbc:postgresql://127.0.0.1:5432/imperio_fitness
DB_USER=fitness_app
DB_PASSWORD=VALOR_PRIVADO
PUBLIC_ORIGIN=https://DOMINIO_CONFIRMADO
TERMS_VERSION=VERSAO_JURIDICA_CONFIRMADA
REQUIRE_ACTIVATION=true
TRAINING_APPROVAL=true
BUSINESS_ZONE=America/Belem
ROUTINE_DEFAULT_DAYS=3
ABSENCE_ENABLED=false
```

Profile/cookie/port/storage/Flyway/OpenAPI são definidos no unit de exemplo.
SMTP opcional está em `backend/.env.example`: configurar provedor real,
TLS obrigatório, remetente e timeouts. Não desativar verificação TLS.
Sem SMTP, ativação/recuperação registram NAO_CONFIGURADO e não são entregues.

## 5. Primeiro administrador

Criar senha forte em arquivo privado, acessível ao usuário do serviço,
fora do Git, por exemplo `/etc/imperio-fitness/bootstrap.secret`, modo 0600
e proprietário `imperio-fitness`. Acrescentar temporariamente ao env:

```dotenv
APP_BOOTSTRAP_ADMIN=true
BOOTSTRAP_ADMIN_EMAIL=EMAIL_REAL_DO_RESPONSAVEL
BOOTSTRAP_ADMIN_NAME=NOME_REAL_DO_RESPONSAVEL
BOOTSTRAP_ADMIN_PASSWORD_FILE=/etc/imperio-fitness/bootstrap.secret
```

O bootstrap recusa arquivo acessível a grupo/outros, senha fora da política
e execução quando já existe ADMIN. Não cria senha padrão nem permite promoção
pelo cadastro público. Após confirmar admin/auditoria, remover as quatro
variáveis e o arquivo de senha, e reiniciar o serviço. Caso contrário, a
próxima inicialização será recusada por já existir administrador.
Health UP sozinho não prova conclusão do bootstrap; verificar login e auditoria.

## 6. systemd e Nginx

```bash
sudo install -m 0644 scripts/deploy/imperio-fitness.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now imperio-fitness
curl --fail http://127.0.0.1:8080/actuator/health
sudo journalctl -u imperio-fitness -n 100 --no-pager
```

Adaptar `scripts/deploy/nginx.conf.example` com domínio e certificados reais.
O arquivo contém `limit_req_zone` no contexto http; no Debian, pode ficar
em `conf.d`. Validar `sudo nginx -t` antes de `sudo systemctl reload nginx`.
Não há certificado fictício incluído. Obter certificado com domínio/DNS
confirmados e renovação automática; só ativar 443 após existir o certificado.

API usa loopback. Nginx **sobrescreve** X-Forwarded-For com `$remote_addr`
e X-Forwarded-Proto com `$scheme`; nunca confiar em cabeçalho enviado pelo
cliente. Profile prod confia apenas no proxy loopback. Assim rate limit
não agrupa toda a academia sob 127.0.0.1.
Uploads não têm alias Nginx. Health, Swagger e docs internos são bloqueados.

## 7. Homologação na VM

Registrar evidências de DNS/TLS, redirecionamento HTTP, renovação do certificado,
cookies Secure/HttpOnly/SameSite, CSRF de login/mutação, CORS e 403 de aluno
em admin. Usar contas de homologação e dados sintéticos identificados.
Executar cadastro/ativação com SMTP real, decisão de matrícula, recebimento
administrativo idempotente, revisão de treino e publicação de rascunho.
Conferir persistência após restart e conservação de uploads.
Ensaiar restauração isolada antes de aprovar operação.

## 8. Backup e restauração

`scripts/backup-fitness.sh` gera dump custom **do banco inteiro**, uploads
e SHA256SUMS; inclui schemas legados se o banco for compartilhado.
Exige `PGDATABASE`, `PGUSER`, `BACKUP_DIR`, `MEDIA_DIR`, cliente PostgreSQL
da mesma major ou posterior e credencial `.pgpass`/service file.
Criar role de backup com CONNECT, USAGE e SELECT nos schemas necessários,
inclusive sequências; conceder SELECT também às tabelas futuras.
O script não instala role nem agenda backup por conta própria.

```bash
PGHOST=127.0.0.1 PGDATABASE=imperio_fitness PGUSER=fitness_backup \
BACKUP_DIR=/srv/backups/imperio MEDIA_DIR=/var/lib/imperio-fitness/uploads \
./scripts/backup-fitness.sh
```

Dump tem snapshot consistente. Uploads atuais são imutáveis e gravados antes
do commit; não existe rotina de exclusão física. Para cópia coordenada e
restauração determinística, suspender gravações/parar serviço durante o backup.
Manter cópia criptografada fora da VM, com acesso restrito, retenção acordada
e alerta de falha. Proposta a homologar: diário, 7 diários/4 semanais, sem
exclusão automática incluída. Snapshot Proxmox não substitui dump/ensaio.

```bash
RESTORE_DATABASE=fitness_restore_20261117 \
BACKUP_PATH=/srv/backups/imperio/fitness-DATA_UTC \
RESTORE_MEDIA_DIR=/srv/restore-tests/uploads-20261117 \
./scripts/restore-fitness-test.sh
```

O restaurador verifica checksums, exige banco novo com prefixo de teste e
diretório de mídia inexistente. Não usa DROP/--clean. Executa como role com
CREATE DATABASE, separada do usuário da API. Validar contagens, FKs, amostra
de imagens e API em porta isolada; não liberar envios externos no ensaio.
Dump sem owner/ACL precisa de reatribuição/grants antes de promoção real.
Restaurar também `/etc/imperio-fitness` por backup de segredos separado.

## 9. Rollback

Antes do deploy: registrar commit anterior, migrations aplicadas, hash do
artefato e backup restaurável. Em falha só de aplicação e schema compatível,
parar serviço, repontar `current` ao release anterior e reiniciar.
Não desfazer migrations manualmente, não usar `flyway clean`.
Se schema/dados forem incompatíveis, restaurar em **novo banco/diretório**,
validar e trocar configuração na janela de manutenção; preservar a origem
para diagnóstico. Definir RPO/RTO com a equipe; ainda não foram medidos na VM.
