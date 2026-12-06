-- Guarda qual credencial do Mercado Pago gerou cada pagamento online (impressão digital do token,
-- nunca o token). O PIX só é reaproveitado com a mesma credencial: QR de teste ou de outra conta
-- não pode ser pago na conta atual. Linhas antigas ficam sem conta e não são reaproveitadas.
ALTER TABLE pagamento_online ADD COLUMN conta varchar(16);
