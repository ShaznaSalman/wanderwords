/* Wanderwords — course content.
   Every word or phrase is one row: [English, French, Spanish, German, Italian, Japanese, Korean, Arabic].
   Japanese, Korean and Arabic are written "native|romanisation".
   Sentences use "/" between the tiles the learner puts in order. */

const LANGS = [
  { id: 'fr', name: 'French',   native: 'Français', city: 'Paris',  code: 'CDG', flight: 'WW 101', gate: 'A1', tts: 'fr-FR', ink: '#2e5aa8', col: 1 },
  { id: 'es', name: 'Spanish',  native: 'Español',  city: 'Madrid', code: 'MAD', flight: 'WW 214', gate: 'A4', tts: 'es-ES', ink: '#c2413b', col: 2 },
  { id: 'de', name: 'German',   native: 'Deutsch',  city: 'Berlin', code: 'BER', flight: 'WW 330', gate: 'B2', tts: 'de-DE', ink: '#2f7d5b', col: 3 },
  { id: 'it', name: 'Italian',  native: 'Italiano', city: 'Rome',   code: 'FCO', flight: 'WW 452', gate: 'B7', tts: 'it-IT', ink: '#b8651b', col: 4 },
  { id: 'ja', name: 'Japanese', native: '日本語',    city: 'Tokyo',  code: 'HND', flight: 'WW 808', gate: 'C3', tts: 'ja-JP', ink: '#a1306b', col: 5 },
  { id: 'ko', name: 'Korean',   native: '한국어',    city: 'Seoul',  code: 'ICN', flight: 'WW 912', gate: 'C9', tts: 'ko-KR', ink: '#6b4fa0', col: 6 },
  { id: 'ar', name: 'Arabic',   native: 'العربية',  city: 'Cairo',  code: 'CAI', flight: 'WW 616', gate: 'D2', tts: 'ar-SA', ink: '#13807a', col: 7, rtl: true }
];

const UNITS = [
  { id: 1, icon: '👋', title: 'Hello & goodbye', items: [
    ['Hello', 'Bonjour', 'Hola', 'Hallo', 'Ciao', 'こんにちは|konnichiwa', '안녕하세요|annyeonghaseyo', 'مرحبا|marhaban'],
    ['Goodbye', 'Au revoir', 'Adiós', 'Auf Wiedersehen', 'Arrivederci', 'さようなら|sayōnara', '안녕히 가세요|annyeonghi gaseyo', 'مع السلامة|maʿa as-salāma'],
    ['Thank you', 'Merci', 'Gracias', 'Danke', 'Grazie', 'ありがとう|arigatō', '감사합니다|gamsahamnida', 'شكرا|shukran'],
    ['Please', "S'il vous plaît", 'Por favor', 'Bitte', 'Per favore', 'お願いします|onegaishimasu', '부탁합니다|butakhamnida', 'من فضلك|min faḍlik'],
    ['Yes', 'Oui', 'Sí', 'Ja', 'Sì', 'はい|hai', '네|ne', 'نعم|naʿam'],
    ['No', 'Non', 'No', 'Nein', 'No', 'いいえ|iie', '아니요|aniyo', 'لا|lā'],
    ['Excuse me', 'Excusez-moi', 'Perdón', 'Entschuldigung', 'Scusi', 'すみません|sumimasen', '실례합니다|sillyehamnida', 'لو سمحت|law samaḥt'],
    ['Nice to meet you', 'Enchanté', 'Mucho gusto', 'Freut mich', 'Piacere', 'はじめまして|hajimemashite', '만나서 반갑습니다|mannaseo bangapseumnida', 'تشرفنا|tasharrafnā'],
    ['Good night', 'Bonne nuit', 'Buenas noches', 'Gute Nacht', 'Buona notte', 'おやすみなさい|oyasuminasai', '안녕히 주무세요|annyeonghi jumuseyo', 'تصبح على خير|tuṣbiḥ ʿalā khayr']
  ], sents: [
    ['Hello, my name is Sam.', "Bonjour,/je/m'appelle/Sam.", 'Hola,/me/llamo/Sam.', 'Hallo,/ich/heiße/Sam.', 'Ciao,/mi/chiamo/Sam.', 'こんにちは、/私は/サムです。|konnichiwa, watashi wa Samu desu', '안녕하세요,/저는/샘입니다.|annyeonghaseyo, jeoneun Saemimnida', 'مرحبا،/اسمي/سام.|marhaban, ismī Sām'],
    ['Thank you, goodbye!', 'Merci,/au/revoir !', 'Gracias,/adiós.', 'Danke,/auf/Wiedersehen!', 'Grazie,/arrivederci!', 'ありがとう、/さようなら。|arigatō, sayōnara', '감사합니다,/안녕히/가세요.|gamsahamnida, annyeonghi gaseyo', 'شكرا،/مع/السلامة!|shukran, maʿa as-salāma']
  ]},
  { id: 2, icon: '🔢', title: 'Numbers 1 to 10', items: [
    ['one', 'un', 'uno', 'eins', 'uno', 'いち|ichi', '하나|hana', 'واحد|wāḥid'],
    ['two', 'deux', 'dos', 'zwei', 'due', 'に|ni', '둘|dul', 'اثنان|ithnān'],
    ['three', 'trois', 'tres', 'drei', 'tre', 'さん|san', '셋|set', 'ثلاثة|thalātha'],
    ['four', 'quatre', 'cuatro', 'vier', 'quattro', 'よん|yon', '넷|net', 'أربعة|arbaʿa'],
    ['five', 'cinq', 'cinco', 'fünf', 'cinque', 'ご|go', '다섯|daseot', 'خمسة|khamsa'],
    ['six', 'six', 'seis', 'sechs', 'sei', 'ろく|roku', '여섯|yeoseot', 'ستة|sitta'],
    ['seven', 'sept', 'siete', 'sieben', 'sette', 'なな|nana', '일곱|ilgop', 'سبعة|sabʿa'],
    ['eight', 'huit', 'ocho', 'acht', 'otto', 'はち|hachi', '여덟|yeodeol', 'ثمانية|thamāniya'],
    ['nine', 'neuf', 'nueve', 'neun', 'nove', 'きゅう|kyū', '아홉|ahop', 'تسعة|tisʿa'],
    ['ten', 'dix', 'diez', 'zehn', 'dieci', 'じゅう|jū', '열|yeol', 'عشرة|ʿashara']
  ], sents: [
    ['Two coffees, please.', "Deux/cafés,/s'il/vous/plaît.", 'Dos/cafés,/por/favor.', 'Zwei/Kaffee,/bitte.', 'Due/caffè,/per/favore.', 'コーヒーを/二つ/ください。|kōhī o futatsu kudasai', '커피/두/잔/주세요.|keopi du jan juseyo', 'قهوتان/من/فضلك.|qahwatān min faḍlik']
  ]},
  { id: 3, icon: '☕', title: 'At the café', items: [
    ['water', "l'eau", 'el agua', 'das Wasser', "l'acqua", '水|mizu', '물|mul', 'ماء|māʾ'],
    ['coffee', 'le café', 'el café', 'der Kaffee', 'il caffè', 'コーヒー|kōhī', '커피|keopi', 'قهوة|qahwa'],
    ['tea', 'le thé', 'el té', 'der Tee', 'il tè', 'お茶|ocha', '차|cha', 'شاي|shāy'],
    ['bread', 'le pain', 'el pan', 'das Brot', 'il pane', 'パン|pan', '빵|ppang', 'خبز|khubz'],
    ['rice', 'le riz', 'el arroz', 'der Reis', 'il riso', 'ご飯|gohan', '밥|bap', 'أرز|aruzz'],
    ['apple', 'la pomme', 'la manzana', 'der Apfel', 'la mela', 'りんご|ringo', '사과|sagwa', 'تفاحة|tuffāḥa'],
    ['delicious', 'délicieux', 'delicioso', 'lecker', 'delizioso', 'おいしい|oishii', '맛있어요|masisseoyo', 'لذيذ|ladhīdh'],
    ['The bill, please', "L'addition, s'il vous plaît", 'La cuenta, por favor', 'Die Rechnung, bitte', 'Il conto, per favore', 'お会計お願いします|okaikei onegaishimasu', '계산서 주세요|gyesanseo juseyo', 'الحساب من فضلك|al-ḥisāb min faḍlik']
  ], sents: [
    ['I would like a coffee, please.', "Je/voudrais/un/café,/s'il/vous/plaît.", 'Quisiera/un/café,/por/favor.', 'Ich/möchte/einen/Kaffee,/bitte.', 'Vorrei/un/caffè,/per/favore.', 'コーヒーを/ください。|kōhī o kudasai', '커피/주세요.|keopi juseyo', 'أريد/قهوة/من/فضلك.|urīd qahwa min faḍlik'],
    ['The bread is delicious.', 'Le/pain/est/délicieux.', 'El/pan/está/delicioso.', 'Das/Brot/ist/lecker.', 'Il/pane/è/delizioso.', 'パンは/おいしいです。|pan wa oishii desu', '빵이/맛있어요.|ppang-i masisseoyo', 'الخبز/لذيذ.|al-khubz ladhīdh']
  ]},
  { id: 4, icon: '🚆', title: 'Getting around', items: [
    ['station', 'la gare', 'la estación', 'der Bahnhof', 'la stazione', '駅|eki', '역|yeok', 'المحطة|al-maḥaṭṭa'],
    ['train', 'le train', 'el tren', 'der Zug', 'il treno', '電車|densha', '기차|gicha', 'القطار|al-qiṭār'],
    ['airport', "l'aéroport", 'el aeropuerto', 'der Flughafen', "l'aeroporto", '空港|kūkō', '공항|gonghang', 'المطار|al-maṭār'],
    ['hotel', "l'hôtel", 'el hotel', 'das Hotel', "l'albergo", 'ホテル|hoteru', '호텔|hotel', 'الفندق|al-funduq'],
    ['ticket', 'le billet', 'el billete', 'die Fahrkarte', 'il biglietto', '切符|kippu', '표|pyo', 'تذكرة|tadhkara'],
    ['left', 'à gauche', 'a la izquierda', 'links', 'a sinistra', '左|hidari', '왼쪽|oenjjok', 'على اليسار|ʿalā al-yasār'],
    ['right', 'à droite', 'a la derecha', 'rechts', 'a destra', '右|migi', '오른쪽|oreunjjok', 'على اليمين|ʿalā al-yamīn'],
    ['straight ahead', 'tout droit', 'todo recto', 'geradeaus', 'sempre dritto', 'まっすぐ|massugu', '똑바로|ttokbaro', 'إلى الأمام|ilā al-amām'],
    ['A ticket, please', "Un billet, s'il vous plaît", 'Un billete, por favor', 'Eine Fahrkarte, bitte', 'Un biglietto, per favore', '切符をください|kippu o kudasai', '표 주세요|pyo juseyo', 'تذكرة من فضلك|tadhkara min faḍlik']
  ], sents: [
    ['Where is the station?', 'Où/est/la/gare ?', '¿Dónde/está/la/estación?', 'Wo/ist/der/Bahnhof?', "Dov'è/la/stazione?", '駅は/どこ/ですか。|eki wa doko desu ka', '역이/어디예요?|yeogi eodiyeyo', 'أين/المحطة؟|ayna al-maḥaṭṭa'],
    ['The hotel is on the left.', "L'hôtel/est/à/gauche.", 'El/hotel/está/a/la/izquierda.', 'Das/Hotel/ist/links.', "L'albergo/è/a/sinistra.", 'ホテルは/左/です。|hoteru wa hidari desu', '호텔은/왼쪽에/있어요.|hotereun oenjjoge isseoyo', 'الفندق/على/اليسار.|al-funduq ʿalā al-yasār']
  ]},
  { id: 5, icon: '👪', title: 'Family & people', items: [
    ['mother', 'la mère', 'la madre', 'die Mutter', 'la madre', 'お母さん|okāsan', '어머니|eomeoni', 'أم|umm'],
    ['father', 'le père', 'el padre', 'der Vater', 'il padre', 'お父さん|otōsan', '아버지|abeoji', 'أب|ab'],
    ['friend', "l'ami", 'el amigo', 'der Freund', "l'amico", '友達|tomodachi', '친구|chingu', 'صديق|ṣadīq'],
    ['family', 'la famille', 'la familia', 'die Familie', 'la famiglia', '家族|kazoku', '가족|gajok', 'عائلة|ʿāʾila'],
    ['child', "l'enfant", 'el niño', 'das Kind', 'il bambino', '子供|kodomo', '아이|ai', 'طفل|ṭifl'],
    ['man', "l'homme", 'el hombre', 'der Mann', "l'uomo", '男の人|otoko no hito', '남자|namja', 'رجل|rajul'],
    ['woman', 'la femme', 'la mujer', 'die Frau', 'la donna', '女の人|onna no hito', '여자|yeoja', 'امرأة|imraʾa']
  ], sents: [
    ['This is my friend.', "C'est/mon/ami.", 'Este/es/mi/amigo.', 'Das/ist/mein/Freund.', 'Questo/è/il/mio/amico.', 'こちらは/友達/です。|kochira wa tomodachi desu', '이/사람은/제/친구예요.|i sarameun je chinguyeyo', 'هذا/صديقي.|hādhā ṣadīqī'],
    ['I love my family.', "J'aime/ma/famille.", 'Amo/a/mi/familia.', 'Ich/liebe/meine/Familie.', 'Amo/la/mia/famiglia.', '家族が/大好きです。|kazoku ga daisuki desu', '저는/가족을/사랑해요.|jeoneun gajogeul saranghaeyo', 'أحب/عائلتي.|uḥibbu ʿāʾilatī']
  ]},
  { id: 6, icon: '🎨', title: 'Colours & sizes', items: [
    ['red', 'rouge', 'rojo', 'rot', 'rosso', '赤|aka', '빨간색|ppalgansaek', 'أحمر|aḥmar'],
    ['blue', 'bleu', 'azul', 'blau', 'blu', '青|ao', '파란색|paransaek', 'أزرق|azraq'],
    ['green', 'vert', 'verde', 'grün', 'verde', '緑|midori', '초록색|choroksaek', 'أخضر|akhḍar'],
    ['yellow', 'jaune', 'amarillo', 'gelb', 'giallo', '黄色|kiiro', '노란색|noransaek', 'أصفر|aṣfar'],
    ['black', 'noir', 'negro', 'schwarz', 'nero', '黒|kuro', '검은색|geomeunsaek', 'أسود|aswad'],
    ['white', 'blanc', 'blanco', 'weiß', 'bianco', '白|shiro', '흰색|huinsaek', 'أبيض|abyaḍ'],
    ['big', 'grand', 'grande', 'groß', 'grande', '大きい|ōkii', '커요|keoyo', 'كبير|kabīr'],
    ['small', 'petit', 'pequeño', 'klein', 'piccolo', '小さい|chiisai', '작아요|jagayo', 'صغير|ṣaghīr']
  ], sents: [
    ['The apple is red.', 'La/pomme/est/rouge.', 'La/manzana/es/roja.', 'Der/Apfel/ist/rot.', 'La/mela/è/rossa.', 'りんごは/赤いです。|ringo wa akai desu', '사과는/빨개요.|sagwaneun ppalgaeyo', 'التفاحة/حمراء.|at-tuffāḥa ḥamrāʾ'],
    ['The hotel is big.', "L'hôtel/est/grand.", 'El/hotel/es/grande.', 'Das/Hotel/ist/groß.', "L'albergo/è/grande.", 'ホテルは/大きいです。|hoteru wa ōkii desu', '호텔이/커요.|hoteri keoyo', 'الفندق/كبير.|al-funduq kabīr']
  ]},
  { id: 7, icon: '📅', title: 'Days & time', items: [
    ['today', "aujourd'hui", 'hoy', 'heute', 'oggi', '今日|kyō', '오늘|oneul', 'اليوم|al-yawm'],
    ['tomorrow', 'demain', 'mañana', 'morgen', 'domani', '明日|ashita', '내일|naeil', 'غدا|ghadan'],
    ['yesterday', 'hier', 'ayer', 'gestern', 'ieri', '昨日|kinō', '어제|eoje', 'أمس|ams'],
    ['now', 'maintenant', 'ahora', 'jetzt', 'adesso', '今|ima', '지금|jigeum', 'الآن|al-ān'],
    ['Monday', 'lundi', 'lunes', 'Montag', 'lunedì', '月曜日|getsuyōbi', '월요일|woryoil', 'الاثنين|al-ithnayn'],
    ['Friday', 'vendredi', 'viernes', 'Freitag', 'venerdì', '金曜日|kin\'yōbi', '금요일|geumyoil', 'الجمعة|al-jumuʿa'],
    ['Sunday', 'dimanche', 'domingo', 'Sonntag', 'domenica', '日曜日|nichiyōbi', '일요일|iryoil', 'الأحد|al-aḥad'],
    ['See you tomorrow', 'À demain', 'Hasta mañana', 'Bis morgen', 'A domani', 'また明日|mata ashita', '내일 봐요|naeil bwayo', 'أراك غدا|arāka ghadan']
  ], sents: [
    ['Today is Monday.', "Aujourd'hui,/c'est/lundi.", 'Hoy/es/lunes.', 'Heute/ist/Montag.', 'Oggi/è/lunedì.', '今日は/月曜日/です。|kyō wa getsuyōbi desu', '오늘은/월요일이에요.|oneureun woryoirieyo', 'اليوم/الاثنين.|al-yawm al-ithnayn'],
    ['What time is it now?', 'Quelle/heure/est-il/maintenant ?', '¿Qué/hora/es/ahora?', 'Wie/spät/ist/es/jetzt?', 'Che/ore/sono/adesso?', '今/何時/ですか。|ima nanji desu ka', '지금/몇/시예요?|jigeum myeot siyeyo', 'كم/الساعة/الآن؟|kam as-sāʿa al-ān']
  ]},
  { id: 8, icon: '💬', title: 'Small talk', items: [
    ['How are you?', 'Comment ça va ?', '¿Cómo estás?', "Wie geht's?", 'Come stai?', 'お元気ですか|ogenki desu ka', '잘 지내요?|jal jinaeyo', 'كيف حالك؟|kayfa ḥāluk'],
    ["I'm fine", 'Ça va bien', 'Estoy bien', "Mir geht's gut", 'Sto bene', '元気です|genki desu', '잘 지내요|jal jinaeyo', 'أنا بخير|anā bikhayr'],
    ['happy', 'heureux', 'feliz', 'glücklich', 'felice', '嬉しい|ureshii', '행복해요|haengbokhaeyo', 'سعيد|saʿīd'],
    ['tired', 'fatigué', 'cansado', 'müde', 'stanco', '疲れた|tsukareta', '피곤해요|pigonhaeyo', 'متعب|mutʿab'],
    ["I'm hungry", "J'ai faim", 'Tengo hambre', 'Ich habe Hunger', 'Ho fame', 'お腹がすいた|onaka ga suita', '배고파요|baegopayo', 'أنا جائع|anā jāʾiʿ'],
    ["I don't understand", 'Je ne comprends pas', 'No entiendo', 'Ich verstehe nicht', 'Non capisco', 'わかりません|wakarimasen', '이해가 안 돼요|ihaega an dwaeyo', 'لا أفهم|lā afham'],
    ['Do you speak English?', 'Parlez-vous anglais ?', '¿Habla inglés?', 'Sprechen Sie Englisch?', 'Parla inglese?', '英語を話せますか|eigo o hanasemasu ka', '영어 할 줄 아세요?|yeongeo hal jul aseyo', 'هل تتكلم الإنجليزية؟|hal tatakallam al-injlīziyya'],
    ['Cheers!', 'Santé !', '¡Salud!', 'Prost!', 'Salute!', '乾杯|kanpai', '건배|geonbae', 'في صحتك|fī ṣiḥḥatik']
  ], sents: [
    ["I'm fine, thank you.", 'Ça/va/bien,/merci.', 'Estoy/bien,/gracias.', "Mir/geht's/gut,/danke.", 'Sto/bene,/grazie.', '元気です、/ありがとう。|genki desu, arigatō', '잘/지내요,/감사합니다.|jal jinaeyo, gamsahamnida', 'أنا/بخير،/شكرا.|anā bikhayr, shukran'],
    ["Sorry, I don't understand.", 'Désolé,/je/ne/comprends/pas.', 'Lo/siento,/no/entiendo.', 'Entschuldigung,/ich/verstehe/nicht.', 'Scusi,/non/capisco.', 'すみません、/わかりません。|sumimasen, wakarimasen', '죄송해요,/이해가/안/돼요.|joesonghaeyo, ihaega an dwaeyo', 'آسف،/لا/أفهم.|āsif, lā afham']
  ]}
];

/* little tips that show on a word's card */
const NOTES = {
  'ko:one': 'Korean has two sets of numbers. These native ones (하나, 둘, 셋…) are for counting things and age.',
  'ja:one': 'Japanese numbers are usually written 一 二 三… in kanji. You will meet the kana first.',
  'ja:four': 'Four can also be "shi", but "yon" is safer: "shi" sounds like the word for death.',
  'ja:seven': 'Seven is also "shichi". "Nana" is the one you will hear most.',
  'fr:water': "Before a vowel, le/la becomes l'. Water is a feminine word: l'eau.",
  'de:coffee': 'Every German noun starts with a capital letter, and has der, die or das.',
  'es:water': 'Agua is feminine, but uses "el" because it starts with a stressed "a".',
  'it:coffee': 'In Italy "un caffè" means an espresso.',
  'ko:big': 'Korean adjectives work like verbs: 커요 means "(it) is big".',
  'ja:Thank you': 'Add ございます (gozaimasu) to be extra polite: ありがとうございます.',
  'ko:Hello': 'This is the polite everyday hello. Friends just say 안녕 (annyeong).',
  'fr:Hello': 'Use Bonjour all day, and Bonsoir in the evening.',
  'de:Hello': '"Guten Tag" is a more formal hello.',
  'es:Good night': 'Buenas noches is also used for "good evening".',
  'ar:Hello': 'You will also hear السلام عليكم (as-salāmu ʿalaykum), "peace be upon you". The reply is وعليكم السلام (wa-ʿalaykum as-salām).',
  'ar:one': 'Many Arab countries write the digits as ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ١٠.',
  'ar:Thank you': 'The polite reply is عفوا (ʿafwan), "you are welcome".',
  'ar:water': 'Arabic is written right to left, and most letters join to the next one.',
  'ar:How are you?': 'This is the form for a man. To a woman, say كيف حالكِ (kayfa ḥāluki).'
};

/* writing systems and sounds, for the Sounds page */
const SCRIPTS = {
  ja: [
    { title: 'Hiragana', rows: [
      'あ a,い i,う u,え e,お o', 'か ka,き ki,く ku,け ke,こ ko', 'さ sa,し shi,す su,せ se,そ so', 'た ta,ち chi,つ tsu,て te,と to',
      'な na,に ni,ぬ nu,ね ne,の no', 'は ha,ひ hi,ふ fu,へ he,ほ ho', 'ま ma,み mi,む mu,め me,も mo', 'や ya,ゆ yu,よ yo',
      'ら ra,り ri,る ru,れ re,ろ ro', 'わ wa,を wo,ん n'] },
    { title: 'Katakana', rows: [
      'ア a,イ i,ウ u,エ e,オ o', 'カ ka,キ ki,ク ku,ケ ke,コ ko', 'サ sa,シ shi,ス su,セ se,ソ so', 'タ ta,チ chi,ツ tsu,テ te,ト to',
      'ナ na,ニ ni,ヌ nu,ネ ne,ノ no', 'ハ ha,ヒ hi,フ fu,ヘ he,ホ ho', 'マ ma,ミ mi,ム mu,メ me,モ mo', 'ヤ ya,ユ yu,ヨ yo',
      'ラ ra,リ ri,ル ru,レ re,ロ ro', 'ワ wa,ヲ wo,ン n'] }
  ],
  ko: [
    { title: 'Consonants', rows: ['ㄱ g/k,ㄴ n,ㄷ d/t,ㄹ r/l,ㅁ m', 'ㅂ b/p,ㅅ s,ㅇ ng/silent,ㅈ j,ㅊ ch', 'ㅋ k,ㅌ t,ㅍ p,ㅎ h'] },
    { title: 'Vowels', rows: ['ㅏ a,ㅑ ya,ㅓ eo,ㅕ yeo,ㅗ o', 'ㅛ yo,ㅜ u,ㅠ yu,ㅡ eu,ㅣ i'] },
    { title: 'Your first syllables', rows: ['가 ga,나 na,다 da,라 ra,마 ma', '바 ba,사 sa,아 a,자 ja,하 ha'] }
  ],
  fr: [{ title: 'Tricky sounds', rows: ['é café,è père,ç français,eau l\'eau,ou nous', 'oi trois,an enfant,on bonjour,in vin,u tu'] }],
  es: [{ title: 'Tricky sounds', rows: ['ñ mañana,ll calle,j jamón,rr perro,h hola (silent)', 'll llamo,z diez,c cena,gu guitarra,qu queso'] }],
  de: [{ title: 'Tricky sounds', rows: ['ä Käse,ö schön,ü grün,ß weiß,ch ich', 'ei drei,ie sieben,eu heute,w Wasser,z zehn'] }],
  ar: [
    { title: 'The alphabet (read right to left)', rows: [
      'ا a/ā,ب b,ت t,ث th,ج j,ح ḥ,خ kh', 'د d,ذ dh,ر r,ز z,س s,ش sh,ص ṣ', 'ض ḍ,ط ṭ,ظ ẓ,ع ʿ,غ gh,ف f,ق q', 'ك k,ل l,م m,ن n,ه h,و w/ū,ي y/ī'] },
    { title: 'Short vowel marks', rows: ['بَ ba,بِ bi,بُ bu,بْ b (no vowel)'] }
  ],
  it: [{ title: 'Tricky sounds', rows: ['ci ciao,ce cena,ch chiamo,gn gnocchi,gli famiglia', 'sc pesce,gi giallo,zz pizza,cc caffè,è è'] }]
};

const RANKS = [[0, 'Day tripper'], [100, 'Backpacker'], [300, 'Frequent flyer'], [700, 'Globetrotter'], [1500, 'Jet-setter'], [3000, 'Ambassador']];
