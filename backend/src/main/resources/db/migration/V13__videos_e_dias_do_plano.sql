-- 1) Cada exercício passa a apontar para um vídeo específico do YouTube, em vez de uma busca.
--    Só troca onde ainda está o link de busca, para não apagar um vídeo que o admin já escolheu.
UPDATE exercicio e SET video_url='https://www.youtube.com/watch?v='||v.video
FROM (VALUES
 ('Supino reto com barra','FM4AV2GWogo'),
 ('Supino inclinado com halteres','G-i3jMIbDmo'),
 ('Crucifixo com halteres','hpFhyYgG2_o'),
 ('Crossover na polia','TApdIuf9zMA'),
 ('Flexão de braço','GOj4TMPVuZg'),
 ('Puxada frontal na polia','Xn-fIQw08q4'),
 ('Remada curvada com barra','s4jeKLRghTM'),
 ('Remada baixa na polia','2YebbYuuBJQ'),
 ('Remada unilateral com halter','EUisRaNkCd4'),
 ('Barra fixa','cudjKsC_5XU'),
 ('Desenvolvimento com halteres','0uB7PH3oFVo'),
 ('Elevação lateral','W65Rw98-qLM'),
 ('Elevação frontal','jhxLYSm_P-k'),
 ('Crucifixo invertido','neiVTL2U5Qo'),
 ('Rosca direta com barra','85f7ODu2ztA'),
 ('Rosca alternada com halteres','ZvHOiAVh6Bk'),
 ('Rosca martelo','nGhao7v9EtM'),
 ('Rosca Scott','zaAx8tPX64k'),
 ('Tríceps na polia (pulley)','76cR4XynXKw'),
 ('Tríceps francês com halter','ZFCydwcePfU'),
 ('Tríceps testa com barra','gZ2gzw7lLQk'),
 ('Mergulho no banco','g8gLGOQd0rw'),
 ('Agachamento livre','rM6SDUdl9fs'),
 ('Leg press 45°','EAibOhu4lAI'),
 ('Cadeira extensora','WKqCZh9hdCc'),
 ('Afundo com halteres','6Zz_RG0EHFE'),
 ('Agachamento búlgaro','MzjO0-M-wns'),
 ('Mesa flexora','8Nat6GRiEoc'),
 ('Cadeira flexora','_TDeIBSoKzk'),
 ('Stiff com barra','BHfY5-jGNDA'),
 ('Levantamento terra','6IgdSQzI5_I'),
 ('Elevação pélvica','np35bxrQqRI'),
 ('Cadeira abdutora','hC6NpJTyj1U'),
 ('Glúteo na polia (coice)','RONwI0wM-Mw'),
 ('Panturrilha em pé','4_bpk2pfB8A'),
 ('Panturrilha sentado','Bx6elAOgxMI'),
 ('Abdominal supra','w08qG9nQZ_Q'),
 ('Prancha','Yu0wjtD5FkU'),
 ('Elevação de pernas','lsfYFbfE45o'),
 ('Abdominal bicicleta','ofuUL0cdgVA'),
 ('Esteira','nQdMzvhaSrI'),
 ('Bicicleta ergométrica','CWXe8ZShWIQ'),
 ('Elíptico','Rltlu55sBLE')
) AS v(nome,video)
WHERE e.nome=v.nome AND (e.video_url IS NULL OR e.video_url LIKE 'https://www.youtube.com/results?%');

-- 2) Quantas vezes por semana cada tipo de treino pede. Um plano de 3 dias só vê treinos de até 3x.
ALTER TABLE modelo_treino ADD COLUMN frequencia_semanal smallint CHECK(frequencia_semanal BETWEEN 1 AND 7);
UPDATE modelo_treino SET frequencia_semanal=substring(nome FROM '(\d)x por semana')::smallint
 WHERE nome ~ '\dx por semana';

-- 3) Registro de cada treino concluído (um por dia), usado para liberar o treino conforme o plano.
CREATE TABLE treino_realizado (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 aluno_id uuid NOT NULL REFERENCES aluno(id),
 ficha_id uuid NOT NULL,
 dia_treino varchar(10) NOT NULL,
 data date NOT NULL,
 realizado_em timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(ficha_id,aluno_id) REFERENCES ficha_treino(id,aluno_id),
 UNIQUE(aluno_id,data)
);
CREATE INDEX treino_realizado_ficha ON treino_realizado(ficha_id);
