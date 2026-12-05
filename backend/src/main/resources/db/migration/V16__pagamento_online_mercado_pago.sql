-- Pagamento da mensalidade pelo próprio aluno no Mercado Pago (PIX ou cartão).
-- O pagamento só é registrado depois que o Mercado Pago confirma (status "approved").
ALTER TABLE pagamento DROP CONSTRAINT pagamento_origem_check;
ALTER TABLE pagamento ADD CONSTRAINT pagamento_origem_check
 CHECK(origem IN ('REGISTRO_ADMIN','MERCADO_PAGO'));

-- Cada tentativa de pagamento online: o PIX gerado (com QR code) ou o link do cartão.
CREATE TABLE pagamento_online (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 cobranca_id uuid NOT NULL REFERENCES cobranca(id),
 metodo varchar(10) NOT NULL CHECK(metodo IN ('PIX','CARTAO')),
 externo_id varchar(80) NOT NULL,
 valor numeric(12,2) NOT NULL CHECK(valor>0),
 status varchar(30) NOT NULL DEFAULT 'pending',
 qr_code text,
 qr_code_base64 text,
 link varchar(600),
 expira_em timestamptz,
 criado_em timestamptz NOT NULL DEFAULT now(),
 atualizado_em timestamptz NOT NULL DEFAULT now(),
 UNIQUE(metodo,externo_id)
);
CREATE INDEX pagamento_online_cobranca ON pagamento_online(cobranca_id,criado_em DESC);
