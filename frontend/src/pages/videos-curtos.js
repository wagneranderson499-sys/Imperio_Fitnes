// Vídeos curtos de execução (até 30 segundos) do canal 4Nutrition Oficial no YouTube.
// Usados na busca do cadastro de exercício: já mostram só o movimento, sem precisar marcar trecho.
// Formato: id do YouTube|título.
const DADOS = `ZicjCLDpZ7Q|Tríceps unilateral supinado na polia
JjuoWqCkEIY|Tríceps unilateral pronado na polia
EardYMUT8cE|Tríceps unilateral na polia
68KIR4_k1TA|Tríceps testa unilateral na polia
o-IfLPAF-sA|Tríceps testa unilateral com halter
DomiE2asOv8|Tríceps testa na polia
7Ubzh8qmYIc|Tríceps testa na polia com corda
Fcsou9KYc3Y|Tríceps testa com trx
XrQhPp12U8o|Tríceps testa com halter
f7IVPwvq5_o|Tríceps testa com barra
hdATCOzDYQ8|Tríceps testa com barra reta
k-hoJyVVUhQ|Tríceps supinado com halter
QOxwM7wE6m8|Tríceps supinado com barra
185ZTYe09_8|Tríceps nas paralelas
uaXw3hFKfuw|Tríceps na polia com corda
6yn3SIVAN8Q|Tríceps na polia com barra
WUPk8Gq20cs|Tríceps na polia barra w
X8rEuPt66gA|Tríceps mergulho no banco
k4p_TTQkqZw|Tríceps invertido na polia com barra
aM9c1OlLYLo|Tríceps francês unilateral sentado com halter
yQSHvwPIbwg|Tríceps francês unilateral na polia
lDiO0NH7SC4|Tríceps francês na polia com corda
xl8e7FtyaKg|Tríceps francês sentado com halter
yobJEOsKJ9E|Tríceps francês sentado com barra
zX5gW5v16gU|Tríceps francês na polia com barra
HgNXJyLgo78|Tríceps coice unilateral com halter
zPL3ThKh8sc|Tríceps coice na polia
FHFJF1DxGUI|Tríceps coice com halter
g9v9ALzUsK0|Tríceps alto na polia
JGaGfHVyFAo|Swing kattlebell
fBKaUrulcUk|Supino máquina sentado
JrgXnkVgG70|Supino inclinado no smith
XOGNcjXmafQ|Supino inclinado com barra
i_n7SLUA05I|Supino horizontal no smith
BN6rfERy7QY|Supino horizontal com halter
MTS2g0Im_Js|Supino horizontal com barra
wAYCZ9cO_Dk|Supino declinado máquina
EDnWolKGimI|Supino com trx
jsZ5TUr4xso|Skipping solo
0HymwlRnptg|Skipping mini jump
-XlBkidCc1U|Skipping com step
mTBykbV9lSA|Salto lateral com step
D0vVhZw9iAo|Rosca unilateral na polia baixa
8_cMKLgDgpo|Rosca unilateral em pé com halter
CF3YPnIWC30|Rosca unilateral com trx
5a6D1p7qhgU|Rosca simultânea na polia baixa
zVnYpemuoNc|Rosca scott unilateral com halter
NO3b6vw4uDQ|Rosca scott máquina
89UmNJlR61I|Rosca scott com halter
iyksRo-5FpU|Rosca scott com barra
VsEDtpYCrBo|Rosca scott barra w
sfPqTZtuP7w|Rosca punho supinada com halter
Hib4_Tignas|Rosca punho pronada com halter
xVRGEOFv0x8|Rosca punho pronada com barra
wgY_YV6fGeU|Rosca na polia baixa com corda
jadLjlrgugY|Rosca martelo em pé com halter
G6oMx7_e4WQ|Rosca martelo alternada em pé com halter
mufBxg7mX2w|Rosca inversa na polia baixa com barra
83EJi5f6m-E|Rosca inversa em pé com halter
SXtGXEp-dVA|Rosca inversa em pé com barra
mlMir1t758o|Rosca direta sentado com halter
I81otxUG8ME|Rosca direta na polia baixa com barra
eD4zGApOcvc|Rosca direta em pé com halter
TtIJUCHLSVM|Rosca direta em pé com barra
Mgby60-Zj2k|Rosca direta em pé barra w
IsAOPVnzAqQ|Rosca direta com trx
s7Hfl7LNtRg|Rosca direta com halter banco 45
n1e6qAngExU|Rosca direta alternada com halter sentado
KIlwB0fJh6k|Rosca direta alternada com halter banco 45
NtyjmzbzPKM|Rosca concentrada
T6eMMhrEwe0|Rosca concentrada sentado com halter
cXsji-GXCw0|Rosca alternada na polia baixa
c4AcACi__i4|Rosca alternada em pé com halter
I4trOTuyRXo|Rosca alternada com isometria em pé com halter
a5XfI2bZxwk|Remada unilateral com halter
vk8mHdU-fBU|Remada sentada pegada supinada hammer
_WXL0MTDilo|Remada sentada pegada pronada hammer
TnQvzGLXXo8|Remada sentada pegada neutra hammer
FZHWhVcKrtc|Remada sentada neutra unilateral hammer
9cn-ylLNLfg|Remada polia baixa triangulo
GM2aDUWCcmA|Remada polia baixa pegada inversa
m1RoKeMcjJk|Remada polia baixa pegada aberta
C4HlZ15qvng|Remada polia baixa com corda
_OBTKDib4tw|Remada na polia baixa com triangulo
PsrFnG9PFZU|Remada na polia baixa unilateral
AsQR9GDyiVw|Remada na polia baixa supinada com barra
dTLxPNBIu6w|Remada na polia baixa com corda
1U-l2iyo_Dk|Remada na polia baixa aberta pronada com barra
-TPJKe117Y0|Remada curvada com halter
gFdXxifdC6I|Remada curvada com barra
1-1ApWRIgfI|Remada com trx
WE0so-WCMrY|Remada cavalo
r3XiZMEycv8|Remada alta na polia baixa com barra
z8_QgTqci8w|Remada alta com halter
bz8XmEkEiXw|Remada alta com barra
SWSo_u5OtIY|Puxaor frente pronado fechado
5uaUBHB9wYs|Puxador unilateral
W5vRC6Su26w|Puxador frente triangulo
mtv-hpnu50Q|Puxador frente supinado fechado
-388cH_KS2E|Puxador frente aberto supinado
AWHqRS757jY|Puxador frente aberto pronado
AzR4frH7to8|Pulldown na polia alta com corda
-74jtRco5kI|Pulldown na polia alta com barra
7NgjsW6kzgs|Pull over
s03_wHlXGd8|Pull over com barra
DjNmGf4kGK0|Pull down máquina pegada supinada
iukKeOvzkwg|Pull down máquina pegada pronada
75MiOI2qjcw|Pular corda
xlIOtzLqkZI|Prancha isometrica
F71DPqSITeQ|Prancha isometrica lateral
F8bR9V2BqXk|Prancha isometrica com trx
J5c8QojxrBU|Prancha abdominal infra com trx
LPwwRDvIPn8|Posterior de ombro na polia
c6zY1kQEKik|Polichinelo
8fmQeZ2Jv7Y|Polichinelo frontal
qa1rqRdUWGA|Peck deck
6mSLo8otF0k|Mini jump
lp3Nkr05TC8|Levantamento terra com barra
A3g6GD7w87w|Flexão de braços
aL5S7EiX3Ao|Flexão de braços com apoio
DA5-YW_UVGI|Escalada
lHLeenDjTr8|Escada agilidade 3
b3WDvY4BmOY|Escada agilidade 2
SD2vPrjPjfE|Escada agilidade 1
yCLdcerEzIQ|Encolhimento de ombros pelas costas no smith
2GDzrUlEonw|Encolhimento de ombros pelas costas com barra
VHIxBk0Xtyk|Encolhimento de ombros no smith
LJ7hV1Sf9N8|Encolhimento de ombros com halter
pdmlV3Heyqo|Encolhimento de ombros com barra
tPx-GIYjofk|Elevação unilateral na polia
mhBOZ8HS1ps|Elevação lateral unilateral em pé com halter
xNM9hqpQl34|Elevação lateral na polia
JsPjTRguHAs|Elevação lateral inclinado com halter
y1how8HHmOQ|Elevação lateral em pé com halter
hrlgpj7V85M|Elevação lateral alternada isometria em pé com halter
gyZVNrBXkVg|Elevação frontal unilateral na polia
np3g3ixeqOw|Elevação frontal neutra em pé com halter
mUYriUnP6Jc|Elevação frontal na polia com corda
e7LFz8QnXU4|Elevação frontal invertida na polia com barra
1Sl6XeO_htc|Elevação frontal inversa em pé com halter
p6igMADVwd4|Elevação frontal inversa com barra
ZbNxceb1VqU|Elevação frontal em pé com halter
uoxivRqpzoA|Elevação frontal com barra
gdLsIcKcNtE|Elevação frontal com anilha
aO11OeeRmnw|Elevação frontal alternada em pé com halter
gZmmCMD8f68|Elevação frontal na polia baixa
Z7-JHQmn714|Desenvolvimento sentado unilateral
Fhrvcqy4hKA|Desenvolvimento sentado com halter
do6asDE9CAI|Desenvolvimento sentado com giro
MZxdbQ4V3mc|Desenvolvimento pelas costas sentado com barra
VMKCDolI1sw|Desenvolvimento no smith
TUgm9SNRjUo|Desenvolvimento máquina
72jyv_DBA5c|Desenvolvimento a frente sentado com barra
gceElKhCZ3A|Crucifixo na polia
_XB8ifX-aDI|Crucifixo na polia alta
eXMTGXqeOmA|Crucifixo invertido banco inclinado
ivtmCIHELfE|Crucifixo inclinado com halter
NI3tAZ9OAag|Crucifixo horizontal com halter
zTxeOsr6Zdo|Crucifixo invertido na polia
KtOwEWkq3LE|Corda naval
QBXtHM-lFqI|Corda naval simultânea
2UwhXXX9uiE|Burpees
N1_wbxR7fVY|Bíceps unilateral na polia alta
lHDt-JfFW24|Barra livre supinada
AprDVVDb_O8|Barra livre neutra
9zZOgt8wpro|Barra livre aberta
ivsttV6JhyM|Agachamento isométrico na parede
Hz_vIAIl1ss|Agachamento com salto
tffsoe4dz8g|Agachamento com desenvolvimento kattlebell
jRuHF2ylJng|Abdominal oblíquo alternado solo
J2FSl4fU2qY|Abdominal supra solo
Ok33tYyui7g|Abdominal supra bola suíça
zl5OnPiqtBw|Abdominal sentado hammer
3dY8te4JAKI|Abdominal oblíquo solo
es-e90U3RX8|Abdominal oblíquo prancha em suspensão
vGquveXZnjw|Abdominal oblíquo canivete
FfKXOJQRvsU|Abdominal oblíquo alternado bola suíça
jpy2EjYm35U|Abdominal militar
6N-Kg2eW9pU|Abdominal infra solo
OJSRfh__Nd0|Abdominal infra bola suíça
RK64x1kS37Q|Abdominal canivete
DMJG-dQ7KaI|Transport
iyaLbUtqsgw|Subida no caixote com halter
ZSMWFaI2ZeQ|Subida no caixote com caneleira
QOaCtOn6noA|Subida no caixote com barra
DZvWvb3106s|Subida caixote no smith
W-XCGJLDE_8|Stiff no smith com step
nOMIby1qAi0|Stiff na polia baixa com step
BnYnwhivV3g|Stiff com halter
lIjVtnVS730|Stiff com barra
Jtb6ZCvyXbc|Stiff com barra pés afastados
flcgl7PkjyM|Salto no caixote
8s_T3yw2eOE|Rosca direta com barra
bkom7IPucGE|Pop squats
Z8sWC7-wgoo|Pop squats com step
sv-eyvgdruo|Panturrilha unilateral no step
RfLeXC_5ito|Panturrilha unilateral no smith
BpGOxmUjngA|Panturrilha unilateral no leg press 45
M7zfgAq_j2g|Panturrilha unilateral no leg horizontal
clCuqpcAH-s|Panturrilha unilateral no hack
FURGALhnSks|Panturrilha no step
IuyHpM4I4eY|Panturrilha no smith
J0_eOTnvZms|Panturrilha no leg press horizontal
mL23-bJ8J4o|Panturrilha no leg press 45
KTT82Vt2TCU|Panturrilha no hack
qL3YKlcdFUw|Leg press horizontal
IWLWcNdtvUc|Leg press horizontal unilateral
JHqLUVUt2ZM|Leg press 90 no smith
NcmQ-wVlQdc|Leg press 45
_F2p6sCKayQ|Leg press 45 unilateral
86RLfixSnQA|Leg press 45 pernas afastadas
jcQCfZ3saUo|Hiperextensão lombar solo
20Vf8zLfab8|Glúteos coice unilateral com caneleira em pé
_Q45mob_G1w|Glúteos coice na polia
wmVKbGCDstc|Glúteos 4 apoios perna flexionada
rANBNpzMfZk|Glúteos 4 apoios perna estendida
7ruqgpNrSKY|Glúteos no smith
qk3CrdtzcXg|Flexora unilateral
JN2JEtMty5E|Flexão de joelhos com caneleira
1I7qbyYHsb4|Esteira
tk7F2zDizx8|Esteira trote
4tmlCK76bP8|Elevação lateral no banco 45
Ac0_zcl2gnw|Elevação de quadril solo unilateral
aFcUCI6hgQQ|Elevação de quadril solo com barra
gg_guiHauIk|Elevação de quadril com barra
K3_nB0ebd1M|Elevação de quadril bola com barra
4yldBfm3U-M|Desenvolvimento com halter
Llsf_CDhNxE|Desenvolvimento com halter sentado
iJ_zZRJdWvo|Desenvolvimento com halter em pé
a9owAUPd304|Desenvolvimento arnold
6yhXceInpNo|Crucifixo invertido com halter
W5T_LubhXHU|Cadeira flexora
hnMFbolM3GY|Cadeira flexora unilateral
67qAWE5P8oE|Cadeira extensora unilateral
Xrg22nsiLEA|Bike vertical
42_maTFHiKM|Bike horizontal
vjxuL0I0UZs|Avanço alternado com halter
b79c_7baRIk|Avanço alternado com barra
WdSiHSdNNOw|Alongamento 9
IH_Av5Qsv0k|Alongamento 8
va8ogQOXlrs|Alongamento 7
Ynu0QMbSm1k|Alongamento 6
HGjc6a1PLeg|Alongamento 5
2wWya9SPewg|Alongamento 4
2yglXole044|Alongamento 3
QQNSrZeLV8Q|Alongamento 2
27xngGBDkhk|Alongamento 1
QN14QkHFHds|Agachamento unilateral
zcWJHiZvZtY|Agachamento unilateral no smith
Pup_DNglwOI|Agachamento unilateral com step
6JeTmEz0QTI|Agachamento sumo com halter
qK20YwHpwyI|Agachamento no smith
A7OelH9OBbk|Agachamento livre com barra
hkL3HYAgjDk|Agachamento lateral alternado
fPhvPL2yKGE|Agachamento hack
rqVoxEiD2kk|Agachamento frontal no smith
sENTOxchGr0|Agachamento frontal com barra
BHa96vbC8L4|Agachamento com salto
z0LJrmH6xlM|Agachamento com halter
X-cv9R25xXc|Agachamento búlgaro
qoB-mdm4hYU|Afundo no smith
ZAktXLvG1z4|Afundo com halter
EALAfKY7h3I|Afundo alternado com salto
BS4jPGOqZ8M|Adução de quadril na polia
RPqRSZ7bvxM|Adução de quadril máquina
znm4_8CIxK4|Adução de quadril com caneleira
sJjF_nwjKqE|Abdução simultânea com caneleira
VZRebY9RT9k|Abdução quadril máquina
hQOfjxHnRvg|Abdução de quadril na polia
9j8He8bY3c4|Abdução de quadril máquina com corpo a frente
fq0sgHIPYKw|Abdução de quadril com caneleira unilateral
4eE2mHdh2wM|Abdominal supra solo
Z0YFKpHtL8o|Abdominal supra na prancha
JNjKjWfVR-s|Abdominal supra com corda na polia
V49IN3jCnd8|Abdominal oblíquo unilateral na polia baixa
9eBBe0Baot0|Abdominal oblíquo unilateral na polia alta
DxB5z878pes|Abdominal oblíquo alternado com pedalada
ku38xEBgt_U|Abdominal infra suspenso pernas flexionadas
DkvnBj2vVuc|Abdominal infra suspenso pernas estendidas
oEl2xN94yLw|Abdominal com corda na polia em pé
QzS3bhuClJg|Abdominal infra no banco declinado com pernas flexionadas
vWmI9qd-OMc|Abdominal infra suspenso perna estendida
SoX3_liHpZE|Abdominal infra no solo com as pernas flexionadas
FjC00A6g7ok|Abdominal infra no solo com pernas estendidas
HUmDtmGbSyE|Abdominal infra no banco declinado com pernas estendidas
_rJI7sJ14d0|Skipping alto
tjj2_-ZnaWI|Swing kettlebell
8hxCVNrEGvA|Mountain climber
ONRh56YMFaY|Skipping alto no jump
V6Q-8bDNNsk|Pular corda
_rSCZKxayLc|Subida no step lateral
wHqbGpIvB3I|Subida no step frontal
4qneeaREB24|Polichinelo invertido
dssLnbwlr_U|Polichinelo
idrdOHGCw-I|Abdominal na bola suiça
H4mqm21lOe0|Abdominal oblíquo canivete
yFKPFCnpFJs|Abdominal canivete
ZG7nY5wMzeo|Abdominal militar
Nh2Xx2XhyYE|Prancha lateral isométrica
bgY0m1KJdE4|Abdominal prancha isométrica
eHK1G6nhWPg|Corda
6rnl9zy6wOg|Corda
EHTL3jgDx1c|Bicicleta Normal
0HPqaEtiSvQ|Bicicleta Horizontal
wG7J7dgZsrk|Bike Spinning
Ef0kifsIQ3E|Transport Intenso 85% bpm
ZFmxo6c49Ng|Transport moderado 65% bpm
roWLtfOD1fY|Esteira HIIT
zIbJFRljcuY|Esteira Sprint
WvCn6CgujRs|Esteira com Inclinação
YXcZh-yrt6U|Esteira Intenso 85% bpm
adslRl6M53E|Esteira caminhada
Bx8JYyZMWrs|Burpee
F6CuNJywUPM|Cadeira extensora unilateral
A1Cah1KDAlo|Cadeira extensora
5OBYdm9t9rc|Jump box
N8MxYx0Vw50|Leg press 90
JxwOJQ9KG8E|Leg press horizontal
pVxzkjC11Js|Leg press 45 unilateral
9H3uQkhP2PE|Leg press 45 pés afastados
yZ57vEWDCuM|Leg press 45 pés proximos
4e2cwo0NZZA|Agachamento unilateral
5Ix3fjf4w9o|Agachamento hack
hXlRNRmuiCs|Agachamento com halteres
1KvpFbM3PA0|Agachamento frontal smith
SNBXNFvOThU|Agachamento smith
ryWFAHfLD7w|Agachamento frontal c/ barra
fYvifUC5Nac|Agachamento livre
UcZ8keJOLTk|Afundo com caneleira
I97R2V1zKUA|Afundo com banco no smith
nnJQ3W08d8Y|Passadas em avanço c/ halteres
An5I5P7xQ9s|Passada unilateral smith
In8oM_i5AhY|Passada unilateral no banco
DZxcfh7kiuA|Troca de passadas
xM506kR6qIc|Passadas em avanço c/ barra
6c1vJv_PYo0|Side squats
oifM5h23nn8|Passadas laterais
2F-bs1aqaSk|Side squats com step
-wcaVyJMu7g|Step ups c/ barra
zJsKjAtFF5Q|Pop squats
mOZfyGI2sTY|Jump squats
SU63qmTW4w4|Pop squats c/ step
TsOD5VFELyY|Step ups c/ halteres
pU-WT4TcRSs|Hiperextensao de lombar solo c/ isometria
ogfsu7V--H0|Hiperextensao de lombar solo
WP612FQNwT4|Flexao unilateral com caneleiras
f9GRZMnDsu0|Flexora unilateral
jQszh3iuu3g|Cadeira flexora unilateral
UlOjxUE8rQ0|Cadeira flexora
Ymb82A_eMO4|Mesa flexora unilateral
KAdhX6otnng|Mesa flexora
mn-HYZS4ywE|Stiff com halteres
5MBULzHe4hI|Bom dia (good morning)
mmW5_F7i9sY|Stiff barra pés afastados
Bgb22cTqz8o|Stiff barra pés proximos
bFmE7Z9mSQs|Stiff no smith
tCmUUwpKrHs|Stiff na polia baixa
SLf_Hp9aWpY|Abdominal obliquo barra
KtN4ra4y2Ik|Abdominal obliquo barra fixa
66S19_kCyhU|Abdominal infra paralelas com penas flexionadas
2U1t-R3QcnY|Abdominal infra paralelas com pernas extendidas
xBUocF1laq4|Abdominal supra na polia alta com corda em pe de costas para polia
peutFFyyoU4|Abdominal obliquo unilateral polia baixa em pe
czfaGYer30o|Abdominal obliquo unilateral na polia alta
yfjppwJ6R_M|Abdominal supra na prancha declinada
C68dbYflq2w|Abdominal supra com corda polia alta
sm12POkTeCQ|Rotação torso maquina
mnj9NLbS1nE|Abdominal obliquo alternado com pedalada de pernas
W6BVMBVJwEc|Abdominal com rodinha solo
_9OCp3tONvM|Abdominal supra solo
V8nX8nsjpws|Triceps banco
KDbl_-rHmbw|Triceps testa c/ halteres
_ZKBsc7uJY0|Triceps pulley inverso pegada supinada
2CON6BzMT84|Triceps coice unilateral na polia baixa
IbDymv4eTFw|Triceps coice unilateral com halter
N01XPgv9JcE|Triceps pulley unilateral polia alta pegada supinada
qrzkrTLQRUE|Triceps pulley unilateral polia alta pegada neutra
U88oGUP-QIw|Triceps pulley na corda polia alta
gHdb4a1lsSA|Triceps pulley polia alta barra v
xkmY5D5orJ8|Triceps pulley polia alta barra curta
XYjcAZFNPnc|Triceps frances na polia baixa
nhoi0a3Ccjk|Triceps frances unilateral c/ halter
qLnV4qPXeSw|Triceps frances c/ halter
-oOtS9jLOqU|Triceps frances com barra
joUk0913Iuo|Triceps skullcrusher
Dey4opMDq8g|Triceps testa c/ barra
VBHDqbdbVS0|Triceps supinado pegada pronada
qyUcWe4Uijc|Triceps paralelas no graviton
2CSkCiB_NHg|Triceps paralela maquina
S2QL00FVBz4|Triceps paralelas
MRe7WSWeaKM|Rosca concentrada curvado
DtwsKDsuRGk|Rosca concentrada sentado
gkbpR6JoXlM|Rosca concentrada na polia baixa
2G7JN6TWOSs|Elevação lateral maquina
jJbKT4KsDN0|Rosca alternada sentado
lu_FJ-LdbaQ|Rosca alternada banco inclinado
nvt1zBIgFaU|Agachamento sumo
ITRfzXEcBz0|Rosca martelo alternada
R0UMrAh6Lkw|Rosca martelo com barra h
yo-2NX6AL2o|Rosca martelo com halter
6ZpRCvOCIZo|Rosca biceps unilateral na polia alta
kPt7cly37og|Rosca biceps simultaneo na polia alta
LIcKp31AvQY|Rosca scott maquina
4hZEYmryVFI|Rosca alternada em pe
vvvL8uyLcrY|Abdominal crunches maquina
XkHuPKcVhBU|Rosca direta com halter
87y6SF8WsGw|Leg press horizontal unilateral
cGkneDTud8A|Rosca inversa com barra
1lR_dT07wBM|Rosca direta na corda
e-wrb3jz_LA|Rosca direta na polia baixa
1N43ZJT7yiM|Rosca direta barra w
cUFNyZxvneI|Rosca direta barra reta
0FPOPvuXDp8|Rosca scott com halteres
iCCotRCoa_s|Rosca scott com barra w
v9AekFhVB4E|Rosca scott com barra reta
haORNZZq0vs|Rosca inversa na polia baixa
JK8ew9tvruA|Abduçao simultanea c/ caneleiras
x4q8CEgNcZY|Rosca de punho com barra sentado supinada
0DC1E7dt6cY|Rosca de punho com barra sentado pronada
XyZ7N3_zsGA|Crucifixo inverso unilateral no cross over
iBNp5-oTRYo|Crucifixo inverso no cross over
GyPzpu3u9eI|Crucifixo inverso maquina
n_pJhEHXaiI|Crucifixo inverso com halter no banco inclinado
5P0DUzvhITA|Crucifixo inverso com halter curvado
rhLAMKCeHrc|Elevação lateral c/ barra
1OjCf6JyGuU|Elevação lateral unilateral na polia baixa
yM0JRDPQxdo|Elevacao lateral unilateral c/ halteres c/ inclinação no banco
bY-NqbnK2gU|Elevacao lateral unilateral c/ halteres c/ inclinação em pé
HAFhXQ-NTvk|Elevacao lateral unilateral c/ halteres
NJbQthqtYjA|Elevacao lateral com halteres
cTb51y6EMJk|Elevação frontal na polia baixa pegada pronada
Y8EgXrLByFA|Elevação frontal alternada
Xkz6LjvBtSI|Elevacao frontal com halter pegada neutra
w2NK3GsfzAc|Elevacao frontal com halter pegada pronada
-4PQ5LosU0g|Elevacao frontal com barra
1OQFuG1ys6o|Desenvolvimento ombros (shoulder press) maquina costas
q8qDFKSQ7xE|Desenvolvimento ombros (shoulder press) maquina frente
166waxYDZhg|Arnold press
E0poyom1sb8|Desenvolvimento ombros (shoulder press) c/ halter sentado
0-UNSkfq-Vw|Desenvolvimento ombros (shoulder press) c/ halter em pe
V16-FNo6nCI|Desenvolvimento ombros (shoulder press) costas
jpQhfOXoqXg|Desenvolvimento ombros (shoulder press) frente
5KdpqOkaHto|Remada alta barra w pegada fechada
yDEmuUfkT1A|Remada alta na polia baixa
WU1DO4iWqJM|Remada alta linha dos ombros c/ barra
KBEpgC0JHgI|Encolhimento de ombros hammer
vAiDKER9I5I|Encolhimento de ombros barra livre
aVjapCzICRI|Encolhimento de ombros c/ halteres
6xrqZk4HX3U|Encolhimento de ombros no smith pelas costas
ga68Df24nOw|Encolhimento de ombros no smith pela frente
kBJaJI7tg1s|Pulldown hammer pegada pronada
9P2Bjg5fq98|Remada unilateral na polia baixa em prancha lateral
dXdQWGYI_Lo|Remada baixa no triangulo
6uSkfRxfrmM|Remada baixa aberta pegada supinada
hYuhnv9B-Gk|Remada baixa aberta pegada pronada
t1Sf8SjN2cQ|Remada em pé no triangulo
n_at3YBkFoI|Remada unilateral na polia baixa
Bb3SMb-ki-4|Remada unilateral c/ halteres
U--UVKfWkwU|Remada c/ halteres pegada pronada
8wmCE8zwHsI|Remada c/ halteres pegada supinada
1C6n9GUD_2c|Remada c/ halteres pegada neutra
TD00shuX6hA|Remada curvada pegada supinada
PoFFS_UMf8c|Remada curvada pegada pronada
WbHTHcfRLeE|Remada maquina pegada supinada
tuFHB3yIwS0|Remada maquina pegada pronada
R1lvbDeZv1E|Remada maquina pegada neutra
NLmKRfZ5JLE|Extensão de lombar
nCgA_yKLjZw|Hiperextensao de lombar
wNi5Ztdnfgw|Levantamento terra sumo
apDhA48NlpY|Levantamento terra classico
SmrBx_wA_40|Pullover no banco com halter
pg-xDHdn_nU|Pullover no banco com barra
PtruvATHY5Q|Pullover com barra curta polia alta
fe8hkrddMtE|Pullover com corda polia alta
4zJ2GFRz_Ig|Puxador frente com triangulo
UDtThMDqshM|Puxador (pulldown) frente barra romana
zxfqoXEoUvc|Puxador (pulldown) costas aberto
bavs4e0Y3Cg|Puxador (pulldown) frente aberto supinado
ocX3Ett6LWg|Puxador (pulldown) frente fechado supinado
T9ElXPVWBME|Puxador (pulldown) frente fechado pronado
kF5HN1aky2E|Puxador (pulldown) frente aberto pronado
OZluAKUqxNI|Barra fixa (pull up) no graviton
pTM3BhpHaL8|Barra fixa (pull up) fechada supinada
30zgaYKWP2s|Barra fixa (pull up) aberta frontal
gRrJV6LO7Dk|Aducao de quadril maquina
Gp_Uf7okNKo|Abducao de quadril maquina com corpo a frente
fWFmbyZUf9Y|Abducao de quadril maquina
zaGi82UOVIc|Abducao de quadril unilateral com caneleira
VGqR1S0nwmU|Abducao de quadril na polia baixa unilateral
LPhvX2T7IF0|Aducao de quadril na polia baixa unilateral
9wRg96gSk3M|Aducao de quadril unilateral com caneleira
-uy1qY_20SA|Extensão de quadril banco
3jdJwJY3FXA|Agachamento sumo execução parcial
X6qHLxDOt7o|Leg 90 execução parcial
phJW24tjOjg|Gluteo 4 apoios c/ caneleira perna estendida
8rqYQCNqb8E|Gluteo 4 apoios com caneleira perna flexionada
I0M2yvMqAqI|Gluteo 4 apoios no smith
chiHVtoWN1Y|Gluteos coice unilateral caneleira em pé
8wN0YCs_rUc|Gluteos coice unilateral polia baixa
lnkGH0wU388|Elevação pélvica unilateral
deK86DRClM4|Elevação pelvica na bola suiça
SY1eYXrCPzg|Elevação pelvica com barra no banco
WjpGEkPC1r4|Elevação pelvica com barra
XAewOU3HNaw|Step ups
CTgac4QY9DQ|Crossover
BsA2ERb35FQ|Panturrilha leg press 45 pés em abdução
xUoJNbNvWPo|Panturrilha unilateral no step
1NBoneuGtQo|Panturrilha sentado machine
QNWzxdQSD8g|Panturrilha livre com halter
HU0LE9dvgPo|Panturrilha no smith com step
rsG4tG-X-w0|Panturrilha leg press 45
N_xx8MeIndo|Crucifixo declinado c/ halteres no banco
5myBHdzU_E0|Crucifixo inclinado c/ halteres no banco
gYh3r3x4tis|Crucifixo reto c/ halteres no banco
3rielzUE0fA|Crucifixo reto com banco cross over
vW2dwK9BOMw|Crucifixo inclinado com banco no cross over
2mKYuMGDUYM|Crucifixo em pé no cross over
rmNKuZ_LlGc|Flexão de braços aberto
lSV3-8mlUnc|Peitoral fly/peck deck
3NUF-Fnbo-o|Supino reto hammer
TRsrOnLu30E|Supino declinado c/ halteres
JOVGGEwfhIk|Supino inclinado com halteres
V74Ls-mDYyE|Supino reto c/ halteres
sL8kVUI5oxU|Supino inclinado smith
FwOpfxDqvqE|Supino reto smith
BEx_YCR1Hhs|Supinado declinado barra
Ot7L32FiCXo|Supino inclinado barra
R3Kqv2s-VXQ|Supino reto barra`;

export const VIDEOS_CURTOS = DADOS.split('\n').map(linha => {
  const i = linha.indexOf('|');
  return {id: linha.slice(0, i), titulo: linha.slice(i + 1)};
});
