# App Império Fitness (Expo, JavaScript)

App do aluno com tudo o que o portal do site tem: entrar, criar conta, esqueci a senha, início, treinos
(tipos de treino, dias da semana, exercícios com fotos e vídeo), evolução de cargas, plano e mensalidade
(PIX e cartão pelo Mercado Pago, troca e cancelamento), avisos e perfil (dados, senha, avisos, ajuda,
privacidade, sair e excluir conta). Usa o mesmo servidor do site.

O aluno entra uma vez e fica logado. O login guarda um token no cofre do celular (Keychain no iPhone,
Keystore no Android). O token vale 90 dias e renova sozinho a cada uso. Ele para de valer quando o aluno
toca em Sair, troca a senha ou exclui a conta.

## Rodar no celular com o Expo Go

Precisa do Node 22 ou mais novo e do app **Expo Go** no celular, na versão do SDK 58.

```
cd mobile
npm install
npx expo install --fix
npx expo start
```

Leia o QR code com a câmera (iPhone) ou com o Expo Go (Android). O celular e o computador precisam estar
na mesma rede Wi-Fi. Se não estiverem, use `npx expo start --tunnel`.

`npx expo install --fix` acerta as versões dos pacotes para o SDK 58. Se o `npm install` reclamar de alguma
versão, rode `npx expo install --fix` mesmo assim e depois `npm install` de novo.

Testes das regras do app (datas, valores, situação do plano, treino atual): `npm test`.

## Publicar nas lojas (EAS)

```
npm install -g eas-cli
eas login
eas init                                  # cria o projeto na sua conta Expo e grava o projectId no app.json
eas build -p android --profile production # gera o .aab para a Play Store
eas build -p ios --profile production     # gera o build para a App Store (precisa da conta Apple Developer)
eas submit -p android                     # envia para a Play Console
eas submit -p ios                         # envia para o App Store Connect
```

Para testar um APK direto no Android, sem loja: `eas build -p android --profile preview`.

O número da versão sobe sozinho a cada build de produção (`autoIncrement` no `eas.json`). Para lançar uma
versão nova para os alunos, mude `version` no `app.json` (1.0.0 → 1.0.1).

Contas necessárias: Google Play Console (taxa única de US$ 25) e Apple Developer Program (US$ 99 por ano).
O ideal é abrir as duas no nome da academia, porque a loja mostra o nome da conta como desenvolvedor.

## O que já está feito para as regras das lojas

| Regra | Onde está |
|---|---|
| Apple 5.1.1(v) e Google: quem cria conta no app precisa conseguir excluí-la no app | Perfil → Excluir minha conta (confirma com a senha, apaga na hora) |
| Google: link na web para pedir a exclusão sem instalar o app | `https://imperio-fitnes.onrender.com/privacidade.html#excluir-conta` |
| Política de privacidade com link dentro do app e na ficha da loja | Perfil → Política de privacidade, e a página `privacidade.html` do site |
| Apple 3.1.3(e): serviço usado fora do app (a academia) não pode usar compra dentro do app da Apple | O pagamento é pelo Mercado Pago (PIX no app, cartão na página segura do Mercado Pago). Não há compra pela Apple nem pelo Google |
| Apple 4.2: o app não pode ser só um site dentro de uma moldura | Telas nativas em React Native, nada de WebView |
| Google: apps novos precisam mirar o Android 16 (API 36) | `expo-build-properties` com `targetSdkVersion: 36` |
| Permissões só do que usa | Câmera e fotos só na hora de trocar a foto de perfil, com o motivo escrito no pedido; sem microfone, localização nem contatos |
| Criptografia (pergunta de exportação da Apple) | `usesNonExemptEncryption: false`: o app só usa HTTPS |
| Sign in with Apple | Não é exigido, porque o app não oferece login com Google, Facebook nem outra conta de terceiros |

## O que você precisa preencher nas lojas

**Conta para o revisor.** Apple e Google testam o app de verdade. Crie um aluno de teste com plano ativo
e treino escolhido, e coloque o e-mail e a senha dele no campo "Sign-in information" (Apple) e em
"Acesso ao app" (Google). Avise que o revisor pode excluir essa conta: se ele excluir, crie outra antes da
próxima versão.

**Google Play, Segurança dos dados.** O app coleta: nome, e-mail e telefone (Informações pessoais); data de
nascimento (Outras informações); foto de perfil (Fotos e vídeos); compras/histórico de pagamentos (Informações financeiras); "outras ações
no app" (treinos e cargas). Tudo é usado para "Funcionalidade do app" e "Gerenciamento de conta". Nada é
vendido e nada é usado para publicidade. Os dados são criptografados em trânsito. O usuário pode pedir a
exclusão: informe o link da página de privacidade acima. Compartilhamento: só com prestadores de serviço
(Mercado Pago, EmailJS, Render, Neon), o que o Google não conta como "compartilhar".

**Apple, Privacidade do app (rótulo nutricional).** Marque "Dados vinculados a você": Informações de
contato (nome, e-mail, telefone), Compras (histórico), Conteúdo do usuário (foto de perfil, treinos e cargas),
Identificadores (ID do usuário). Finalidade: Funcionalidade do app. Rastreamento: não.

**Classificação etária.** Responda que não há violência, conteúdo sexual, jogos de azar nem conversa entre
usuários. O resultado deve ficar em Livre (Google) e 4+ (Apple).

**Ficha da loja.** Nome: Império Fitness. Categoria: Saúde e fitness. Você vai precisar de capturas de tela
do celular (tire no simulador ou no seu aparelho com o app rodando), do ícone (já em `assets/icon.png`) e,
no Google, de uma imagem de destaque de 1024 × 500.

## Antes de publicar

1. Passe o servidor do Render para o plano Starter. No plano gratuito o servidor dorme, e o revisor da Apple
   pode encontrar o app "carregando" por até 2 minutos e recusar.
2. Troque as credenciais do Mercado Pago para a conta da Luciana, senão os pagamentos caem na conta de teste.
3. Leia a política de privacidade (`src/texts.js` e `frontend/privacidade.html`) com a Luciana. Se mudar uma,
   mude a outra.
