-- Três vídeos escolhidos na V13 foram removidos do YouTube; troca só se o link ainda for o antigo.
UPDATE exercicio SET video_url='https://www.youtube.com/watch?v=qAKB1H2kz2g'
 WHERE nome='Mergulho no banco' AND video_url='https://www.youtube.com/watch?v=g8gLGOQd0rw';
UPDATE exercicio SET video_url='https://www.youtube.com/watch?v=pJZXbaF-MCM'
 WHERE nome='Cadeira extensora' AND video_url='https://www.youtube.com/watch?v=WKqCZh9hdCc';
UPDATE exercicio SET video_url='https://www.youtube.com/watch?v=50qHGus1TZk'
 WHERE nome='Cadeira abdutora' AND video_url='https://www.youtube.com/watch?v=hC6NpJTyj1U';
