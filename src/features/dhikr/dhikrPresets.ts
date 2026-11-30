// Built-in tasbih presets. Every phrase comes from the Quran or an authentic
// hadith; `sources` points to the text and `target` is the count the Sunnah
// mentions (or a customary round number when it gives none).

export type PresetLang = 'en' | 'es' | 'ar' | 'fr' | 'de' | 'tr' | 'pt';

type Book = 'quran' | 'bukhari' | 'muslim' | 'tirmidhi' | 'abudawud' | 'ibnmajah';

export interface DhikrPreset {
  id: string;
  /** Short name for chips; the full phrase is `transliteration`. */
  label: string;
  arabic: string;
  transliteration: string;
  meaning: Record<PresetLang, string>;
  target: number;
  sources: { book: Book; ref: string }[];
}

const BOOKS: Record<PresetLang, Record<Book, string>> = {
  en: { quran: 'Quran', bukhari: 'Bukhari', muslim: 'Muslim', tirmidhi: 'Tirmidhi', abudawud: 'Abu Dawud', ibnmajah: 'Ibn Majah' },
  es: { quran: 'Corán', bukhari: 'Bujari', muslim: 'Muslim', tirmidhi: 'Tirmidhi', abudawud: 'Abu Dawud', ibnmajah: 'Ibn Mayah' },
  ar: { quran: 'القرآن', bukhari: 'البخاري', muslim: 'مسلم', tirmidhi: 'الترمذي', abudawud: 'أبو داود', ibnmajah: 'ابن ماجه' },
  fr: { quran: 'Coran', bukhari: 'Bukhari', muslim: 'Muslim', tirmidhi: 'Tirmidhi', abudawud: 'Abou Dawoud', ibnmajah: 'Ibn Majah' },
  de: { quran: 'Koran', bukhari: 'Buchari', muslim: 'Muslim', tirmidhi: 'Tirmidhi', abudawud: 'Abu Dawud', ibnmajah: 'Ibn Madscha' },
  tr: { quran: "Kur'an", bukhari: 'Buhârî', muslim: 'Müslim', tirmidhi: 'Tirmizî', abudawud: 'Ebû Dâvûd', ibnmajah: 'İbn Mâce' },
  pt: { quran: 'Alcorão', bukhari: 'Bukhari', muslim: 'Muslim', tirmidhi: 'Tirmidhi', abudawud: 'Abu Dawud', ibnmajah: 'Ibn Majah' },
};

export function presetLang(lang: string): PresetLang {
  return (['en', 'es', 'ar', 'fr', 'de', 'tr', 'pt'] as const).includes(lang as PresetLang) ? (lang as PresetLang) : 'en';
}

/** "Bukhari 6405 · Muslim 2691" in the app language. */
export function formatSources(p: DhikrPreset, lang: string): string {
  const books = BOOKS[presetLang(lang)];
  return p.sources.map(s => `${books[s.book]} ${s.ref}`).join(' · ');
}

export const DHIKR_PRESETS: DhikrPreset[] = [
  {
    id: 'subhanallah',
    label: 'SubhanAllah',
    arabic: 'سُبْحَانَ اللَّهِ',
    transliteration: 'SubhanAllah',
    target: 33,
    sources: [{ book: 'muslim', ref: '596' }],
    meaning: {
      en: 'Glory be to Allah',
      es: 'Glorificado sea Allah',
      ar: 'تنزيه الله عن كل نقص',
      fr: 'Gloire à Allah',
      de: 'Gepriesen sei Allah',
      tr: 'Allah her türlü eksiklikten uzaktır',
      pt: 'Glorificado seja Allah',
    },
  },
  {
    id: 'alhamdulillah',
    label: 'Alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    target: 33,
    sources: [{ book: 'muslim', ref: '596' }],
    meaning: {
      en: 'All praise is due to Allah',
      es: 'Toda alabanza pertenece a Allah',
      ar: 'الثناء على الله بكل كمال',
      fr: 'Louange à Allah',
      de: 'Alles Lob gebührt Allah',
      tr: "Hamd Allah'a mahsustur",
      pt: 'Todo louvor pertence a Allah',
    },
  },
  {
    id: 'allahuakbar',
    label: 'Allahu Akbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    target: 34,
    sources: [{ book: 'muslim', ref: '596' }],
    meaning: {
      en: 'Allah is the Greatest',
      es: 'Allah es el más Grande',
      ar: 'الله أعظم من كل شيء',
      fr: 'Allah est le plus Grand',
      de: 'Allah ist größer',
      tr: 'Allah en büyüktür',
      pt: 'Allah é o Maior',
    },
  },
  {
    id: 'tahlil',
    label: 'La ilaha illallah',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ',
    transliteration: 'La ilaha illallah',
    target: 100,
    sources: [{ book: 'tirmidhi', ref: '3383' }],
    meaning: {
      en: 'There is no god but Allah',
      es: 'No hay más dios que Allah',
      ar: 'لا معبود بحقٍّ إلا الله',
      fr: "Il n'y a de dieu qu'Allah",
      de: 'Es gibt keinen Gott außer Allah',
      tr: "Allah'tan başka ilah yoktur",
      pt: 'Não há deus além de Allah',
    },
  },
  {
    id: 'tahlil-wahdahu',
    label: 'La ilaha illallahu wahdahu',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    transliteration: 'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, wa huwa ʿala kulli shayʾin qadir',
    target: 100,
    sources: [{ book: 'bukhari', ref: '3293' }, { book: 'muslim', ref: '2691' }],
    meaning: {
      en: 'There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He has power over all things.',
      es: 'No hay más dios que Allah, Único, sin asociado. Suyo es el reino y Suya es la alabanza, y Él tiene poder sobre todas las cosas.',
      ar: 'إفراد الله بالعبادة، وإثبات الملك والحمد والقدرة له وحده',
      fr: "Il n'y a de dieu qu'Allah, Seul, sans associé. À Lui la royauté, à Lui la louange, et Il est capable de toute chose.",
      de: 'Es gibt keinen Gott außer Allah allein, ohne Partner. Ihm gehört die Herrschaft, Ihm gebührt das Lob, und Er hat Macht über alle Dinge.',
      tr: "Allah'tan başka ilah yoktur; O tektir, ortağı yoktur. Mülk O'nundur, hamd O'na mahsustur ve O her şeye kadirdir.",
      pt: 'Não há deus além de Allah, Único, sem associados. D’Ele é o reino e d’Ele é o louvor, e Ele tem poder sobre todas as coisas.',
    },
  },
  {
    id: 'astaghfirullah',
    label: 'Astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ',
    transliteration: 'Astaghfirullah',
    target: 100,
    sources: [{ book: 'muslim', ref: '2702' }],
    meaning: {
      en: 'I seek forgiveness from Allah',
      es: 'Pido perdón a Allah',
      ar: 'أطلب من الله أن يغفر ذنوبي',
      fr: 'Je demande pardon à Allah',
      de: 'Ich bitte Allah um Vergebung',
      tr: "Allah'tan bağışlanma dilerim",
      pt: 'Peço perdão a Allah',
    },
  },
  {
    id: 'rabbighfirli',
    label: 'Rabbighfir li',
    arabic: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ',
    transliteration: 'Rabbighfir li wa tub ʿalayya, innaka antat-Tawwabur-Rahim',
    target: 100,
    sources: [{ book: 'abudawud', ref: '1516' }, { book: 'ibnmajah', ref: '3814' }],
    meaning: {
      en: 'My Lord, forgive me and accept my repentance. Truly, You are the Accepter of Repentance, the Most Merciful.',
      es: 'Señor mío, perdóname y acepta mi arrepentimiento. Ciertamente, Tú eres el que acepta el arrepentimiento, el Misericordioso.',
      ar: 'سؤال الله المغفرة وقبول التوبة، وكان النبي ﷺ يقولها مئة مرة في المجلس',
      fr: "Seigneur, pardonne-moi et accepte mon repentir. C'est Toi, certes, qui accueilles le repentir, le Très Miséricordieux.",
      de: 'Mein Herr, vergib mir und nimm meine Reue an. Wahrlich, Du bist der Reue-Annehmende, der Barmherzige.',
      tr: 'Rabbim, beni bağışla ve tövbemi kabul et. Şüphesiz Sen tövbeleri çokça kabul eden, çok merhametli olansın.',
      pt: 'Meu Senhor, perdoa-me e aceita o meu arrependimento. Tu és, de fato, o Aceitador do arrependimento, o Misericordioso.',
    },
  },
  {
    id: 'subhanallahi-wa-bihamdihi',
    label: 'SubhanAllahi wa bihamdihi',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    transliteration: 'SubhanAllahi wa bihamdihi',
    target: 100,
    sources: [{ book: 'bukhari', ref: '6405' }, { book: 'muslim', ref: '2691' }],
    meaning: {
      en: 'Glory be to Allah, and praise be to Him',
      es: 'Glorificado sea Allah, y alabado sea',
      ar: 'تنزيه الله مقرونًا بحمده والثناء عليه',
      fr: 'Gloire à Allah, et louange à Lui',
      de: 'Gepriesen sei Allah, und Ihm gebührt das Lob',
      tr: "Allah'ı hamd ile tesbih ederim",
      pt: 'Glorificado seja Allah, e louvado seja',
    },
  },
  {
    id: 'subhanallahil-adhim',
    label: 'SubhanAllahil-ʿAdhim',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    transliteration: 'SubhanAllahi wa bihamdihi, SubhanAllahil-ʿAdhim',
    target: 33,
    sources: [{ book: 'bukhari', ref: '6406' }, { book: 'muslim', ref: '2694' }],
    meaning: {
      en: 'Glory be to Allah, and praise be to Him; glory be to Allah, the Magnificent',
      es: 'Glorificado sea Allah, y alabado sea; glorificado sea Allah, el Grandioso',
      ar: 'كلمتان خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن',
      fr: "Gloire à Allah, et louange à Lui ; gloire à Allah, l'Immense",
      de: 'Gepriesen sei Allah, und Ihm gebührt das Lob; gepriesen sei Allah, der Gewaltige',
      tr: "Allah'ı hamd ile tesbih ederim; yüce Allah'ı tesbih ederim",
      pt: 'Glorificado seja Allah, e louvado seja; glorificado seja Allah, o Magnífico',
    },
  },
  {
    id: 'baqiyat',
    label: 'SubhanAllah wal-hamdulillah',
    arabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    transliteration: 'SubhanAllah, wal-hamdulillah, wa la ilaha illallah, wallahu akbar',
    target: 33,
    sources: [{ book: 'muslim', ref: '2137' }],
    meaning: {
      en: 'Glory be to Allah, praise be to Allah, there is no god but Allah, and Allah is the Greatest',
      es: 'Glorificado sea Allah, alabado sea Allah, no hay más dios que Allah, y Allah es el más Grande',
      ar: 'أحبّ الكلام إلى الله، لا يضرّك بأيّهنّ بدأت',
      fr: "Gloire à Allah, louange à Allah, il n'y a de dieu qu'Allah, et Allah est le plus Grand",
      de: 'Gepriesen sei Allah, alles Lob gebührt Allah, es gibt keinen Gott außer Allah, und Allah ist größer',
      tr: "Allah'ı tesbih ederim, hamd Allah'a mahsustur, Allah'tan başka ilah yoktur ve Allah en büyüktür",
      pt: 'Glorificado seja Allah, louvado seja Allah, não há deus além de Allah, e Allah é o Maior',
    },
  },
  {
    id: 'hawqala',
    label: 'La hawla wa la quwwata',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: 'La hawla wa la quwwata illa billah',
    target: 100,
    sources: [{ book: 'bukhari', ref: '6384' }, { book: 'muslim', ref: '2704' }],
    meaning: {
      en: 'There is no might nor power except with Allah',
      es: 'No hay fuerza ni poder sino en Allah',
      ar: 'لا تحوُّل ولا قوة إلا بعون الله، وهي كنز من كنوز الجنة',
      fr: "Il n'y a de force ni de puissance qu'en Allah",
      de: 'Es gibt keine Macht und keine Kraft außer durch Allah',
      tr: "Güç ve kuvvet ancak Allah'ın yardımıyladır",
      pt: 'Não há força nem poder senão em Allah',
    },
  },
  {
    id: 'salawat',
    label: 'Allahumma salli ʿala Muhammad',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
    transliteration: 'Allahumma salli ʿala Muhammad',
    target: 100,
    sources: [{ book: 'muslim', ref: '408' }],
    meaning: {
      en: 'O Allah, send Your blessings upon Muhammad ﷺ',
      es: 'Oh Allah, envía Tus bendiciones sobre Muhammad ﷺ',
      ar: 'سؤال الله أن يثني على نبيّه ﷺ ويرفع ذكره',
      fr: 'Ô Allah, prie sur Muhammad ﷺ',
      de: 'O Allah, segne Muhammad ﷺ',
      tr: "Allah'ım, Muhammed'e salât eyle ﷺ",
      pt: 'Ó Allah, envia Tuas bênçãos sobre Muhammad ﷺ',
    },
  },
  {
    id: 'hasbunallah',
    label: 'Hasbunallah',
    arabic: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ',
    transliteration: 'Hasbunallahu wa niʿmal-wakil',
    target: 33,
    sources: [{ book: 'quran', ref: '3:173' }, { book: 'bukhari', ref: '4563' }],
    meaning: {
      en: 'Allah is sufficient for us, and He is the best Disposer of affairs',
      es: 'Allah nos basta, y qué excelente Protector es',
      ar: 'الله كافينا، وهو نِعمَ من نتوكّل عليه',
      fr: 'Allah nous suffit, et quel excellent Garant',
      de: 'Allah genügt uns, und welch vortrefflicher Sachwalter ist Er',
      tr: 'Allah bize yeter, O ne güzel vekildir',
      pt: 'Allah nos basta, e que excelente Guardião Ele é',
    },
  },
  {
    id: 'yunus',
    label: 'La ilaha illa anta subhanaka',
    arabic: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
    transliteration: 'La ilaha illa anta, subhanaka, inni kuntu minaz-zalimin',
    target: 33,
    sources: [{ book: 'quran', ref: '21:87' }, { book: 'tirmidhi', ref: '3505' }],
    meaning: {
      en: 'There is no god but You; glory be to You. Truly, I have been among the wrongdoers.',
      es: 'No hay más dios que Tú; glorificado seas. Ciertamente, he sido de los injustos.',
      ar: 'دعوة ذي النون، ما دعا بها مسلم في شيء إلا استجاب الله له',
      fr: "Il n'y a de dieu que Toi ; gloire à Toi. J'ai été, certes, parmi les injustes.",
      de: 'Es gibt keinen Gott außer Dir; gepriesen seist Du. Wahrlich, ich gehörte zu den Ungerechten.',
      tr: 'Senden başka ilah yoktur; Seni tenzih ederim. Gerçekten ben zalimlerden oldum.',
      pt: 'Não há deus além de Ti; glorificado sejas. Na verdade, eu fui dos injustos.',
    },
  },
  {
    id: 'adada-khalqihi',
    label: 'ʿAdada khalqihi',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    transliteration: 'SubhanAllahi wa bihamdihi, ʿadada khalqihi, wa rida nafsihi, wa zinata ʿarshihi, wa midada kalimatih',
    target: 3,
    sources: [{ book: 'muslim', ref: '2726' }],
    meaning: {
      en: 'Glory be to Allah, and praise be to Him, as many times as the number of His creation, as much as pleases Him, as much as the weight of His Throne, and as much as the ink of His words.',
      es: 'Glorificado sea Allah, y alabado sea, tantas veces como el número de Sus criaturas, cuanto Le complazca, cuanto pese Su Trono y cuanta tinta requieran Sus palabras.',
      ar: 'ذِكرٌ جامع علّمه النبي ﷺ أمَّ المؤمنين جويرية، يعدل ذكرًا طويلًا',
      fr: "Gloire à Allah, et louange à Lui, autant que le nombre de Ses créatures, autant qu'il Lui plaît, autant que le poids de Son Trône et autant que l'encre de Ses paroles.",
      de: 'Gepriesen sei Allah, und Ihm gebührt das Lob – so oft wie die Zahl Seiner Geschöpfe, so viel, wie es Ihm gefällt, so schwer wie Sein Thron und so viel wie die Tinte Seiner Worte.',
      tr: "Allah'ı hamd ile tesbih ederim; yarattıklarının sayısınca, kendisinin razı olacağı kadar, Arş'ının ağırlığınca ve kelimelerinin mürekkebi kadar.",
      pt: 'Glorificado seja Allah, e louvado seja, tantas vezes quanto o número das Suas criaturas, quanto Lhe agrade, quanto o peso do Seu Trono e quanto a tinta das Suas palavras.',
    },
  },
];
