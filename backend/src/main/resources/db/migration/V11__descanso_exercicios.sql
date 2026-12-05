-- Tempo de descanso entre séries (em segundos), mostrado ao aluno em "Meus treinos".
ALTER TABLE modelo_exercicio ADD COLUMN descanso_seg smallint NOT NULL DEFAULT 60 CHECK(descanso_seg BETWEEN 0 AND 600);
ALTER TABLE ficha_exercicio ADD COLUMN descanso_seg smallint NOT NULL DEFAULT 60 CHECK(descanso_seg BETWEEN 0 AND 600);

-- Treinos padrão: exercícios compostos/pesados 90 s, abdômen 45 s, demais 60 s.
UPDATE modelo_exercicio me SET descanso_seg = CASE
  WHEN e.grupo_muscular = 'Abdômen' THEN 45
  WHEN e.nome IN ('Supino reto com barra','Agachamento livre','Leg press 45°','Stiff com barra',
                  'Puxada frontal na polia','Desenvolvimento com halteres','Elevação pélvica',
                  'Levantamento terra','Remada curvada com barra') THEN 90
  ELSE 60 END
FROM exercicio e WHERE e.id = me.exercicio_id;

-- Fichas já criadas a partir de um modelo herdam o descanso do modelo.
UPDATE ficha_exercicio fe SET descanso_seg = m.descanso_seg
FROM ficha_treino f JOIN modelo_exercicio m ON m.modelo_id = f.modelo_id
WHERE fe.ficha_id = f.id AND m.dia_treino = fe.dia_treino AND m.ordem = fe.ordem;
