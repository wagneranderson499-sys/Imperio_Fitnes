package br.com.imperio.fitness.home;

import static br.com.imperio.fitness.shared.ApiException.require;

import br.com.imperio.fitness.security.Actor;
import br.com.imperio.fitness.shared.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class HomeService {
  private final SqlRepository sql;
  private final AuditService audit;

  public HomeService(SqlRepository sql, AuditService audit) {
    this.sql = sql;
    this.audit = audit;
  }

  public Map<String, Object> published() {
    var state = sql.one("SELECT versao_publicada FROM home_estado WHERE id=1");
    if (state.get("versaoPublicada") == null) return Map.of("publicada", false);
    return view((UUID) state.get("versaoPublicada"));
  }

  public Map<String, Object> draft() {
    return view(sql.id("SELECT id FROM versao_home WHERE status='RASCUNHO'"));
  }

  public Map<String, Object> view(UUID id) {
    var result =
        sql.one(
            "SELECT id,numero_versao,status,revisao,publicada_em FROM versao_home WHERE id=?", id);
    Map<String, Object> content = new LinkedHashMap<>();
    content.put(
        "banner",
        sql.optional(
                "SELECT imagem_id,titulo,descricao,texto_botao,destino_botao,ativo FROM banner_home WHERE versao_id=?",
                id)
            .orElse(null));
    for (var section :
        sql.list("SELECT tipo,conteudo_json FROM secao_home WHERE versao_id=?", id)) {
      String key =
          switch ((String) section.get("tipo")) {
            case "APRESENTACAO" -> "apresentacao";
            case "CONTATO" -> "contato";
            default -> "identidade";
          };
      content.put(key, section.get("conteudoJson"));
    }
    content.put(
        "galeria",
        sql.list(
            "SELECT arquivo_id,legenda,ativo FROM galeria_item WHERE versao_id=? ORDER BY ordem",
            id));
    content.put(
        "planos",
        sql.list(
            "SELECT plano_id,destaque,nome_exibicao,preco_exibicao,descricao,periodicidade,beneficios_json FROM plano_publicado WHERE versao_id=? ORDER BY ordem",
            id));
    result.put("conteudo", content);
    return result;
  }

  @Transactional
  public Map<String, Object> save(Actor actor, HomeDtos.Draft input) {
    validate(input.conteudo());
    sql.one("SELECT id FROM home_estado WHERE id=1 FOR UPDATE");
    var existing = sql.optional("SELECT id,revisao FROM versao_home WHERE status='RASCUNHO'");
    UUID id;
    if (existing.isPresent()) {
      id = (UUID) existing.get().get("id");
      if (((Number) existing.get().get("revisao")).longValue() != input.revisao())
        throw ApiException.conflict("Rascunho alterado. Recarregue.");
      clearDraft(id);
      sql.update("UPDATE versao_home SET revisao=revisao+1 WHERE id=?", id);
    } else {
      if (input.revisao() != 0) throw ApiException.conflict("Nenhum rascunho com esta revisão.");
      id = sql.id("INSERT INTO versao_home(criada_por) VALUES(?) RETURNING id", actor.id());
    }
    writeContent(id, input.conteudo());
    audit.record(
        actor.id(),
        "versao_home",
        id,
        "SALVAR_RASCUNHO",
        null,
        Map.of("revisaoAnterior", input.revisao()));
    return view(id);
  }

  private void clearDraft(UUID id) {
    // Only un-published children are replaceable. Historical versions are immutable.
    sql.update("DELETE FROM banner_home WHERE versao_id=?", id);
    sql.update("DELETE FROM secao_home WHERE versao_id=?", id);
    sql.update("DELETE FROM galeria_item WHERE versao_id=?", id);
    sql.update("DELETE FROM plano_publicado WHERE versao_id=?", id);
  }

  private void validate(HomeDtos.Content c) {
    require(
        c.identidade()
            .keySet()
            .equals(Set.of("bg", "panel", "panel2", "gold", "gold2", "text", "muted", "border")),
        "Identidade deve conter as oito cores previstas.");
    require(
        c.planos().stream().map(HomeDtos.PlanReference::planoId).distinct().count()
            == c.planos().size(),
        "Planos duplicados.");
    require(
        c.galeria().stream().map(HomeDtos.Gallery::arquivoId).distinct().count()
            == c.galeria().size(),
        "Imagens duplicadas.");
    // Plain text only; clients must still use textContent/escaping.
    String content = sql.json(c);
    require(!content.contains("<") && !content.contains(">"), "Conteúdo deve ser texto simples.");
    if (!c.contato().waLink().isEmpty() && !c.contato().whatsapp().isEmpty())
      require(
          c.contato().waLink().endsWith(c.contato().whatsapp().replace("+", "")),
          "WhatsApp e link devem corresponder.");
    media(c.banner().imagemId(), true);
    media(c.apresentacao().imagemId(), false);
    for (var g : c.galeria()) media(g.arquivoId(), false);
    for (var p : c.planos())
      sql.one("SELECT id FROM plano WHERE id=? AND ativo AND publico FOR SHARE", p.planoId());
  }

  private void media(UUID id, boolean banner) {
    if (id == null) return;
    var image = sql.one("SELECT largura,altura FROM arquivo_midia WHERE id=? AND ativo", id);
    double ratio =
        ((Number) image.get("largura")).doubleValue()
            / ((Number) image.get("altura")).doubleValue();
    if (banner) require(ratio >= 0.5 && ratio <= 4, "Banner exige proporção entre 1:2 e 4:1.");
  }

  private void writeContent(UUID id, HomeDtos.Content content) {
    var b = content.banner();
    sql.update(
        "INSERT INTO banner_home(versao_id,imagem_id,titulo,descricao,texto_botao,destino_botao,ativo) VALUES(?,?,?,?,?,?,?)",
        id,
        b.imagemId(),
        b.titulo(),
        b.descricao(),
        b.textoBotao(),
        b.destinoBotao(),
        b.ativo());
    sql.update(
        "INSERT INTO secao_home(versao_id,tipo,titulo,conteudo_json,imagem_id) VALUES(?,'APRESENTACAO',?,?::jsonb,?)",
        id,
        content.apresentacao().titulo(),
        sql.json(content.apresentacao()),
        content.apresentacao().imagemId());
    sql.update(
        "INSERT INTO secao_home(versao_id,tipo,conteudo_json) VALUES(?,'CONTATO',?::jsonb)",
        id,
        sql.json(content.contato()));
    sql.update(
        "INSERT INTO secao_home(versao_id,tipo,conteudo_json) VALUES(?,'IDENTIDADE',?::jsonb)",
        id,
        sql.json(content.identidade()));
    for (int i = 0; i < content.galeria().size(); i++) {
      var g = content.galeria().get(i);
      sql.update(
          "INSERT INTO galeria_item(versao_id,arquivo_id,ordem,ativo,legenda) VALUES(?,?,?,?,?)",
          id,
          g.arquivoId(),
          i,
          g.ativo(),
          g.legenda());
    }
    for (int i = 0; i < content.planos().size(); i++) {
      var p = content.planos().get(i);
      sql.update(
          """
          INSERT INTO plano_publicado(versao_id,plano_id,nome_exibicao,preco_exibicao,beneficios_json,descricao,periodicidade,ordem,destaque)
          SELECT ?,id,nome,preco_atual,beneficios_json,descricao,periodicidade,?,? FROM plano WHERE id=?
          """,
          id,
          i,
          p.destaque(),
          p.planoId());
    }
  }

  @Transactional
  public Map<String, Object> publish(Actor actor, HomeDtos.Publish input) {
    sql.one("SELECT id FROM home_estado WHERE id=1 FOR UPDATE");
    var version =
        sql.one("SELECT status,revisao FROM versao_home WHERE id=? FOR UPDATE", input.id());
    if (!version.get("status").equals("RASCUNHO")
        || ((Number) version.get("revisao")).longValue() != input.revisao())
      throw ApiException.conflict("Versão não é o rascunho esperado.");
    // Publishing an outdated price could mislead enrollment. Force a fresh draft snapshot.
    sql.list(
        "SELECT p.id FROM plano p JOIN plano_publicado s ON s.plano_id=p.id WHERE s.versao_id=? ORDER BY p.id FOR SHARE OF p",
        input.id());
    require(
        sql.count(
                """
        SELECT count(*) FROM plano_publicado s JOIN plano p ON p.id=s.plano_id
        WHERE s.versao_id=? AND (NOT p.ativo OR NOT p.publico OR s.preco_exibicao<>p.preco_atual OR s.periodicidade<>p.periodicidade)
        """,
                input.id())
            == 0,
        "Plano alterado; salve o rascunho novamente antes de publicar.");
    sql.update("UPDATE versao_home SET status='ARQUIVADA' WHERE status='PUBLICADA'");
    sql.update(
        "UPDATE versao_home SET status='PUBLICADA',publicada_por=?,publicada_em=now() WHERE id=?",
        actor.id(),
        input.id());
    sql.update("UPDATE home_estado SET versao_publicada=? WHERE id=1", input.id());
    sql.update(
        "INSERT INTO historico_publicacao(versao_id,usuario_id,acao) VALUES(?,?,'PUBLICAR')",
        input.id(),
        actor.id());
    audit.record(
        actor.id(),
        "versao_home",
        input.id(),
        "PUBLICAR",
        null,
        Map.of("revisao", input.revisao()));
    return view(input.id());
  }

  @Transactional
  public Map<String, Object> restore(Actor actor, UUID historical, long revision) {
    sql.one("SELECT id FROM home_estado WHERE id=1 FOR UPDATE");
    sql.one("SELECT id FROM versao_home WHERE id=? AND publicada_em IS NOT NULL", historical);
    var current = sql.optional("SELECT id,revisao FROM versao_home WHERE status='RASCUNHO'");
    UUID id;
    if (current.isPresent()) {
      if (((Number) current.get().get("revisao")).longValue() != revision)
        throw ApiException.conflict("Rascunho alterado.");
      id = (UUID) current.get().get("id");
      clearDraft(id);
      sql.update("UPDATE versao_home SET revisao=revisao+1 WHERE id=?", id);
    } else {
      require(revision == 0, "Sem rascunho com esta revisão.");
      id = sql.id("INSERT INTO versao_home(criada_por) VALUES(?) RETURNING id", actor.id());
    }
    sql.update(
        "INSERT INTO banner_home(versao_id,imagem_id,titulo,descricao,texto_botao,destino_botao,ativo) SELECT ?,imagem_id,titulo,descricao,texto_botao,destino_botao,ativo FROM banner_home WHERE versao_id=?",
        id,
        historical);
    sql.update(
        "INSERT INTO secao_home(versao_id,tipo,titulo,conteudo_json,imagem_id) SELECT ?,tipo,titulo,conteudo_json,imagem_id FROM secao_home WHERE versao_id=?",
        id,
        historical);
    sql.update(
        "INSERT INTO galeria_item(versao_id,arquivo_id,ordem,ativo,legenda) SELECT ?,arquivo_id,ordem,ativo,legenda FROM galeria_item WHERE versao_id=?",
        id,
        historical);
    sql.update(
        """
        INSERT INTO plano_publicado(versao_id,plano_id,nome_exibicao,preco_exibicao,beneficios_json,descricao,periodicidade,ordem,destaque)
        SELECT ?,plano_id,nome_exibicao,preco_exibicao,beneficios_json,descricao,periodicidade,ordem,destaque FROM plano_publicado WHERE versao_id=?
        """,
        id,
        historical);
    sql.update(
        "INSERT INTO historico_publicacao(versao_id,usuario_id,acao) VALUES(?,?,'RESTAURAR_RASCUNHO')",
        historical,
        actor.id());
    audit.record(actor.id(), "versao_home", id, "RESTAURAR", null, Map.of("origem", historical));
    return view(id);
  }

  public SqlRepository.Page history(int page, int size) {
    return sql.page(
        "SELECT id,numero_versao,status,revisao,criada_em,publicada_em FROM versao_home ORDER BY numero_versao DESC",
        page,
        size);
  }
}
