-- Fotos de demonstração (início e fim do movimento), data de criação das fichas e mais tipos de treino.
ALTER TABLE exercicio ADD COLUMN imagem_url varchar(300) CHECK(imagem_url IS NULL OR imagem_url ~ '^(https://|/img/)');
ALTER TABLE exercicio ADD COLUMN imagem_fim_url varchar(300) CHECK(imagem_fim_url IS NULL OR imagem_fim_url ~ '^(https://|/img/)');
-- Fotos: Free Exercise DB (domínio público), servidas pelo próprio site em /img/exercicios.
UPDATE exercicio e SET imagem_url='/img/exercicios/'||v.slug||'-0.jpg', imagem_fim_url='/img/exercicios/'||v.slug||'-1.jpg' FROM (VALUES
 ('Supino reto com barra','barbell-bench-press---medium-grip'),
 ('Supino inclinado com halteres','incline-dumbbell-press'),
 ('Crucifixo com halteres','dumbbell-flyes'),
 ('Crossover na polia','cable-crossover'),
 ('Flexão de braço','pushups'),
 ('Puxada frontal na polia','wide-grip-lat-pulldown'),
 ('Remada curvada com barra','bent-over-barbell-row'),
 ('Remada baixa na polia','seated-cable-rows'),
 ('Remada unilateral com halter','one-arm-dumbbell-row'),
 ('Barra fixa','pullups'),
 ('Desenvolvimento com halteres','dumbbell-shoulder-press'),
 ('Elevação lateral','side-lateral-raise'),
 ('Elevação frontal','front-dumbbell-raise'),
 ('Crucifixo invertido','reverse-flyes'),
 ('Rosca direta com barra','barbell-curl'),
 ('Rosca alternada com halteres','dumbbell-alternate-bicep-curl'),
 ('Rosca martelo','hammer-curls'),
 ('Rosca Scott','preacher-curl'),
 ('Tríceps na polia (pulley)','triceps-pushdown'),
 ('Tríceps francês com halter','seated-triceps-press'),
 ('Tríceps testa com barra','ez-bar-skullcrusher'),
 ('Mergulho no banco','bench-dips'),
 ('Agachamento livre','barbell-squat'),
 ('Leg press 45°','leg-press'),
 ('Cadeira extensora','leg-extensions'),
 ('Afundo com halteres','dumbbell-lunges'),
 ('Agachamento búlgaro','split-squat-with-dumbbells'),
 ('Mesa flexora','lying-leg-curls'),
 ('Cadeira flexora','seated-leg-curl'),
 ('Stiff com barra','stiff-legged-barbell-deadlift'),
 ('Levantamento terra','barbell-deadlift'),
 ('Elevação pélvica','barbell-hip-thrust'),
 ('Cadeira abdutora','thigh-abductor'),
 ('Glúteo na polia (coice)','glute-kickback'),
 ('Panturrilha em pé','standing-calf-raises'),
 ('Panturrilha sentado','seated-calf-raise'),
 ('Abdominal supra','crunches'),
 ('Prancha','plank'),
 ('Elevação de pernas','flat-bench-lying-leg-raise'),
 ('Abdominal bicicleta','air-bike'),
 ('Esteira','jogging-treadmill'),
 ('Bicicleta ergométrica','bicycling-stationary'),
 ('Elíptico','elliptical-trainer')
) AS v(nome,slug) WHERE e.nome=v.nome AND e.imagem_url IS NULL;

-- Ordem das fichas: a mais recente é o treino atual do aluno.
ALTER TABLE ficha_treino ADD COLUMN criada_em timestamptz NOT NULL DEFAULT now();

-- Tipo de treino: Treino Iniciante · AB (3x por semana)
INSERT INTO modelo_treino(nome,divisao,descricao,status,criado_por)
SELECT 'Treino Iniciante · AB (3x por semana)','AB','Para quem está começando: corpo todo, alternando A e B em 3 dias por semana, com cargas leves e foco na técnica.','APROVADO',(SELECT id FROM usuario WHERE papel='ADMIN' ORDER BY criado_em LIMIT 1)
WHERE EXISTS (SELECT 1 FROM usuario WHERE papel='ADMIN') AND NOT EXISTS (SELECT 1 FROM modelo_treino WHERE nome='Treino Iniciante · AB (3x por semana)');
INSERT INTO modelo_exercicio(modelo_id,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg)
SELECT m.id,e.id,v.dia,v.ordem,v.series,v.reps,v.descanso FROM (VALUES
 ('A','Leg press 45°',0,3,'12-15',90),
 ('A','Supino inclinado com halteres',1,3,'12',60),
 ('A','Puxada frontal na polia',2,3,'12',90),
 ('A','Elevação lateral',3,2,'15',60),
 ('A','Prancha',4,3,'20-30 s',45),
 ('B','Cadeira extensora',5,3,'12-15',60),
 ('B','Mesa flexora',6,3,'12-15',60),
 ('B','Remada baixa na polia',7,3,'12',60),
 ('B','Rosca alternada com halteres',8,2,'12',60),
 ('B','Tríceps na polia (pulley)',9,2,'12',60),
 ('B','Abdominal supra',10,3,'15',45)
) AS v(dia,nome,ordem,series,reps,descanso)
JOIN exercicio e ON e.nome=v.nome JOIN modelo_treino m ON m.nome='Treino Iniciante · AB (3x por semana)'
WHERE NOT EXISTS (SELECT 1 FROM modelo_exercicio x WHERE x.modelo_id=m.id);

-- Tipo de treino: Treino AB · Superior e inferior (4x por semana)
INSERT INTO modelo_treino(nome,divisao,descricao,status,criado_por)
SELECT 'Treino AB · Superior e inferior (4x por semana)','AB','Divisão em 2 treinos repetidos 2x por semana: A parte superior (peito, costas, ombros, braços) e B parte inferior (pernas e glúteos).','APROVADO',(SELECT id FROM usuario WHERE papel='ADMIN' ORDER BY criado_em LIMIT 1)
WHERE EXISTS (SELECT 1 FROM usuario WHERE papel='ADMIN') AND NOT EXISTS (SELECT 1 FROM modelo_treino WHERE nome='Treino AB · Superior e inferior (4x por semana)');
INSERT INTO modelo_exercicio(modelo_id,exercicio_id,dia_treino,ordem,series,repeticoes,descanso_seg)
SELECT m.id,e.id,v.dia,v.ordem,v.series,v.reps,v.descanso FROM (VALUES
 ('A','Supino reto com barra',0,4,'8-12',90),
 ('A','Puxada frontal na polia',1,4,'8-12',90),
 ('A','Desenvolvimento com halteres',2,3,'10-12',90),
 ('A','Remada baixa na polia',3,3,'10-12',60),
 ('A','Rosca direta com barra',4,3,'10-12',60),
 ('A','Tríceps na polia (pulley)',5,3,'10-12',60),
 ('B','Agachamento livre',6,4,'8-10',90),
 ('B','Leg press 45°',7,3,'10-12',90),
 ('B','Stiff com barra',8,3,'10-12',90),
 ('B','Cadeira flexora',9,3,'12',60),
 ('B','Elevação pélvica',10,3,'10-12',90),
 ('B','Panturrilha em pé',11,4,'15-20',60)
) AS v(dia,nome,ordem,series,reps,descanso)
JOIN exercicio e ON e.nome=v.nome JOIN modelo_treino m ON m.nome='Treino AB · Superior e inferior (4x por semana)'
WHERE NOT EXISTS (SELECT 1 FROM modelo_exercicio x WHERE x.modelo_id=m.id);

