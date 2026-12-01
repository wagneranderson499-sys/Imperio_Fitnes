-- Preserva catálogos já cadastrados. Valores recuperados da Home original.
INSERT INTO plano (nome, descricao, preco_atual, periodicidade, limite_acessos_semana, beneficios_json, ativo, publico)
SELECT v.nome,v.descricao,v.preco,'MENSAL',v.limite,v.beneficios::jsonb,true,true
FROM (VALUES
 ('PLANO MENSAL FULL','Acesso livre e completo. Sem fidelidade: cancele quando quiser.',99.99,NULL::smallint,'["Acesso ilimitado todos os dias","Horário livre: 6h às 22h","Aulas coletivas inclusas","Suporte da nossa equipe"]'),
 ('PLANO MENSAL FLEX','Flexibilidade para sua semana! Perfeito para começar e não parar mais.',84.99,3::smallint,'["Acesso até 3x por semana","Ideal para quem tem agenda cheia","Treino com foco e qualidade","Mais economia"]')
) AS v(nome,descricao,preco,limite,beneficios)
WHERE NOT EXISTS (SELECT 1 FROM plano);
