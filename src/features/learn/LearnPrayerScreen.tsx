import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, Droplets, Hand, Info, RotateCcw, Square, Sun, Volume2, VolumeX } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings } from '../settings/useSettings';
import { useScrollLock } from '../../shared/useScrollLock';
import { ScreenHeader, ui } from '../../shared/ScreenHeader';
import { isSpeechSupported, speakArabic, stopSpeaking } from '../../shared/speak';
import { Figure, type FigureGender, type FigureKind } from './prayerFigures';

// ---------------------------------------------------------------------------
// Learn to Pray — Salah, Wudu (ablution) & Ghusl (full purification)
// Step-by-step illustrated guide. Illustrations (./prayerFigures) are flat,
// faceless figures in the theme colour, with a man / woman choice.
// ---------------------------------------------------------------------------

type Lang = 'en' | 'es' | 'ar' | 'fr' | 'de' | 'tr' | 'pt';
type Loc = Partial<Record<Lang, string>> & { en: string };

interface Step {
  fig: FigureKind;
  title: Loc;
  instruction: Loc;
  arabic?: string;
  translit?: string;
  meaning?: Loc;
}

const UI: Record<Lang, Record<string, string>> = {
  en: { title: 'Learn to Pray', subtitle: 'Step-by-step guide', tabSalah: 'Salah', tabWudu: 'Wudu', tabGhusl: 'Ghusl', tabPrayers: 'Daily', step: 'Step', of: 'of', say: 'Recite', meaning: 'Meaning', prev: 'Back', next: 'Next', done: 'Finish', start: 'Start over', fard: 'Obligatory', sunnah: 'Sunnah', witr: 'Witr', aloud: 'Aloud', silent: 'Silent', rakatStr: 'Rak\'ahs', reciteAfterFatiha: 'After Al-Fatiha add any short surah', onlyFatiha: 'Recite Al-Fatiha only (no extra surah)', shortSurahs: 'Recommended short surahs' },
  es: { title: 'Aprende a Rezar', subtitle: 'Guía paso a paso', tabSalah: 'Salah', tabWudu: 'Wudu', tabGhusl: 'Ghusl', tabPrayers: 'Diario', step: 'Paso', of: 'de', say: 'Recita', meaning: 'Significado', prev: 'Atrás', next: 'Siguiente', done: 'Terminar', start: 'Empezar de nuevo', fard: 'Obligatorio', sunnah: 'Sunnah', witr: 'Witr', aloud: 'En voz alta', silent: 'En silencio', rakatStr: 'Raka\'as', reciteAfterFatiha: 'Tras Al-Fatiha añade cualquier sura corta', onlyFatiha: 'Solo Al-Fatiha (sin sura adicional)', shortSurahs: 'Suras cortas recomendadas' },
  ar: { title: 'تعلّم الصلاة', subtitle: 'دليل خطوة بخطوة', tabSalah: 'الصلاة', tabWudu: 'الوضوء', tabGhusl: 'الغسل', tabPrayers: 'اليومية', step: 'خطوة', of: 'من', say: 'اقرأ', meaning: 'المعنى', prev: 'السابق', next: 'التالي', done: 'إنهاء', start: 'البدء من جديد', fard: 'فرض', sunnah: 'سنة', witr: 'وتر', aloud: 'جهراً', silent: 'سراً', rakatStr: 'ركعات', reciteAfterFatiha: 'بعد الفاتحة أضف أي سورة قصيرة', onlyFatiha: 'الفاتحة فقط بدون سورة إضافية', shortSurahs: 'سور قصيرة مقترحة' },
  fr: { title: 'Apprendre à Prier', subtitle: 'Guide étape par étape', tabSalah: 'Salat', tabWudu: 'Woudou', tabGhusl: 'Ghusl', tabPrayers: 'Quotidien', step: 'Étape', of: 'sur', say: 'Récitez', meaning: 'Signification', prev: 'Retour', next: 'Suivant', done: 'Terminer', start: 'Recommencer', fard: 'Obligatoire', sunnah: 'Sunna', witr: 'Witr', aloud: 'À voix haute', silent: 'En silence', rakatStr: 'Rak\'ahs', reciteAfterFatiha: 'Après Al-Fatiha, ajoutez une courte sourate', onlyFatiha: 'Al-Fatiha uniquement', shortSurahs: 'Sourates courtes recommandées' },
  de: { title: 'Beten Lernen', subtitle: 'Schritt-für-Schritt', tabSalah: 'Salah', tabWudu: 'Wudu', tabGhusl: 'Ghusl', tabPrayers: 'Täglich', step: 'Schritt', of: 'von', say: 'Rezitiere', meaning: 'Bedeutung', prev: 'Zurück', next: 'Weiter', done: 'Fertig', start: 'Neu starten', fard: 'Pflicht', sunnah: 'Sunna', witr: 'Witr', aloud: 'Laut', silent: 'Still', rakatStr: 'Rak\'ahs', reciteAfterFatiha: 'Nach Al-Fatiha eine kurze Sure', onlyFatiha: 'Nur Al-Fatiha', shortSurahs: 'Empfohlene kurze Suren' },
  tr: { title: 'Namaz Öğren', subtitle: 'Adım adım rehber', tabSalah: 'Namaz', tabWudu: 'Abdest', tabGhusl: 'Gusül', tabPrayers: 'Günlük', step: 'Adım', of: '/', say: 'Oku', meaning: 'Anlamı', prev: 'Geri', next: 'İleri', done: 'Bitir', start: 'Yeniden başla', fard: 'Farz', sunnah: 'Sünnet', witr: 'Vitir', aloud: 'Sesli', silent: 'Sessiz', rakatStr: 'Rekat', reciteAfterFatiha: 'Fatiha\'dan sonra kısa bir sure ekle', onlyFatiha: 'Sadece Fatiha', shortSurahs: 'Önerilen kısa sureler' },
  pt: { title: 'Aprenda a Rezar', subtitle: 'Guia passo a passo', tabSalah: 'Salah', tabWudu: 'Wudu', tabGhusl: 'Ghusl', tabPrayers: 'Diário', step: 'Passo', of: 'de', say: 'Recite', meaning: 'Significado', prev: 'Voltar', next: 'Próximo', done: 'Concluir', start: 'Recomeçar', fard: 'Obrigatório', sunnah: 'Sunna', witr: 'Witr', aloud: 'Em voz alta', silent: 'Em silêncio', rakatStr: 'Rak\'ahs', reciteAfterFatiha: 'Após Al-Fatiha adicione uma sura curta', onlyFatiha: 'Apenas Al-Fatiha', shortSurahs: 'Suras curtas recomendadas' },
};

// ---- Content (full en/es/ar; other languages fall back to en) ----

const SALAH: Step[] = [
  {
    fig: 'intention',
    title: { en: 'Intention (Niyyah)', es: 'Intención (Niyyah)', ar: 'النية' },
    instruction: {
      en: 'Face the Qibla and make the intention in your heart for the prayer you are about to perform. The intention is not spoken aloud.',
      es: 'Oriéntate hacia la Qibla y haz la intención en tu corazón de la oración que vas a realizar. La intención no se dice en voz alta.',
      ar: 'استقبل القبلة وانوِ بقلبك الصلاة التي تريد أداءها. النية محلها القلب ولا تُلفظ.',
    },
  },
  {
    fig: 'takbir',
    title: { en: 'Opening Takbir', es: 'Takbir de apertura', ar: 'تكبيرة الإحرام' },
    instruction: {
      en: 'Raise both hands to your ears (or shoulders) and say the Takbir. This begins the prayer.',
      es: 'Levanta ambas manos hasta las orejas (u hombros) y di el Takbir. Con esto comienza la oración.',
      ar: 'ارفع يديك إلى أذنيك (أو كتفيك) وقل التكبير. بهذا تبدأ الصلاة.',
    },
    arabic: 'اللَّهُ أَكْبَر', translit: 'Allāhu Akbar',
    meaning: { en: 'Allah is the Greatest.', es: 'Allah es el Más Grande.', ar: 'الله أكبر.' },
  },
  {
    fig: 'qiyam',
    title: { en: 'Standing (Qiyam)', es: 'De pie (Qiyam)', ar: 'القيام' },
    instruction: {
      en: 'Place your right hand over your left on your chest. Recite Surah Al-Fatihah, then a short surah (e.g. Al-Ikhlas).',
      es: 'Coloca tu mano derecha sobre la izquierda en el pecho. Recita la Sura Al-Fatihah y luego una sura corta (p. ej. Al-Ikhlas).',
      ar: 'ضع يدك اليمنى على اليسرى على صدرك. اقرأ سورة الفاتحة ثم سورة قصيرة (مثل الإخلاص).',
    },
  },
  {
    fig: 'ruku',
    title: { en: 'Bowing (Ruku)', es: 'Inclinación (Ruku)', ar: 'الركوع' },
    instruction: {
      en: 'Say "Allahu Akbar", bow with a straight back and hands on the knees. Say the tasbih three times.',
      es: 'Di "Allahu Akbar", inclínate con la espalda recta y las manos sobre las rodillas. Di el tasbih tres veces.',
      ar: 'قل "الله أكبر" واركع وظهرك مستوٍ ويداك على ركبتيك. قل التسبيح ثلاثًا.',
    },
    arabic: 'سُبْحَانَ رَبِّيَ الْعَظِيم', translit: 'Subhāna Rabbiyal-‘Adhīm',
    meaning: { en: 'Glory to my Lord, the Most Great.', es: 'Gloria a mi Señor, el Inmenso.', ar: 'تنزيهًا لربي العظيم.' },
  },
  {
    fig: 'itidal',
    title: { en: 'Rising (I‘tidal)', es: 'Levantarse (I‘tidal)', ar: 'الاعتدال' },
    instruction: {
      en: 'Rise back to standing while saying the following, then add "Rabbana wa lakal-hamd".',
      es: 'Vuelve a ponerte de pie diciendo lo siguiente, y añade "Rabbana wa lakal-hamd".',
      ar: 'ارفع رأسك قائمًا قائلًا ما يلي، ثم قل "ربنا ولك الحمد".',
    },
    arabic: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَه', translit: 'Sami‘a Allāhu liman ḥamidah',
    meaning: { en: 'Allah hears the one who praises Him.', es: 'Allah escucha a quien Lo alaba.', ar: 'سمع الله لمن حمده.' },
  },
  {
    fig: 'sujood',
    title: { en: 'Prostration (Sujood)', es: 'Postración (Sujood)', ar: 'السجود' },
    instruction: {
      en: 'Say "Allahu Akbar" and prostrate so that forehead, nose, both palms, knees and toes touch the ground. Say the tasbih three times.',
      es: 'Di "Allahu Akbar" y póstrate de modo que la frente, la nariz, las palmas, las rodillas y los dedos de los pies toquen el suelo. Di el tasbih tres veces.',
      ar: 'قل "الله أكبر" واسجد بحيث تلمس الأرض جبهتك وأنفك وكفاك وركبتاك وأطراف قدميك. قل التسبيح ثلاثًا.',
    },
    arabic: 'سُبْحَانَ رَبِّيَ الْأَعْلَى', translit: 'Subhāna Rabbiyal-A‘lā',
    meaning: { en: 'Glory to my Lord, the Most High.', es: 'Gloria a mi Señor, el Altísimo.', ar: 'تنزيهًا لربي الأعلى.' },
  },
  {
    fig: 'julus',
    title: { en: 'Sitting (Julus)', es: 'Sentado (Julus)', ar: 'الجلوس' },
    instruction: {
      en: 'Say "Allahu Akbar", sit briefly between the two prostrations, then prostrate a second time.',
      es: 'Di "Allahu Akbar", siéntate brevemente entre las dos postraciones, luego póstrate una segunda vez.',
      ar: 'قل "الله أكبر" واجلس قليلًا بين السجدتين، ثم اسجد ثانيةً.',
    },
    arabic: 'رَبِّ اغْفِرْ لِي', translit: 'Rabbi-ghfir lī',
    meaning: { en: 'My Lord, forgive me.', es: 'Señor mío, perdóname.', ar: 'رب اغفر لي.' },
  },
  {
    fig: 'tashahhud',
    title: { en: 'Tashahhud', es: 'Tashahhud', ar: 'التشهد' },
    instruction: {
      en: 'After completing the rakahs, sit with your right index finger raised. Recite the complete Tashahhud slowly.',
      es: 'Tras completar las rakahs, siéntate levantando el dedo índice derecho. Recita el Tashahhud completo despacio.',
      ar: 'بعد إتمام الركعات، اجلس رافعًا سبابتك اليمنى. اقرأ التشهد كاملًا بتأنٍّ.',
    },
    arabic: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
    translit: "At-taḥiyyātu lillāhi waṣ-ṣalawātu waṭ-ṭayyibāt, as-salāmu 'alayka ayyuhan-nabiyyu wa raḥmatullāhi wa barakātuh, as-salāmu 'alaynā wa 'alā 'ibādillāhiṣ-ṣāliḥīn, ashhadu allā ilāha illallāhu wa ashhadu anna Muḥammadan 'abduhu wa rasūluh",
    meaning: {
      en: 'All greetings, prayers and good words belong to Allah. Peace be upon you, O Prophet, and the mercy and blessings of Allah. Peace be upon us and upon the righteous servants of Allah. I testify there is no god but Allah and I testify that Muhammad is His servant and messenger.',
      es: 'Todos los saludos, oraciones y buenas palabras son de Allah. La paz sea contigo, oh Profeta, y la misericordia y bendiciones de Allah. La paz sea sobre nosotros y sobre los siervos rectos de Allah. Atestiguo que no hay dios sino Allah y que Muhammad es Su siervo y mensajero.',
      ar: 'التحيات والصلوات والطيبات لله. السلام عليك أيها النبي ورحمة الله وبركاته. السلام علينا وعلى عباد الله الصالحين. أشهد أن لا إله إلا الله وأشهد أن محمدًا عبده ورسوله.',
    },
  },
  {
    fig: 'salawat',
    title: { en: 'Salawat Ibrahimiyya', es: 'Salawat Ibrahimiyya', ar: 'الصلاة الإبراهيمية' },
    instruction: {
      en: 'Still seated, send blessings upon the Prophet ﷺ and his family. This completes the prayer before Tasleem.',
      es: 'Aún sentado, envía bendiciones sobre el Profeta ﷺ y su familia. Esto completa la oración antes del Tasleem.',
      ar: 'وأنت جالس، صلِّ على النبي ﷺ وآله. وبهذا تكتمل الصلاة قبل التسليم.',
    },
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ',
    translit: "Allāhumma ṣalli 'alā Muḥammadin wa 'alā āli Muḥammadin kamā ṣallayta 'alā Ibrāhīma wa 'alā āli Ibrāhīm, innaka Ḥamīdun Majīd. Allāhumma bārik 'alā Muḥammadin wa 'alā āli Muḥammadin kamā bārakta 'alā Ibrāhīma wa 'alā āli Ibrāhīm, innaka Ḥamīdun Majīd",
    meaning: {
      en: 'O Allah, send prayers upon Muhammad and the family of Muhammad, as You sent prayers upon Ibrahim and the family of Ibrahim — You are indeed Praiseworthy, Most Glorious. O Allah, send blessings upon Muhammad and the family of Muhammad, as You sent blessings upon Ibrahim and the family of Ibrahim — You are indeed Praiseworthy, Most Glorious.',
      es: 'Oh Allah, envía bendiciones sobre Muhammad y la familia de Muhammad, tal como enviaste bendiciones sobre Ibrahim y la familia de Ibrahim — Tú eres verdaderamente Digno de alabanza, el Más Glorioso. Oh Allah, bendice a Muhammad y a la familia de Muhammad, tal como bendijiste a Ibrahim y a la familia de Ibrahim — Tú eres verdaderamente Digno de alabanza, el Más Glorioso.',
      ar: 'اللهم صلِّ على محمد وعلى آل محمد كما صليت على إبراهيم وعلى آل إبراهيم إنك حميد مجيد. اللهم بارك على محمد وعلى آل محمد كما باركت على إبراهيم وعلى آل إبراهيم إنك حميد مجيد.',
    },
  },
  {
    fig: 'tasleem',
    title: { en: 'Tasleem (Closing)', es: 'Tasleem (Cierre)', ar: 'التسليم' },
    instruction: {
      en: 'Turn your head to the right, then to the left, giving the greeting of peace each time. The prayer is complete.',
      es: 'Gira la cabeza a la derecha y luego a la izquierda, dando el saludo de paz cada vez. La oración ha terminado.',
      ar: 'التفت بوجهك يمينًا ثم يسارًا مسلِّمًا في كل مرة. بذلك تمت الصلاة.',
    },
    arabic: 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّه', translit: 'As-salāmu ‘alaykum wa raḥmatullāh',
    meaning: { en: 'Peace and mercy of Allah be upon you.', es: 'La paz y la misericordia de Allah sean con vosotros.', ar: 'السلام عليكم ورحمة الله.' },
  },
];

const WUDU: Step[] = [
  {
    fig: 'intention',
    title: { en: 'Intention & Bismillah', es: 'Intención y Bismillah', ar: 'النية والتسمية' },
    instruction: {
      en: 'Make the intention to purify yourself and say "Bismillah" (In the name of Allah).',
      es: 'Haz la intención de purificarte y di "Bismillah" (En el nombre de Allah).',
      ar: 'انوِ الطهارة وقل "بسم الله".',
    },
  },
  {
    fig: 'hands',
    title: { en: 'Wash the hands', es: 'Lavar las manos', ar: 'غسل اليدين' },
    instruction: {
      en: 'Wash both hands up to the wrists three times, including between the fingers.',
      es: 'Lava ambas manos hasta las muñecas tres veces, incluyendo entre los dedos.',
      ar: 'اغسل يديك إلى الرسغين ثلاث مرات، وخلِّل بين الأصابع.',
    },
  },
  {
    fig: 'mouth',
    title: { en: 'Rinse the mouth', es: 'Enjuagar la boca', ar: 'المضمضة' },
    instruction: {
      en: 'Take water into your mouth and rinse it thoroughly three times.',
      es: 'Toma agua en la boca y enjuágala bien tres veces.',
      ar: 'أدخل الماء إلى فمك ومضمض جيدًا ثلاث مرات.',
    },
  },
  {
    fig: 'nose',
    title: { en: 'Rinse the nose', es: 'Limpiar la nariz', ar: 'الاستنشاق' },
    instruction: {
      en: 'Sniff water gently into the nose and blow it out, three times.',
      es: 'Aspira agua suavemente por la nariz y expúlsala, tres veces.',
      ar: 'استنشق الماء برفق ثم استنثره، ثلاث مرات.',
    },
  },
  {
    fig: 'face',
    title: { en: 'Wash the face', es: 'Lavar el rostro', ar: 'غسل الوجه' },
    instruction: {
      en: 'Wash the whole face from forehead to chin and ear to ear, three times.',
      es: 'Lava todo el rostro, de la frente al mentón y de oreja a oreja, tres veces.',
      ar: 'اغسل وجهك كاملًا من منبت الشعر إلى الذقن ومن الأذن إلى الأذن، ثلاثًا.',
    },
  },
  {
    fig: 'arm',
    title: { en: 'Wash the arms', es: 'Lavar los brazos', ar: 'غسل اليدين إلى المرفقين' },
    instruction: {
      en: 'Wash the right arm from fingertips to the elbow three times, then the left.',
      es: 'Lava el brazo derecho desde los dedos hasta el codo tres veces, luego el izquierdo.',
      ar: 'اغسل ذراعك اليمنى من أطراف الأصابع إلى المرفق ثلاثًا، ثم اليسرى.',
    },
  },
  {
    fig: 'head',
    title: { en: 'Wipe the head & ears', es: 'Pasar las manos por la cabeza y orejas', ar: 'مسح الرأس والأذنين' },
    instruction: {
      en: 'With wet hands, wipe over the head once from front to back, then wipe the ears.',
      es: 'Con las manos húmedas, pasa una vez por la cabeza de adelante hacia atrás, luego limpia las orejas.',
      ar: 'بيدين مبللتين امسح رأسك مرة من الأمام إلى الخلف، ثم امسح أذنيك.',
    },
  },
  {
    fig: 'feet',
    title: { en: 'Wash the feet', es: 'Lavar los pies', ar: 'غسل القدمين' },
    instruction: {
      en: 'Wash the right foot up to the ankle three times, including between the toes, then the left.',
      es: 'Lava el pie derecho hasta el tobillo tres veces, incluyendo entre los dedos, luego el izquierdo.',
      ar: 'اغسل قدمك اليمنى إلى الكعب ثلاثًا وخلِّل بين الأصابع، ثم اليسرى.',
    },
  },
  {
    fig: 'water',
    title: { en: 'Closing supplication', es: 'Súplica final', ar: 'دعاء الختام' },
    instruction: {
      en: 'After completing the wudu, recite the Shahada and supplication.',
      es: 'Tras completar el wudu, recita la Shahada y la súplica.',
      ar: 'بعد إتمام الوضوء، اقرأ الشهادة والدعاء.',
    },
    arabic: 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُه',
    translit: 'Ashhadu an lā ilāha illā-llāh, wa ashhadu anna Muḥammadan ‘abduhu wa rasūluh',
    meaning: {
      en: 'I bear witness that there is no god but Allah, and that Muhammad is His servant and messenger.',
      es: 'Atestiguo que no hay más dios que Allah, y que Muhammad es Su siervo y mensajero.',
      ar: 'أشهد أن لا إله إلا الله وأشهد أن محمدًا عبده ورسوله.',
    },
  },
];

const GHUSL: Step[] = [
  {
    fig: 'intention',
    title: { en: 'Intention & wash hands', es: 'Intención y lavar manos', ar: 'النية وغسل اليدين' },
    instruction: {
      en: 'Make the intention for ghusl, say "Bismillah", and wash both hands three times.',
      es: 'Haz la intención del ghusl, di "Bismillah" y lava ambas manos tres veces.',
      ar: 'انوِ الغسل وقل "بسم الله" واغسل يديك ثلاثًا.',
    },
  },
  {
    fig: 'water',
    title: { en: 'Wash private parts', es: 'Lavar las partes íntimas', ar: 'غسل الفرج' },
    instruction: {
      en: 'Wash the private parts and remove any impurity from the body.',
      es: 'Lava las partes íntimas y elimina cualquier impureza del cuerpo.',
      ar: 'اغسل فرجك وأزل أي نجاسة عن جسدك.',
    },
  },
  {
    fig: 'face',
    title: { en: 'Perform wudu', es: 'Realizar el wudu', ar: 'الوضوء' },
    instruction: {
      en: 'Perform a complete wudu (ablution) as you would for prayer.',
      es: 'Realiza un wudu (ablución) completo como lo harías para la oración.',
      ar: 'توضأ وضوءك للصلاة كاملًا.',
    },
  },
  {
    fig: 'head',
    title: { en: 'Pour water over the head', es: 'Verter agua sobre la cabeza', ar: 'إفاضة الماء على الرأس' },
    instruction: {
      en: 'Pour water over the head three times, making sure it reaches the roots of the hair.',
      es: 'Vierte agua sobre la cabeza tres veces, asegurándote de que llegue a la raíz del cabello.',
      ar: 'أفض الماء على رأسك ثلاثًا حتى يصل إلى أصول الشعر.',
    },
  },
  {
    fig: 'body',
    title: { en: 'Wash the whole body', es: 'Lavar todo el cuerpo', ar: 'غسل سائر الجسد' },
    instruction: {
      en: 'Pour water over the right side of the body, then the left, rubbing the skin so no part stays dry.',
      es: 'Vierte agua sobre el lado derecho del cuerpo, luego el izquierdo, frotando la piel para que no quede ninguna parte seca.',
      ar: 'أفض الماء على شقك الأيمن ثم الأيسر، ودلّك جسدك حتى لا يبقى موضع جاف.',
    },
  },
];

function pick(loc: Loc | undefined, lang: Lang): string {
  if (!loc) return '';
  return loc[lang] ?? loc.en;
}

// ---------------------------------------------------------------------------
// Daily Prayers reference data
// ---------------------------------------------------------------------------

interface RakatBlock {
  type: 'fard' | 'sunnah' | 'witr';
  count: number;
  recitation: 'aloud' | 'silent' | 'mixed'; // mixed = first 2 aloud rest silent
}

interface DailyPrayer {
  id: string;
  arabic: string;
  translit: string;
  name: Loc;
  time: Loc;
  blocks: RakatBlock[];
  rakatStructure: Loc; // how rakats chain (e.g. tashahhud positions)
  surahs: { name: string; number: number }[];
}

const DAILY_PRAYERS: DailyPrayer[] = [
  {
    id: 'fajr',
    arabic: 'الفَجْر',
    translit: 'Fajr',
    name: { en: 'Dawn Prayer', es: 'Oración del Alba', ar: 'صلاة الفجر' },
    time: { en: 'Before sunrise', es: 'Antes del amanecer', ar: 'قبل شروق الشمس' },
    blocks: [
      { type: 'sunnah', count: 2, recitation: 'silent' },
      { type: 'fard', count: 2, recitation: 'aloud' },
    ],
    rakatStructure: {
      en: 'Rakat 1–2: Fatiha + surah (aloud) → Ruku → Sujood ×2. After Rakat 2: full Tashahhud + Salawat → Tasleem.',
      es: 'Raka\'a 1–2: Fatiha + sura (en voz alta) → Ruku → Sujud ×2. Tras la 2ª: Tashahhud completo + Salawat → Tasleem.',
      ar: 'الركعتان 1-2: الفاتحة + سورة (جهراً) → ركوع → سجدتان. بعد الركعة 2: التشهد الكامل + الصلاة على النبي → التسليم.',
    },
    surahs: [
      { name: 'Al-Kafirun', number: 109 },
      { name: 'Al-Ikhlas', number: 112 },
      { name: 'Al-Falaq', number: 113 },
    ],
  },
  {
    id: 'dhuhr',
    arabic: 'الظُّهْر',
    translit: 'Dhuhr',
    name: { en: 'Midday Prayer', es: 'Oración del Mediodía', ar: 'صلاة الظهر' },
    time: { en: 'After the sun passes its zenith', es: 'Cuando el sol supera el cenit', ar: 'بعد زوال الشمس' },
    blocks: [
      { type: 'sunnah', count: 4, recitation: 'silent' },
      { type: 'fard', count: 4, recitation: 'silent' },
      { type: 'sunnah', count: 2, recitation: 'silent' },
    ],
    rakatStructure: {
      en: 'Rakats 1–2: Fatiha + surah (silent). After Rakat 2: short Tashahhud → stand. Rakats 3–4: Fatiha only (silent). After Rakat 4: full Tashahhud + Salawat → Tasleem.',
      es: 'Raka\'as 1–2: Fatiha + sura (en silencio). Tras la 2ª: Tashahhud breve → ponerse de pie. Raka\'as 3–4: solo Fatiha (silencio). Tras la 4ª: Tashahhud completo + Salawat → Tasleem.',
      ar: 'الركعتان 1-2: الفاتحة + سورة (سراً). بعد الركعة 2: التشهد الأول → القيام. الركعتان 3-4: الفاتحة فقط (سراً). بعد الركعة 4: التشهد الأخير + الصلاة على النبي → التسليم.',
    },
    surahs: [
      { name: 'Al-Ikhlas', number: 112 },
      { name: 'Al-Asr', number: 103 },
      { name: 'Al-Kawthar', number: 108 },
    ],
  },
  {
    id: 'asr',
    arabic: 'العَصْر',
    translit: 'Asr',
    name: { en: 'Afternoon Prayer', es: 'Oración de la Tarde', ar: 'صلاة العصر' },
    time: { en: 'Mid-afternoon until just before sunset', es: 'Media tarde hasta poco antes del ocaso', ar: 'من العصر حتى قُبيل الغروب' },
    blocks: [
      { type: 'fard', count: 4, recitation: 'silent' },
    ],
    rakatStructure: {
      en: 'Same structure as Dhuhr (4 fard rakats). Rakats 1–2: Fatiha + surah (silent). Short Tashahhud after Rakat 2. Rakats 3–4: Fatiha only. Full Tashahhud + Salawat → Tasleem.',
      es: 'Misma estructura que Dhuhr (4 fard). Raka\'as 1–2: Fatiha + sura (silencio). Tashahhud breve tras la 2ª. Raka\'as 3–4: solo Fatiha. Tashahhud completo + Salawat → Tasleem.',
      ar: 'نفس بنية الظهر (4 فرض). الركعتان 1-2: الفاتحة + سورة (سراً). التشهد الأول بعد الركعة 2. الركعتان 3-4: الفاتحة فقط. التشهد الأخير + الصلاة على النبي → التسليم.',
    },
    surahs: [
      { name: 'Al-Ikhlas', number: 112 },
      { name: 'Al-Asr', number: 103 },
      { name: 'Al-Ma\'un', number: 107 },
    ],
  },
  {
    id: 'maghrib',
    arabic: 'المَغْرِب',
    translit: 'Maghrib',
    name: { en: 'Sunset Prayer', es: 'Oración del Atardecer', ar: 'صلاة المغرب' },
    time: { en: 'Just after sunset', es: 'Justo después del ocaso', ar: 'بعد غروب الشمس' },
    blocks: [
      { type: 'fard', count: 3, recitation: 'mixed' },
      { type: 'sunnah', count: 2, recitation: 'silent' },
    ],
    rakatStructure: {
      en: 'Rakats 1–2: Fatiha + surah (aloud). Short Tashahhud after Rakat 2 → stand. Rakat 3: Fatiha only (silent). Full Tashahhud + Salawat → Tasleem.',
      es: 'Raka\'as 1–2: Fatiha + sura (en voz alta). Tashahhud breve tras la 2ª → ponerse de pie. Raka\'a 3: solo Fatiha (silencio). Tashahhud completo + Salawat → Tasleem.',
      ar: 'الركعتان 1-2: الفاتحة + سورة (جهراً). التشهد الأول بعد الركعة 2 → القيام. الركعة 3: الفاتحة فقط (سراً). التشهد الأخير + الصلاة على النبي → التسليم.',
    },
    surahs: [
      { name: 'Al-Ikhlas', number: 112 },
      { name: 'Al-Falaq', number: 113 },
      { name: 'An-Nas', number: 114 },
    ],
  },
  {
    id: 'isha',
    arabic: 'العِشاء',
    translit: 'Isha',
    name: { en: 'Night Prayer', es: 'Oración de la Noche', ar: 'صلاة العشاء' },
    time: { en: 'After twilight disappears', es: 'Tras desaparecer el crepúsculo', ar: 'بعد اختفاء الشفق' },
    blocks: [
      { type: 'fard', count: 4, recitation: 'mixed' },
      { type: 'sunnah', count: 2, recitation: 'silent' },
      { type: 'witr', count: 3, recitation: 'aloud' },
    ],
    rakatStructure: {
      en: 'Rakats 1–2: Fatiha + surah (aloud). Short Tashahhud after Rakat 2. Rakats 3–4: Fatiha only (silent). Full Tashahhud + Salawat → Tasleem. Then Witr: 3 rakats — after Rakat 2 short Tashahhud, Rakat 3 add Du\'a al-Qunut before Ruku.',
      es: 'Raka\'as 1–2: Fatiha + sura (en voz alta). Tashahhud breve tras la 2ª. Raka\'as 3–4: solo Fatiha (silencio). Tashahhud completo + Salawat → Tasleem. Después Witr: 3 raka\'as — tras la 2ª Tashahhud breve, en la 3ª añadir Du\'a al-Qunut antes del Ruku.',
      ar: 'الركعتان 1-2: الفاتحة + سورة (جهراً). التشهد الأول بعد الركعة 2. الركعتان 3-4: الفاتحة فقط (سراً). التشهد الأخير + الصلاة على النبي → التسليم. ثم الوتر: 3 ركعات — تشهد بعد الركعة 2، والركعة 3 تُضاف دعاء القنوت قبل الركوع.',
    },
    surahs: [
      { name: 'Al-Ikhlas', number: 112 },
      { name: 'Al-Falaq', number: 113 },
      { name: 'An-Nas', number: 114 },
      { name: 'Al-Kawthar', number: 108 },
    ],
  },
];

// Labels added with the redesign (kept apart from UI so the original table stays intact).
const EXTRA: Record<Lang, { allSteps: string; listen: string; stop: string; structure: string; whatToRecite: string; keyRule: string }> = {
  en: { allSteps: 'All steps', listen: 'Listen', stop: 'Stop', structure: 'Rak\'ah structure', whatToRecite: 'What to recite', keyRule: 'Key rule for 3–4 rak\'ah prayers' },
  es: { allSteps: 'Todos los pasos', listen: 'Escuchar', stop: 'Detener', structure: 'Estructura de raka\'as', whatToRecite: 'Qué recitar', keyRule: 'Regla clave para oraciones de 3–4 raka\'as' },
  ar: { allSteps: 'كل الخطوات', listen: 'استمع', stop: 'إيقاف', structure: 'بنية الركعات', whatToRecite: 'ماذا تقرأ', keyRule: 'قاعدة مهمة في صلوات 3-4 ركعات' },
  fr: { allSteps: 'Toutes les étapes', listen: 'Écouter', stop: 'Arrêter', structure: 'Structure des rak\'ahs', whatToRecite: 'Que réciter', keyRule: 'Règle clé pour les prières de 3–4 rak\'ahs' },
  de: { allSteps: 'Alle Schritte', listen: 'Anhören', stop: 'Stopp', structure: 'Aufbau der Rak\'ahs', whatToRecite: 'Was rezitieren', keyRule: 'Wichtige Regel für Gebete mit 3–4 Rak\'ahs' },
  tr: { allSteps: 'Tüm adımlar', listen: 'Dinle', stop: 'Durdur', structure: 'Rekat yapısı', whatToRecite: 'Ne okunur', keyRule: '3–4 rekatlık namazlar için temel kural' },
  pt: { allSteps: 'Todos os passos', listen: 'Ouvir', stop: 'Parar', structure: 'Estrutura das rak\'ahs', whatToRecite: 'O que recitar', keyRule: 'Regra-chave para orações de 3–4 rak\'ahs' },
};

// Man / woman figure choice and the note shown for the woman's figure.
const GENDER_UI: Record<Lang, { man: string; woman: string; label: string; note: string }> = {
  en: { man: 'Man', woman: 'Woman', label: 'Figure', note: 'A woman\'s prayer is the same as a man\'s. She covers her whole body except the face and hands, and in ruku and sujood it is recommended to keep the body more gathered. Wudu and ghusl are the same.' },
  es: { man: 'Hombre', woman: 'Mujer', label: 'Figura', note: 'La oración de la mujer es igual que la del hombre. Se cubre todo el cuerpo excepto la cara y las manos, y en el ruku y el sujud se recomienda mantener el cuerpo más recogido. El wudu y el ghusl son iguales.' },
  ar: { man: 'رجل', woman: 'امرأة', label: 'الشكل', note: 'صلاة المرأة كصلاة الرجل. تستر بدنها كله إلا الوجه والكفين، ويُستحب لها في الركوع والسجود أن تضمّ بدنها. والوضوء والغسل سواء.' },
  fr: { man: 'Homme', woman: 'Femme', label: 'Silhouette', note: 'La prière de la femme est la même que celle de l\'homme. Elle couvre tout son corps sauf le visage et les mains, et dans le rukū\' et le sujūd il est recommandé de garder le corps plus ramassé. Le woudou et le ghusl sont identiques.' },
  de: { man: 'Mann', woman: 'Frau', label: 'Figur', note: 'Das Gebet der Frau ist dasselbe wie das des Mannes. Sie bedeckt den ganzen Körper außer Gesicht und Händen, und im Ruku und Sujud wird empfohlen, den Körper enger zusammenzuhalten. Wudu und Ghusl sind gleich.' },
  tr: { man: 'Erkek', woman: 'Kadın', label: 'Figür', note: 'Kadının namazı erkeğinkiyle aynıdır. Yüzü ve elleri dışında bütün bedenini örter; rükû ve secdede bedenini daha toplu tutması tavsiye edilir. Abdest ve gusül aynıdır.' },
  pt: { man: 'Homem', woman: 'Mulher', label: 'Figura', note: 'A oração da mulher é igual à do homem. Ela cobre todo o corpo, exceto o rosto e as mãos, e no ruku e no sujud recomenda-se manter o corpo mais recolhido. O wudu e o ghusl são iguais.' },
};

const GENDER_KEY = 'learn_prayer_gender';

function readGender(): FigureGender {
  try {
    return localStorage.getItem(GENDER_KEY) === 'woman' ? 'woman' : 'man';
  } catch {
    return 'man';
  }
}

type TabId = 'salah' | 'wudu' | 'ghusl' | 'prayers';

interface Props { onClose: () => void; }

export function LearnPrayerScreen({ onClose }: Props) {
  // Locks page scroll and hides the bottom nav while this overlay is open.
  useScrollLock();
  const { settings } = useSettings();
  const lang = ((settings.language as Lang) in UI ? (settings.language as Lang) : 'en');
  const t = UI[lang];
  const x = EXTRA[lang];
  const isRTL = lang === 'ar';
  const rootRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<TabId>('salah');
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [speaking, setSpeaking] = useState(false);
  const [gender, setGenderState] = useState<FigureGender>(readGender);
  const g = GENDER_UI[lang];

  const setGender = (next: FigureGender) => {
    setGenderState(next);
    try { localStorage.setItem(GENDER_KEY, next); } catch { /* storage unavailable */ }
  };

  const isStepTab = tab !== 'prayers';
  const steps = tab === 'salah' ? SALAH : tab === 'wudu' ? WUDU : GHUSL;
  const step = isStepTab ? steps[i] : steps[0];
  const isLast = i === steps.length - 1;

  const stopAudio = () => { stopSpeaking(); setSpeaking(false); };
  useEffect(() => () => stopSpeaking(), []);

  const scrollTop = () => rootRef.current?.scrollTo({ top: 0, behavior: 'smooth' });

  const goTo = (next: number) => {
    if (next < 0 || next >= steps.length || next === i) return;
    stopAudio();
    setDir(next > i ? 1 : -1);
    setI(next);
    scrollTop();
  };

  const switchTab = (next: TabId) => {
    if (next === tab) return;
    stopAudio();
    setTab(next);
    setI(0);
    setDir(1);
  };

  const toggleListen = (text: string) => {
    if (speaking) { stopAudio(); return; }
    setSpeaking(true);
    void speakArabic(text, () => setSpeaking(false));
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'salah', label: t.tabSalah, icon: <BookOpen size={16} /> },
    { id: 'wudu', label: t.tabWudu, icon: <Hand size={16} /> },
    { id: 'ghusl', label: t.tabGhusl, icon: <Droplets size={16} /> },
    { id: 'prayers', label: t.tabPrayers, icon: <Sun size={16} /> },
  ];

  // Slide direction comes through AnimatePresence `custom`, so the exiting card
  // uses the latest direction. In RTL "forward" slides in from the left.
  const slide = (d: number) => (isRTL ? -d : d) * 40;
  const stepSlide = {
    enter: (d: number) => ({ opacity: 0, x: slide(d) }),
    center: { opacity: 1, x: 0 },
    exit: (d: number) => ({ opacity: 0, x: slide(-d) }),
  };

  return (
    <motion.div
      ref={rootRef}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.25 }}
      dir={isRTL ? 'rtl' : 'ltr'}
      className={`${ui.overlay} overscroll-contain flex flex-col`}
    >
      <ScreenHeader title={t.title} subtitle={t.subtitle} onBack={onClose} />

      <div className="flex-1 w-full max-w-md mx-auto px-4">
        {/* Segmented tabs */}
        <div role="tablist" className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-surface border border-line">
          {tabs.map((tb) => {
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                role="tab"
                aria-selected={active}
                onClick={() => switchTab(tb.id)}
                className={`relative min-h-[44px] rounded-xl flex items-center justify-center gap-1.5 text-[13px] font-semibold transition-colors ${
                  active ? 'text-white' : 'text-sage hover:text-fg'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="learn-tab-pill"
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-accent-bright via-accent to-accent-deep shadow-[0_6px_14px_-8px_rgba(127,37,132,0.7)]"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative flex items-center gap-1.5">
                  {tb.icon}
                  <span className="truncate">{tb.label}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* ── Step-based tabs (salah / wudu / ghusl) ── */}
        {isStepTab && (
          <div className="pt-4">
            {/* Man / woman figure */}
            <div className="flex items-center justify-between gap-3 px-1">
              <span className="text-[13px] text-sage">{g.label}</span>
              <div role="radiogroup" aria-label={g.label} className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface border border-line">
                {(['man', 'woman'] as const).map((opt) => {
                  const active = gender === opt;
                  return (
                    <button
                      key={opt}
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGender(opt)}
                      className={`min-h-[36px] px-3.5 rounded-lg text-[13px] font-semibold transition-colors ${
                        active ? 'bg-gold/10 text-gold' : 'text-sage hover:text-fg'
                      }`}
                    >
                      {g[opt]}
                    </button>
                  );
                })}
              </div>
            </div>
            {gender === 'woman' && (
              <p className="mt-2 flex gap-2 rounded-2xl bg-gold/[0.06] px-3 py-2.5 text-[13px] leading-relaxed text-fg/80">
                <Info size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden />
                <span>{g.note}</span>
              </p>
            )}

            {/* Progress */}
            <div className="mt-4 flex items-center justify-between px-1">
              <span className="text-[13px] text-sage tabular-nums">
                {t.step} {i + 1} {t.of} {steps.length}
              </span>
              <span className="text-[13px] text-gold font-semibold tabular-nums">
                {Math.round(((i + 1) / steps.length) * 100)}%
              </span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-gold/10 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-accent-bright to-accent"
                initial={false}
                animate={{ width: `${((i + 1) / steps.length) * 100}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>

            {/* Step card */}
            <div className="relative mt-4">
              <AnimatePresence mode="wait" initial={false} custom={dir}>
                <motion.article
                  key={`${tab}-${i}`}
                  custom={dir}
                  variants={stepSlide}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.25}
                  dragDirectionLock
                  onDragEnd={(_, info) => {
                    const forward = isRTL ? info.offset.x > 80 : info.offset.x < -80;
                    const back = isRTL ? info.offset.x < -80 : info.offset.x > 80;
                    if (forward) goTo(i + 1);
                    else if (back) goTo(i - 1);
                  }}
                  className={`${ui.card} p-5 touch-pan-y`}
                >
                  <div className="mx-auto w-44 h-48 p-3 rounded-3xl bg-gold/[0.06] text-gold">
                    <Figure kind={step.fig} gender={gender} />
                  </div>

                  <div className="mt-4 text-center">
                    <span className={`${ui.chip} inline-flex items-center h-7 px-3 text-[12px] font-semibold tabular-nums`}>
                      {t.step} {i + 1}
                    </span>
                    <h2 className="text-[21px] font-semibold text-fg leading-tight mt-2">{pick(step.title, lang)}</h2>
                    <p className="text-[16px] text-fg/80 leading-relaxed mt-2">{pick(step.instruction, lang)}</p>
                  </div>

                  {step.arabic && (
                    <div className="mt-5 rounded-2xl bg-canvas p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-gold">{t.say}</span>
                        {isSpeechSupported() && (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            onClick={() => toggleListen(step.arabic!)}
                            className={`min-h-[36px] px-3 rounded-full text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${
                              speaking ? 'bg-accent text-white' : 'bg-gold/10 text-gold'
                            }`}
                          >
                            {speaking ? <Square size={13} fill="currentColor" /> : <Volume2 size={15} />}
                            {speaking ? x.stop : x.listen}
                          </motion.button>
                        )}
                      </div>
                      <p dir="rtl" className="font-arabic text-[24px] leading-[2] text-fg text-center mt-3">
                        {step.arabic}
                      </p>
                      {step.translit && (
                        <p dir="ltr" className="text-[14px] text-sage italic leading-relaxed text-center mt-2">{step.translit}</p>
                      )}
                      {step.meaning && (
                        <div className="mt-3 pt-3 border-t border-line">
                          <p className="text-[13px] font-semibold text-gold">{t.meaning}</p>
                          <p className="text-[15px] text-fg/85 leading-relaxed mt-1">{pick(step.meaning, lang)}</p>
                        </div>
                      )}
                    </div>
                  )}
                </motion.article>
              </AnimatePresence>
            </div>

            {/* Step list */}
            <h3 className="text-[17px] font-semibold text-fg mt-7 mb-2 px-1">{x.allSteps}</h3>
            <ol className={`${ui.card} overflow-hidden divide-y divide-line`}>
              {steps.map((s, idx) => {
                const active = idx === i;
                const done = idx < i;
                return (
                  <li key={idx}>
                    <button
                      onClick={() => goTo(idx)}
                      aria-current={active ? 'step' : undefined}
                      className={`w-full min-h-[52px] px-4 py-2.5 flex items-center gap-3 text-start transition-colors ${
                        active ? 'bg-gold/[0.07]' : 'hover:bg-fg/[0.03]'
                      }`}
                    >
                      <span
                        className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-semibold tabular-nums transition-colors ${
                          active ? 'bg-accent text-white' : done ? 'bg-gold/10 text-gold' : 'bg-canvas text-sage'
                        }`}
                      >
                        {done ? <Check size={15} strokeWidth={2.5} /> : idx + 1}
                      </span>
                      <span className={`flex-1 min-w-0 text-[15px] leading-snug ${active ? 'text-fg font-semibold' : 'text-fg/85'}`}>
                        {pick(s.title, lang)}
                      </span>
                      <ChevronRight size={18} className="shrink-0 text-sage/60 rtl:rotate-180" />
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="h-6" />
          </div>
        )}

        {/* ── Daily prayers reference tab ── */}
        {tab === 'prayers' && (
          <motion.div
            key="prayers"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.05 } } }}
            className="flex flex-col gap-3 pt-4 pb-12"
          >
            {DAILY_PRAYERS.map((prayer) => (
              <motion.section
                key={prayer.id}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } }}
                className={`${ui.card} p-5`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[19px] font-semibold text-fg leading-tight">
                      {prayer.translit}
                      <span className="text-sage font-normal text-[15px]"> · {pick(prayer.name, lang)}</span>
                    </h3>
                    <p className="text-[13px] text-sage mt-1 flex items-center gap-1.5">
                      <Clock size={14} className="shrink-0" /> {pick(prayer.time, lang)}
                    </p>
                  </div>
                  <p dir="rtl" className="font-arabic text-[26px] leading-none text-gold shrink-0 pt-1">{prayer.arabic}</p>
                </div>

                {/* Rak'ah blocks */}
                <div className="flex flex-wrap gap-2 mt-4">
                  {prayer.blocks.map((b, bi) => (
                    <span
                      key={bi}
                      className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[13px] font-semibold ${
                        b.type === 'fard'
                          ? 'bg-accent text-white'
                          : b.type === 'witr'
                          ? 'border border-gold/40 text-gold'
                          : 'bg-gold/10 text-gold'
                      }`}
                    >
                      <span className="tabular-nums">{b.count}</span>
                      <span>{t[b.type]}</span>
                    </span>
                  ))}
                </div>

                {/* Recitation (aloud / silent) */}
                {prayer.blocks.filter((b) => b.type === 'fard').map((b, bi) => (
                  <p key={bi} className="text-[13px] text-sage mt-3 flex items-center gap-1.5">
                    {b.recitation === 'silent' ? <VolumeX size={15} className="shrink-0" /> : <Volume2 size={15} className="shrink-0" />}
                    {b.recitation === 'aloud'
                      ? `${t.fard}: ${t.aloud}`
                      : b.recitation === 'mixed'
                      ? `${t.fard}: ${t.aloud} (1–2) · ${t.silent} (3+)`
                      : `${t.fard}: ${t.silent}`}
                  </p>
                ))}

                {/* Structure */}
                <div className="mt-4 rounded-2xl bg-canvas p-4">
                  <p className="text-[13px] font-semibold text-gold">{x.structure}</p>
                  <p className="text-[14px] text-fg/85 leading-relaxed mt-1">{pick(prayer.rakatStructure, lang)}</p>
                </div>

                {/* What to recite */}
                <div className="mt-3">
                  <p className="text-[13px] font-semibold text-gold">{x.whatToRecite}</p>
                  <p className="text-[14px] text-fg/80 mt-1">{t.reciteAfterFatiha}</p>
                  <p className="text-[12px] text-sage mt-2">{t.shortSurahs}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {prayer.surahs.map((s) => (
                      <span key={s.name} className={`${ui.chip} h-7 px-2.5 inline-flex items-center text-[12px] font-medium`}>
                        <span className="tabular-nums me-1 opacity-70">{s.number}</span>
                        {s.name}
                      </span>
                    ))}
                  </div>
                </div>
              </motion.section>
            ))}

            {/* General recitation tip */}
            <motion.section
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.25 } } }}
              className="rounded-3xl bg-gold/[0.06] p-5"
            >
              <p className="text-[15px] font-semibold text-fg flex items-center gap-2">
                <Info size={18} className="text-gold shrink-0" />
                {x.keyRule}
              </p>
              <p className="text-[14px] text-fg/85 leading-relaxed mt-2">{t.onlyFatiha}</p>
              <p className="text-[14px] text-sage mt-2 leading-relaxed">
                {pick({ en: 'In Rakats 3 & 4 (Dhuhr/Asr/Isha) or Rakat 3 of Maghrib, recite Al-Fatiha only — no extra surah. The extra surah is only in Rakats 1 & 2.', es: 'En las raka\'as 3 y 4 (Dhuhr/Asr/Isha) o la raka\'a 3 del Maghrib, recita solo Al-Fatiha — sin sura adicional. La sura extra es solo en las raka\'as 1 y 2.', ar: 'في الركعتين 3 و4 (الظهر/العصر/العشاء) أو الركعة 3 من المغرب، اقرأ الفاتحة فقط دون سورة. السورة الإضافية في الركعتين 1 و2 فقط.' }, lang)}
              </p>
            </motion.section>
          </motion.div>
        )}
      </div>

      {/* ── Sticky bottom nav — only for step tabs ── */}
      {isStepTab && (
        <div className="sticky bottom-0 z-10 bg-gradient-to-t from-canvas via-canvas/95 to-canvas/0 pt-6 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3 max-w-md mx-auto">
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={() => goTo(i - 1)}
              disabled={i === 0}
              className="flex-1 h-12 rounded-2xl bg-surface border border-line text-[15px] font-semibold text-fg flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft size={18} className="rtl:rotate-180" /> {t.prev}
            </motion.button>
            {isLast ? (
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => goTo(0)}
                className="flex-1 h-12 rounded-2xl bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-[15px] font-semibold text-white flex items-center justify-center gap-1.5 shadow-[0_10px_22px_-12px_rgba(127,37,132,0.6)]"
              >
                <RotateCcw size={17} /> {t.start}
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.96 }}
                onClick={() => goTo(i + 1)}
                className="flex-1 h-12 rounded-2xl bg-gradient-to-br from-accent-bright via-accent to-accent-deep text-[15px] font-semibold text-white flex items-center justify-center gap-1.5 shadow-[0_10px_22px_-12px_rgba(127,37,132,0.6)]"
              >
                {t.next} <ChevronRight size={18} className="rtl:rotate-180" />
              </motion.button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
