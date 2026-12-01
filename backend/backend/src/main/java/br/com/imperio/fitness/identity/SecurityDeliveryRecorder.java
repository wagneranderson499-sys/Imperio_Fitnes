package br.com.imperio.fitness.identity;

import br.com.imperio.fitness.shared.SqlRepository;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service
public class SecurityDeliveryRecorder {
  private final SqlRepository sql;

  public SecurityDeliveryRecorder(SqlRepository sql) {
    this.sql = sql;
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(UUID user, String type, String status) {
    sql.update(
        "INSERT INTO envio_seguranca(usuario_id,tipo,status) VALUES(?,?,?)", user, type, status);
  }
}
