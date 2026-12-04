# Usanidi wa mfumo wa kanisa

Mfumo hutumia Cloudflare Pages Functions kwa API na Cloudflare D1 kwa data. Hakuna password, PIN au ufunguo wa kuanzisha akaunti uliowekwa kwenye code.

## 1. Tengeneza database ya D1

1. Fungua Cloudflare Dashboard, nenda **Workers & Pages → D1 SQL Database**, kisha tengeneza database inayoitwa `fpct-church-admin`.
2. Kwenye database hiyo fungua **Console** na utekeleze SQL yote iliyo kwenye `database/schema.sql`.
3. Kwenye Pages project `fpct-kulangwa-website`, fungua **Settings → Functions → D1 database bindings**.
4. Ongeza binding yenye jina kamili `DB` na uchague `fpct-church-admin`. Weka binding kwa mazingira ya Production na Preview unayotumia.

Schema hii ni ya database mpya. Kwa mabadiliko ya baadaye, tengeneza migration tofauti badala ya kufuta database yenye taarifa.

## 2. Weka ufunguo wa kuanzisha mchungaji

Kwenye Pages project nenda **Settings → Variables and Secrets** na uongeze secret `BOOTSTRAP_SECRET` kwa Production. Tumia thamani ndefu, ya nasibu na ya kipekee kutoka password manager. Usiweke secret kwenye Git, HTML, au ujumbe wa kawaida.

Baada ya Functions na D1 binding kusambazwa, fungua `/church-admin.html`. Ikiwa hakuna akaunti ya mchungaji, ukurasa utaonyesha fomu ya kuunda akaunti ya kwanza. Tumia password yenye angalau herufi 12 na PIN ya tarakimu 6. Ukimaliza, ondoa `BOOTSTRAP_SECRET` kwenye Cloudflare.

## 3. Majukumu na data

- Mchungaji ana ruhusa zote: anaona ripoti na utabiri, washirika na taarifa zote za mapato; anaidhinisha au kuondoa mapato kwa sababu iliyohifadhiwa, kusimamia hali za washirika, na kutengeneza/kusimamisha akaunti.
- Katibu anaona orodha ya washirika, ripoti na utabiri wa kanisa lote. Pia anaweza kuwasilisha mapato na kuingiza idadi ya waliohudhuria; hawezi kuidhinisha mapato au kusimamia akaunti.
- Shemasi ana akaunti yake ya kuwasilisha mapato na idadi ya waliohudhuria. Anaweza kuona kiasi na hali ya taarifa zake mwenyewe pamoja na ibada alizowasilisha, lakini haoni orodha ya washirika, taarifa za wengine, ripoti za jumla au utabiri.
- Mapato yote yaliyowasilishwa husubiri idhini ya mchungaji kabla ya kujumlishwa kwenye ripoti. Idadi ya mahudhurio huingizwa kama jumla ya watu waliofika; hakuna mshirika anayejisajili au kujihesabia mahudhurio mwenyewe.
- Ripoti ya mapato inaweza kuchujwa kwa tarehe ya kuanzia na mwisho. Mapato huhifadhiwa kama shilingi kamili za Tanzania (TZS). Mchungaji anaweza kuondoa taarifa isiyo sahihi kwa kuweka sababu; rekodi na historia yake hubaki kwenye audit log.
- Majina ya washirika yanaweza kuongezwa hatua kwa hatua; si lazima yawepo yote ili kurekodi idadi ya ibada. Mshirika mpya huanza na hali ya “hana taarifa” hadi mchungaji aichague. Kwa kuwa mfumo unaweka jumla ya waliohudhuria, hauwezi kubaini mahudhurio ya mtu binafsi; mchungaji ndiye husasisha hali ya kila mshirika kwenye orodha.

## 4. Makadirio

Makadirio ya miezi 3 hutumia mwenendo wa mstari wa miezi 6 iliyokamilika. Yanahitaji angalau miezi 3 yenye data na si ahadi ya mapato au mahudhurio. Makadirio ya mahudhurio hutumia jumla ya idadi zilizoingizwa kwa ibada za kila mwezi; mtu yuleyule anaweza kuhesabiwa tena kwenye ibada nyingine, kwa hiyo si idadi ya watu wa kipekee. Mapendekezo ya washirika hutegemea hali zilizowekwa na mchungaji.

## 5. Ukaguzi wa ndani

Tumia `node --test tests/church-admin.test.mjs` kukagua login, ruhusa, kipimo cha mahudhurio, uidhinishaji na kuondoa mapato kwa sababu iliyohifadhiwa.

## 6. Uthibitishaji

Passwords na PIN huhashishwa kwa PBKDF2 na salt tofauti; sessions ni cookies za `HttpOnly`, `Secure`, `SameSite=Strict`, na kuisha baada ya saa 8. Majaribio 8 yasiyofanikiwa ya kuingia kwa jina la mtumiaji na anwani ya mtandao hufunga jaribio kwa dakika 15. Mchungaji anatakiwa kutoa password na PIN za akaunti mpya kwa njia salama na si kuzituma pamoja kwenye ujumbe usiolindwa.
