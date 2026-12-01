package br.com.imperio.fitness.shared;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Parameterized projections. SQL identifiers are constants supplied only by application code. */
@Repository
public class SqlRepository {
  private final JdbcTemplate jdbc;
  private final ObjectMapper json;

  public SqlRepository(JdbcTemplate jdbc, ObjectMapper json) {
    this.jdbc = jdbc;
    this.json = json;
  }

  public int update(String query, Object... args) {
    return jdbc.update(query, args);
  }

  public List<Map<String, Object>> list(String query, Object... args) {
    return jdbc.query(query, this::map, args);
  }

  public Optional<Map<String, Object>> optional(String query, Object... args) {
    return list(query, args).stream().findFirst();
  }

  public Map<String, Object> one(String query, Object... args) {
    return optional(query, args)
        .orElseThrow(() -> new ApiException(404, "Recurso não encontrado."));
  }

  public long count(String query, Object... args) {
    return Objects.requireNonNull(jdbc.queryForObject(query, Long.class, args));
  }

  public UUID id(String query, Object... args) {
    return (UUID) one(query, args).get("id");
  }

  public String json(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("JSON serialization failed");
    }
  }

  public Page page(String query, int page, int size, Object... args) {
    ApiException.require(
        page >= 0 && page <= 10000 && size >= 1 && size <= 100, "Paginação inválida.");
    long total = count("SELECT count(*) FROM (" + query + ") total", args);
    List<Object> parameters = new ArrayList<>(Arrays.asList(args));
    parameters.add(size);
    parameters.add(page * size);
    return new Page(list(query + " LIMIT ? OFFSET ?", parameters.toArray()), page, size, total);
  }

  public record Page(List<Map<String, Object>> items, int page, int size, long total) {}

  private Map<String, Object> map(ResultSet rs, int row) throws SQLException {
    Map<String, Object> result = new LinkedHashMap<>();
    for (int i = 1; i <= rs.getMetaData().getColumnCount(); i++) {
      String column = rs.getMetaData().getColumnLabel(i);
      StringBuilder name = new StringBuilder();
      boolean upper = false;
      for (char c : column.toCharArray()) {
        if (c == '_') upper = true;
        else {
          name.append(upper ? Character.toUpperCase(c) : c);
          upper = false;
        }
      }
      Object value = rs.getObject(i);
      if (value instanceof java.sql.Timestamp timestamp) value = timestamp.toInstant();
      else if (value instanceof java.sql.Date date) value = date.toLocalDate();
      else if (value instanceof java.sql.Array array) value = array.getArray();
      else if ("jsonb".equals(rs.getMetaData().getColumnTypeName(i))) {
        try {
          value = value == null ? null : json.readTree(value.toString());
        } catch (JsonProcessingException e) {
          throw new SQLException("Invalid stored JSON");
        }
      }
      result.put(name.toString(), value);
    }
    return result;
  }
}
