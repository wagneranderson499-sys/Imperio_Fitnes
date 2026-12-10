-- Foto de perfil do aluno: quadrada, até 512 px, em JPEG. Fica no banco como as fotos de exercício.
-- Aparece no portal e no app; é apagada junto com a conta.
CREATE TABLE usuario_foto (
 usuario_id uuid PRIMARY KEY REFERENCES usuario(id) ON DELETE CASCADE,
 dados bytea NOT NULL,
 atualizada_em timestamptz NOT NULL DEFAULT now()
);
