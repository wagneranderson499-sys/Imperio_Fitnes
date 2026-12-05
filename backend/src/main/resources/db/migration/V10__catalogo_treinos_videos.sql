-- Vídeo de execução por exercício, catálogo inicial e treino padrão de cada plano.
-- O link de vídeo pode ser trocado depois por um vídeo específico (ex.: gravado pela academia).
ALTER TABLE exercicio ADD COLUMN video_url varchar(500) CHECK(video_url IS NULL OR video_url ~ '^https://');
ALTER TABLE plano ADD COLUMN modelo_padrao_id uuid REFERENCES modelo_treino(id);

INSERT INTO exercicio(nome,grupo_muscular,instrucoes,video_url,ativo)
SELECT v.nome,v.grupo,v.instrucoes,v.video,true FROM (VALUES
 ('Supino reto com barra','Peito','Deitado no banco, pés firmes no chão e escápulas encaixadas. Desça a barra controlando até a linha do peito e empurre de volta sem tirar o quadril do banco.','https://www.youtube.com/results?search_query=como+fazer+Supino+reto+com+barra+execu%C3%A7%C3%A3o+correta'),
 ('Supino inclinado com halteres','Peito','Banco a 30–45°. Desça os halteres ao lado do peito, cotovelos levemente abaixo dos ombros, e suba aproximando os halteres no alto.','https://www.youtube.com/results?search_query=como+fazer+Supino+inclinado+com+halteres+execu%C3%A7%C3%A3o+correta'),
 ('Crucifixo com halteres','Peito','Deitado, braços quase estendidos com leve flexão no cotovelo. Abra os braços em arco até sentir alongar o peito e feche como num abraço.','https://www.youtube.com/results?search_query=como+fazer+Crucifixo+com+halteres+execu%C3%A7%C3%A3o+correta'),
 ('Crossover na polia','Peito','De pé entre as polias, tronco levemente inclinado. Traga as manoplas para frente e para baixo, cruzando as mãos, e volte devagar.','https://www.youtube.com/results?search_query=como+fazer+Crossover+na+polia+execu%C3%A7%C3%A3o+correta'),
 ('Flexão de braço','Peito','Mãos um pouco além da largura dos ombros, corpo reto da cabeça aos pés. Desça até o peito quase tocar o chão e empurre sem deixar o quadril cair.','https://www.youtube.com/results?search_query=como+fazer+Flex%C3%A3o+de+bra%C3%A7o+execu%C3%A7%C3%A3o+correta'),
 ('Puxada frontal na polia','Costas','Sentado, pegada aberta. Puxe a barra até a parte de cima do peito levando os cotovelos para baixo e para trás; suba controlando.','https://www.youtube.com/results?search_query=como+fazer+Puxada+frontal+na+polia+execu%C3%A7%C3%A3o+correta'),
 ('Remada curvada com barra','Costas','Joelhos levemente flexionados, tronco inclinado e coluna neutra. Puxe a barra em direção ao umbigo apertando as escápulas.','https://www.youtube.com/results?search_query=como+fazer+Remada+curvada+com+barra+execu%C3%A7%C3%A3o+correta'),
 ('Remada baixa na polia','Costas','Sentado com o tronco firme, puxe o triângulo até o abdômen levando os cotovelos para trás, sem balançar o corpo.','https://www.youtube.com/results?search_query=como+fazer+Remada+baixa+na+polia+execu%C3%A7%C3%A3o+correta'),
 ('Remada unilateral com halter','Costas','Joelho e mão apoiados no banco. Puxe o halter em direção ao quadril, mantendo o cotovelo junto ao corpo.','https://www.youtube.com/results?search_query=como+fazer+Remada+unilateral+com+halter+execu%C3%A7%C3%A3o+correta'),
 ('Barra fixa','Costas','Pegada pronada um pouco mais aberta que os ombros. Puxe o corpo até o queixo passar a barra e desça até estender os braços.','https://www.youtube.com/results?search_query=como+fazer+Barra+fixa+execu%C3%A7%C3%A3o+correta'),
 ('Desenvolvimento com halteres','Ombros','Sentado com apoio nas costas, halteres na altura das orelhas. Empurre para cima sem travar os cotovelos e desça controlando.','https://www.youtube.com/results?search_query=como+fazer+Desenvolvimento+com+halteres+execu%C3%A7%C3%A3o+correta'),
 ('Elevação lateral','Ombros','De pé, halteres ao lado do corpo. Eleve os braços pelas laterais até a altura dos ombros, cotovelos levemente flexionados.','https://www.youtube.com/results?search_query=como+fazer+Eleva%C3%A7%C3%A3o+lateral+execu%C3%A7%C3%A3o+correta'),
 ('Elevação frontal','Ombros','Eleve o halter ou anilha à frente até a altura dos olhos, sem balançar o tronco, e desça devagar.','https://www.youtube.com/results?search_query=como+fazer+Eleva%C3%A7%C3%A3o+frontal+execu%C3%A7%C3%A3o+correta'),
 ('Crucifixo invertido','Ombros','Tronco inclinado à frente, abra os braços para os lados apertando a parte de trás dos ombros e as escápulas.','https://www.youtube.com/results?search_query=como+fazer+Crucifixo+invertido+execu%C3%A7%C3%A3o+correta'),
 ('Rosca direta com barra','Bíceps','De pé, cotovelos colados ao corpo. Flexione os braços trazendo a barra até os ombros sem jogar o tronco para trás.','https://www.youtube.com/results?search_query=como+fazer+Rosca+direta+com+barra+execu%C3%A7%C3%A3o+correta'),
 ('Rosca alternada com halteres','Bíceps','Suba um halter de cada vez girando o punho para cima durante a subida; cotovelos parados.','https://www.youtube.com/results?search_query=como+fazer+Rosca+alternada+com+halteres+execu%C3%A7%C3%A3o+correta'),
 ('Rosca martelo','Bíceps','Pegada neutra (palmas viradas uma para a outra). Suba os halteres mantendo o punho firme e os cotovelos junto ao corpo.','https://www.youtube.com/results?search_query=como+fazer+Rosca+martelo+execu%C3%A7%C3%A3o+correta'),
 ('Rosca Scott','Bíceps','Braços apoiados no banco Scott. Desça até quase estender os cotovelos e suba contraindo o bíceps.','https://www.youtube.com/results?search_query=como+fazer+Rosca+Scott+execu%C3%A7%C3%A3o+correta'),
 ('Tríceps na polia (pulley)','Tríceps','Cotovelos colados ao corpo. Empurre a barra ou corda para baixo até estender os braços e volte só até 90°.','https://www.youtube.com/results?search_query=como+fazer+Tr%C3%ADceps+na+polia+%28pulley%29+execu%C3%A7%C3%A3o+correta'),
 ('Tríceps francês com halter','Tríceps','Sentado, halter atrás da cabeça com as duas mãos. Estenda os cotovelos apontando para cima, sem abri-los.','https://www.youtube.com/results?search_query=como+fazer+Tr%C3%ADceps+franc%C3%AAs+com+halter+execu%C3%A7%C3%A3o+correta'),
 ('Tríceps testa com barra','Tríceps','Deitado, desça a barra em direção à testa flexionando só os cotovelos e estenda de volta.','https://www.youtube.com/results?search_query=como+fazer+Tr%C3%ADceps+testa+com+barra+execu%C3%A7%C3%A3o+correta'),
 ('Mergulho no banco','Tríceps','Mãos apoiadas no banco atrás do corpo. Desça o quadril flexionando os cotovelos até 90° e empurre para subir.','https://www.youtube.com/results?search_query=como+fazer+Mergulho+no+banco+execu%C3%A7%C3%A3o+correta'),
 ('Agachamento livre','Quadríceps','Barra apoiada no trapézio, pés na largura dos ombros. Desça empurrando o quadril para trás, joelhos na direção dos pés, e suba com o tronco firme.','https://www.youtube.com/results?search_query=como+fazer+Agachamento+livre+execu%C3%A7%C3%A3o+correta'),
 ('Leg press 45°','Quadríceps','Pés na plataforma na largura dos ombros. Desça até os joelhos formarem cerca de 90° e empurre sem travar os joelhos no final.','https://www.youtube.com/results?search_query=como+fazer+Leg+press+45%C2%B0+execu%C3%A7%C3%A3o+correta'),
 ('Cadeira extensora','Quadríceps','Ajuste o encosto para o joelho alinhar com o eixo. Estenda as pernas, segure um segundo no alto e desça controlando.','https://www.youtube.com/results?search_query=como+fazer+Cadeira+extensora+execu%C3%A7%C3%A3o+correta'),
 ('Afundo com halteres','Quadríceps','Dê um passo à frente e desça até os dois joelhos formarem 90°. Empurre com a perna da frente para voltar.','https://www.youtube.com/results?search_query=como+fazer+Afundo+com+halteres+execu%C3%A7%C3%A3o+correta'),
 ('Agachamento búlgaro','Quadríceps','Pé de trás apoiado no banco. Desça na vertical com a perna da frente até a coxa ficar paralela ao chão.','https://www.youtube.com/results?search_query=como+fazer+Agachamento+b%C3%BAlgaro+execu%C3%A7%C3%A3o+correta'),
 ('Mesa flexora','Posterior de coxa','Deitado de bruços, flexione os joelhos trazendo o rolo em direção ao glúteo, sem tirar o quadril do banco.','https://www.youtube.com/results?search_query=como+fazer+Mesa+flexora+execu%C3%A7%C3%A3o+correta'),
 ('Cadeira flexora','Posterior de coxa','Sentado, flexione os joelhos puxando o rolo para baixo e volte devagar até quase estender.','https://www.youtube.com/results?search_query=como+fazer+Cadeira+flexora+execu%C3%A7%C3%A3o+correta'),
 ('Stiff com barra','Posterior de coxa','Joelhos levemente flexionados e coluna neutra. Desça a barra rente às pernas levando o quadril para trás até sentir alongar o posterior.','https://www.youtube.com/results?search_query=como+fazer+Stiff+com+barra+execu%C3%A7%C3%A3o+correta'),
 ('Levantamento terra','Posterior de coxa','Barra rente às canelas, coluna neutra. Suba estendendo quadril e joelhos juntos, com a barra perto do corpo.','https://www.youtube.com/results?search_query=como+fazer+Levantamento+terra+execu%C3%A7%C3%A3o+correta'),
 ('Elevação pélvica','Glúteos','Costas apoiadas no banco, barra sobre o quadril. Eleve o quadril até alinhar com o tronco, apertando os glúteos no alto.','https://www.youtube.com/results?search_query=como+fazer+Eleva%C3%A7%C3%A3o+p%C3%A9lvica+execu%C3%A7%C3%A3o+correta'),
 ('Cadeira abdutora','Glúteos','Sentado, abra as pernas contra a resistência e volte devagar, sem deixar o peso bater.','https://www.youtube.com/results?search_query=como+fazer+Cadeira+abdutora+execu%C3%A7%C3%A3o+correta'),
 ('Glúteo na polia (coice)','Glúteos','Tornozeleira presa à polia baixa. Estenda a perna para trás sem arquear a lombar e volte controlando.','https://www.youtube.com/results?search_query=como+fazer+Gl%C3%BAteo+na+polia+%28coice%29+execu%C3%A7%C3%A3o+correta'),
 ('Panturrilha em pé','Panturrilha','Na ponta dos pés, suba o máximo possível, segure um segundo e desça alongando bem o calcanhar.','https://www.youtube.com/results?search_query=como+fazer+Panturrilha+em+p%C3%A9+execu%C3%A7%C3%A3o+correta'),
 ('Panturrilha sentado','Panturrilha','Joelhos sob o apoio, suba nas pontas dos pés e desça até alongar. Movimento lento e completo.','https://www.youtube.com/results?search_query=como+fazer+Panturrilha+sentado+execu%C3%A7%C3%A3o+correta'),
 ('Abdominal supra','Abdômen','Deitado com joelhos flexionados, eleve o tronco contraindo o abdômen, sem puxar o pescoço com as mãos.','https://www.youtube.com/results?search_query=como+fazer+Abdominal+supra+execu%C3%A7%C3%A3o+correta'),
 ('Prancha','Abdômen','Apoio nos antebraços e pontas dos pés, corpo reto. Contraia abdômen e glúteos e mantenha a posição sem deixar o quadril cair.','https://www.youtube.com/results?search_query=como+fazer+Prancha+execu%C3%A7%C3%A3o+correta'),
 ('Elevação de pernas','Abdômen','Deitado ou pendurado, eleve as pernas estendidas sem tirar a lombar do apoio e desça devagar.','https://www.youtube.com/results?search_query=como+fazer+Eleva%C3%A7%C3%A3o+de+pernas+execu%C3%A7%C3%A3o+correta'),
 ('Abdominal bicicleta','Abdômen','Deitado, leve o cotovelo em direção ao joelho oposto alternando os lados, em ritmo controlado.','https://www.youtube.com/results?search_query=como+fazer+Abdominal+bicicleta+execu%C3%A7%C3%A3o+correta'),
 ('Esteira','Cardio','Caminhada ou corrida em ritmo que permita conversar com esforço. Ótimo para aquecer ou finalizar o treino.','https://www.youtube.com/results?search_query=como+fazer+Esteira+execu%C3%A7%C3%A3o+correta'),
 ('Bicicleta ergométrica','Cardio','Ajuste o banco para o joelho ficar levemente flexionado embaixo. Mantenha cadência constante.','https://www.youtube.com/results?search_query=como+fazer+Bicicleta+ergom%C3%A9trica+execu%C3%A7%C3%A3o+correta'),
 ('Elíptico','Cardio','Movimento contínuo de braços e pernas, tronco ereto. Baixo impacto nas articulações.','https://www.youtube.com/results?search_query=como+fazer+El%C3%ADptico+execu%C3%A7%C3%A3o+correta')
) AS v(nome,grupo,instrucoes,video) WHERE NOT EXISTS (SELECT 1 FROM exercicio e WHERE lower(e.nome)=lower(v.nome));
UPDATE exercicio SET video_url='https://www.youtube.com/results?search_query='||replace(nome,' ','+')||'+execução+correta' WHERE video_url IS NULL;

-- Treino padrão: Treino FULL · ABCDE (5x por semana)
INSERT INTO modelo_treino(nome,divisao,descricao,status,criado_por)
SELECT 'Treino FULL · ABCDE (5x por semana)','ABCDE','Divisão em 5 dias: A peito e tríceps, B costas e bíceps, C quadríceps e panturrilha, D ombros e abdômen, E posterior e glúteos.','APROVADO',(SELECT id FROM usuario WHERE papel='ADMIN' ORDER BY criado_em LIMIT 1)
WHERE EXISTS (SELECT 1 FROM usuario WHERE papel='ADMIN') AND NOT EXISTS (SELECT 1 FROM modelo_treino WHERE nome='Treino FULL · ABCDE (5x por semana)');
INSERT INTO modelo_exercicio(modelo_id,exercicio_id,dia_treino,ordem,series,repeticoes)
SELECT m.id,e.id,v.dia,v.ordem,v.series,v.reps FROM (VALUES
 ('A','Supino reto com barra',0,4,'8-12'),
 ('A','Supino inclinado com halteres',1,3,'10-12'),
 ('A','Crossover na polia',2,3,'12-15'),
 ('A','Tríceps na polia (pulley)',3,3,'10-12'),
 ('A','Tríceps francês com halter',4,3,'10-12'),
 ('B','Puxada frontal na polia',5,4,'8-12'),
 ('B','Remada baixa na polia',6,3,'10-12'),
 ('B','Remada unilateral com halter',7,3,'10-12'),
 ('B','Rosca direta com barra',8,3,'10-12'),
 ('B','Rosca martelo',9,3,'10-12'),
 ('C','Agachamento livre',10,4,'8-10'),
 ('C','Leg press 45°',11,4,'10-12'),
 ('C','Cadeira extensora',12,3,'12-15'),
 ('C','Afundo com halteres',13,3,'10 cada perna'),
 ('C','Panturrilha em pé',14,4,'15-20'),
 ('D','Desenvolvimento com halteres',15,4,'8-12'),
 ('D','Elevação lateral',16,3,'12-15'),
 ('D','Crucifixo invertido',17,3,'12-15'),
 ('D','Abdominal supra',18,3,'15-20'),
 ('D','Prancha',19,3,'30-45 s'),
 ('E','Stiff com barra',20,4,'10-12'),
 ('E','Mesa flexora',21,3,'10-12'),
 ('E','Elevação pélvica',22,4,'10-12'),
 ('E','Cadeira abdutora',23,3,'15-20'),
 ('E','Panturrilha sentado',24,4,'15-20')
) AS v(dia,nome,ordem,series,reps)
JOIN exercicio e ON e.nome=v.nome JOIN modelo_treino m ON m.nome='Treino FULL · ABCDE (5x por semana)'
WHERE NOT EXISTS (SELECT 1 FROM modelo_exercicio x WHERE x.modelo_id=m.id);
UPDATE plano SET modelo_padrao_id=(SELECT id FROM modelo_treino WHERE nome='Treino FULL · ABCDE (5x por semana)') WHERE nome='PLANO MENSAL FULL' AND modelo_padrao_id IS NULL;

-- Treino padrão: Treino FLEX · ABC (3x por semana)
INSERT INTO modelo_treino(nome,divisao,descricao,status,criado_por)
SELECT 'Treino FLEX · ABC (3x por semana)','ABC','Divisão em 3 dias: A empurrar (peito, ombros, tríceps), B puxar (costas, bíceps, core), C pernas.','APROVADO',(SELECT id FROM usuario WHERE papel='ADMIN' ORDER BY criado_em LIMIT 1)
WHERE EXISTS (SELECT 1 FROM usuario WHERE papel='ADMIN') AND NOT EXISTS (SELECT 1 FROM modelo_treino WHERE nome='Treino FLEX · ABC (3x por semana)');
INSERT INTO modelo_exercicio(modelo_id,exercicio_id,dia_treino,ordem,series,repeticoes)
SELECT m.id,e.id,v.dia,v.ordem,v.series,v.reps FROM (VALUES
 ('A','Supino reto com barra',0,3,'10-12'),
 ('A','Desenvolvimento com halteres',1,3,'10-12'),
 ('A','Elevação lateral',2,3,'12-15'),
 ('A','Tríceps na polia (pulley)',3,3,'12-15'),
 ('B','Puxada frontal na polia',4,3,'10-12'),
 ('B','Remada baixa na polia',5,3,'10-12'),
 ('B','Rosca direta com barra',6,3,'12-15'),
 ('B','Prancha',7,3,'30-45 s'),
 ('C','Agachamento livre',8,3,'10-12'),
 ('C','Leg press 45°',9,3,'12-15'),
 ('C','Mesa flexora',10,3,'12-15'),
 ('C','Elevação pélvica',11,3,'12-15'),
 ('C','Panturrilha em pé',12,3,'15-20')
) AS v(dia,nome,ordem,series,reps)
JOIN exercicio e ON e.nome=v.nome JOIN modelo_treino m ON m.nome='Treino FLEX · ABC (3x por semana)'
WHERE NOT EXISTS (SELECT 1 FROM modelo_exercicio x WHERE x.modelo_id=m.id);
UPDATE plano SET modelo_padrao_id=(SELECT id FROM modelo_treino WHERE nome='Treino FLEX · ABC (3x por semana)') WHERE nome='PLANO MENSAL FLEX' AND modelo_padrao_id IS NULL;

