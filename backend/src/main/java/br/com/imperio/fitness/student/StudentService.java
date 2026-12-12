package br.com.imperio.fitness.student;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StudentService {
  private final SqlRepository sql;
  private final AuditService audit;
  private final BusinessClock clock;
  private final br.com.imperio.fitness.routine.RoutineService routines;
  private static final String PROFILE =
      """
      SELECT a.id,a.usuario_id,u.nome,u.email,u.ativo,a.celular,a.data_nascimento,a.objetivo,
      a.meta_mensal,a.status_biometria,a.revisao,a.criado_em,a.id_catraca,
      (SELECT f.modelo_id FROM ficha_treino f WHERE f.aluno_id=a.id AND f.status='APROVADO'
       AND f.origem<>'ALUNO' AND (f.vigencia_fim IS NULL OR f.vigencia_fim>=current_date)
       ORDER BY f.criada_em DESC,f.id LIMIT 1) AS modelo_id,
      (SELECT fo.atualizada_em FROM usuario_foto fo WHERE fo.usuario_id=u.id) AS foto_em
      FROM aluno a JOIN usuario u ON u.id=a.usuario_id
      """;

  public StudentService(
      SqlRepository sql,
      AuditService audit,
      BusinessClock clock,
      br.com.imperio.fitness.routine.RoutineService routines) {
    this.sql = sql;
    this.audit = audit;
    this.clock = clock;
    this.routines = routines;
  }

  public UUID student(Actor actor) {
    return sql.id("SELECT id FROM aluno WHERE usuario_id=?", actor.id());
  }

  public SqlRepository.Page consents(Actor actor, int page, int size) {
    return sql.page(
        "SELECT id,finalidade,versao,aceito,registrado_em FROM consentimento WHERE usuario_id=? ORDER BY registrado_em DESC,id",
        page,
        size,
        actor.id());
  }

  public Map<String, Object> get(UUID id) {
    return sql.one(PROFILE + " WHERE a.id=?", id);
  }

  public SqlRepository.Page list(String search, Boolean active, int page, int size, String sort) {
    ApiException.require(search.length() <= 100, "Pesquisa muito longa.");
    String order =
        switch (sort) {
          case "nome" -> "u.nome,a.id";
          case "recentes" -> "a.criado_em DESC,a.id";
          default -> throw new ApiException(400, "Ordenação inválida.");
        };
    return sql.page(
        PROFILE
            + " WHERE u.excluido_em IS NULL AND (u.nome ILIKE ? OR u.email ILIKE ?) AND (?::boolean IS NULL OR u.ativo=?) ORDER BY "
            + order,
        page,
        size,
        "%" + search + "%",
        "%" + search + "%",
        active,
        active);
  }

  @Transactional
  public Map<String, Object> update(Actor actor, StudentDtos.Profile input) {
    UUID id = student(actor);
    if (input.dataNascimento() != null && input.dataNascimento().getYear() < 1900)
      throw new ApiException(400, "Data de nascimento inválida.");
    int changed =
        sql.update(
            "UPDATE aluno SET celular=?,objetivo=?,meta_mensal=?,data_nascimento=coalesce(?::date,data_nascimento),revisao=revisao+1 WHERE id=? AND revisao=?",
            input.celular(),
            input.objetivo(),
            input.metaMensal(),
            input.dataNascimento(),
            id,
            input.revisao());
    if (changed != 1)
      throw ApiException.conflict("Cadastro atualizado por outra operação. Recarregue.");
    sql.update(
        "UPDATE usuario SET nome=?,atualizado_em=now() WHERE id=?",
        input.nome().trim(),
        actor.id());
    audit.record(
        actor.id(), "aluno", id, "EDITAR_PERFIL", null, Map.of("revisao", input.revisao() + 1));
    return get(id);
  }

  @Transactional
  public Map<String, Object> updateAdmin(Actor actor, UUID id, StudentDtos.AdminProfile input) {
    var before = get(id);
    int changed =
        sql.update(
            "UPDATE aluno SET celular=?,data_nascimento=?,revisao=revisao+1 WHERE id=? AND revisao=?",
            input.celular(),
            input.dataNascimento(),
            id,
            input.revisao());
    if (changed != 1)
      throw ApiException.conflict("Cadastro atualizado por outra operação. Recarregue.");
    // Administrative activation is deliberately not a replacement for the invitation flow.
    ApiException.require(
        !input.ativo() || Boolean.TRUE.equals(before.get("ativo")),
        "Ative contas pelo convite; administrador pode desativar, mas não contornar a verificação.");
    sql.update(
        "UPDATE usuario SET nome=?,ativo=?,auth_version=auth_version+1,atualizado_em=now() WHERE id=?",
        input.nome().trim(),
        input.ativo(),
        before.get("usuarioId"));
    audit.record(
        actor.id(),
        "aluno",
        id,
        "EDITAR_ADMIN",
        Map.of("ativo", before.get("ativo")),
        Map.of("ativo", input.ativo(), "motivo", input.motivo(), "revisao", input.revisao() + 1));
    return get(id);
  }

  @Transactional
  public void consent(Actor actor, StudentDtos.Consent input) {
    sql.update(
        "INSERT INTO consentimento(usuario_id,finalidade,versao,aceito) VALUES(?,?,?,?)",
        actor.id(),
        input.finalidade(),
        input.versao(),
        input.aceito());
  }

  public Map<String, Object> dashboard(UUID id) {
    Map<String, Object> result = new LinkedHashMap<>();
    result.put(
        "contrato",
        sql.optional(
                "SELECT c.*,p.nome AS plano_nome FROM contrato c JOIN plano p ON p.id=c.plano_id WHERE aluno_id=? ORDER BY criado_em DESC LIMIT 1",
                id)
            .orElse(null));
    result.put(
        "proximoVencimento",
        sql.optional(
                "SELECT b.vencimento,b.valor FROM cobranca b JOIN contrato c ON c.id=b.contrato_id WHERE c.aluno_id=? AND b.status='ABERTA' ORDER BY b.vencimento,b.id LIMIT 1",
                id)
            .orElse(null));
    result.put(
        "presencasNoMes",
        sql.count(
            "SELECT count(DISTINCT (ocorrido_em AT TIME ZONE ?)::date) FROM acesso_catraca WHERE aluno_id=? AND resultado='PERMITIDO' AND (ocorrido_em AT TIME ZONE ?)::date>=? AND (ocorrido_em AT TIME ZONE ?)::date<=?",
            clock.zone().getId(),
            id,
            clock.zone().getId(),
            clock.today().withDayOfMonth(1),
            clock.zone().getId(),
            clock.today()));
    // Treinos concluídos no portal neste mês (um por dia), usados no início e na meta do mês.
    result.put(
        "treinosNoMes",
        sql.count(
            "SELECT count(*) FROM treino_realizado WHERE aluno_id=? AND data BETWEEN ? AND ?",
            id,
            clock.today().withDayOfMonth(1),
            clock.today()));
    result.put(
        "quantidadeFichas", sql.count("SELECT count(*) FROM ficha_treino WHERE aluno_id=?", id));
    result.put("metaMensal", get(id).get("metaMensal"));
    result.put("proximoTreino", nextTraining(id));
    result.put(
        "avisos",
        sql.list(
            "SELECT e.id,n.titulo,n.mensagem,n.categoria FROM entrega_notificacao e JOIN notificacao n ON n.id=e.notificacao_id WHERE e.aluno_id=? AND e.canal='PORTAL' AND e.status='ENVIADA' AND e.lida_em IS NULL ORDER BY n.criada_em DESC LIMIT 10",
            id));
    return result;
  }

  private Map<String, Object> nextTraining(UUID id) {
    for (int offset = 0; offset < 14; offset++) {
      var date = clock.today().plusDays(offset);
      Object effective = routines.get(id, date).get("diasEfetivos");
      java.util.stream.Stream<?> days =
          effective instanceof Object[] array
              ? Arrays.stream(array)
              : ((List<?>) effective).stream();
      int weekday = date.getDayOfWeek().getValue() % 7;
      if (days.mapToInt(d -> ((Number) d).intValue()).anyMatch(d -> d == weekday)) {
        return Map.of(
            "dataProgramada",
            date,
            "fichasDisponiveis",
            sql.list(
                "SELECT id,nome FROM ficha_treino WHERE aluno_id=? AND status='APROVADO' AND vigencia_inicio<=? AND (vigencia_fim IS NULL OR vigencia_fim>=?) ORDER BY vigencia_inicio DESC,id LIMIT 10",
                id,
                date,
                date));
      }
    }
    return null;
  }

  public Map<String, Object> adminDashboard() {
    return Map.of(
        "alunos",
        sql.count("SELECT count(*) FROM aluno"),
        "planosAtivos",
        sql.count("SELECT count(*) FROM plano WHERE ativo"),
        "matriculasPendentes",
        sql.count("SELECT count(*) FROM matricula WHERE status='PENDENTE'"),
        "contratosAtivos",
        sql.count("SELECT count(*) FROM contrato WHERE status='ATIVO'"),
        "cobrancasVencidas",
        sql.count(
            "SELECT count(*) FROM cobranca WHERE status='ABERTA' AND vencimento<?", clock.today()));
  }
}
