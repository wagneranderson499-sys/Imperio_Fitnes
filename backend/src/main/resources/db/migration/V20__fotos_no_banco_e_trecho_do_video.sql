-- Fotos enviadas pelo painel ficam no banco: o disco do Render (plano grátis) é apagado a cada deploy e reinício.
ALTER TABLE arquivo_midia ADD COLUMN conteudo bytea;
-- Segunda foto do exercício (fim do movimento) enviada pelo painel.
ALTER TABLE exercicio ADD COLUMN midia_fim_id uuid REFERENCES arquivo_midia(id);
CREATE INDEX exercicio_midia_fim ON exercicio(midia_fim_id);
-- Trecho do vídeo que mostra só a execução, em segundos. Fim vazio = até o fim do vídeo.
ALTER TABLE exercicio ADD COLUMN video_inicio integer CHECK(video_inicio IS NULL OR video_inicio BETWEEN 0 AND 36000);
ALTER TABLE exercicio ADD COLUMN video_fim integer CHECK(video_fim IS NULL OR video_fim BETWEEN 1 AND 36000);
ALTER TABLE exercicio ADD CONSTRAINT exercicio_trecho_video CHECK(video_fim IS NULL OR video_fim > coalesce(video_inicio,0));
