// Landing page copy. Spanish and English; other device languages get English.

export type LandingLang = 'es' | 'en';

export function landingLang(): LandingLang {
  try {
    const saved = JSON.parse(localStorage.getItem('app_reminder_settings') || 'null');
    if (saved?.language === 'es') return 'es';
    if (saved?.language) return 'en';
  } catch {}
  return (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
}

export const COPY = {
  es: {
    nav: { features: 'Funciones', audience: 'Para quién', faq: 'Preguntas', open: 'Abrir la app' },
    hero: {
      line1: 'Reza a tiempo,',
      line2: 'aprende cada día',
      sub: 'Horarios del rezo exactos, el Corán completo, la Qibla y guías para aprender a rezar. Gratis, sin anuncios y sin cuentas — para quien empieza y para quien lleva toda la vida.',
      primary: 'Abrir Al Nour',
      secondary: 'Cómo instalarla',
    },
    strip: ['Horarios del rezo', 'Corán completo', 'Brújula Qibla', 'Tasbih y dhikr', 'Aprende a rezar'],
    steps: {
      title: 'Empieza en tres pasos',
      items: [
        ['Abre Al Nour', 'En el navegador, o instálala en tu pantalla de inicio como una app más.'],
        ['Permite tu ubicación', 'Así calculamos los horarios exactos de tu ciudad, sin que tengas que buscar nada.'],
        ['Activa los avisos', 'Te avisamos con el adhan a la hora de cada oración, aunque la app esté cerrada.'],
      ],
    },
    purpose: {
      title: 'Nuestro propósito',
      p1: 'Al Nour nace para acompañar la oración de cada día sin complicaciones: abrir el móvil y saber cuándo rezar, hacia dónde y qué recitar.',
      p2: 'Queremos que aprender sea fácil para quien acaba de llegar al Islam y que el día a día sea más sencillo para quien reza desde siempre. Todo es gratuito y funciona sin conexión.',
      more: 'Preguntas frecuentes',
      chip: 'Así se ve la app',
    },
    audience: {
      title: 'Para cada momento',
      items: [
        ['Nuevo en el Islam', 'Aprende a rezar, el wudu y el ghusl paso a paso.'],
        ['Rezo diario', 'Horarios exactos, avisos del adhan y la Qibla.'],
        ['El Corán', 'Lee, escucha y entiende palabra por palabra.'],
        ['Dhikr y duas', 'Tasbih, adhkar de mañana y tarde y 61 duas.'],
      ],
    },
    features: {
      title: 'Todo lo que necesitas',
      items: [
        ['Horarios exactos', 'Por tu ubicación GPS y el método de tu mezquita.'],
        ['Avisos del adhan', 'Notificaciones aunque la app esté cerrada.'],
        ['Qibla precisa', 'Rumbo de círculo máximo con corrección magnética.'],
        ['Mezquitas cercanas', 'Las más próximas, con ruta en tu mapa.'],
        ['Corán con audio', '8 recitadores y descarga para escuchar sin red.'],
        ['Palabra por palabra', 'Cada palabra resaltada mientras se recita.'],
        ['Tasbih', '15 dhikr de la Sunnah y los tuyos propios.'],
        ['Calendario Hijri', 'Umm al-Qura, ayunos recomendados y fechas clave.'],
        ['Sin conexión', 'Instálala y úsala sin internet.'],
      ],
    },
    faq: {
      title: 'Preguntas frecuentes',
      items: [
        ['¿Es gratis?', 'Sí. Todas las funciones son gratuitas, sin anuncios y sin versión de pago.'],
        ['¿Tengo que crear una cuenta?', 'No. Tus ajustes se guardan solo en tu dispositivo.'],
        ['¿Qué método de cálculo uso?', 'Elige el de tu mezquita o tu país en Ajustes (21 métodos sunníes). Si no lo sabes, el predeterminado funciona bien en la mayoría de lugares.'],
        ['¿Funciona sin internet?', 'Sí. Una vez abierta, los horarios del mes, el Corán descargado y las guías funcionan sin conexión.'],
        ['¿Cómo la instalo en el móvil?', 'En iPhone: abre la web en Safari, pulsa Compartir y "Añadir a pantalla de inicio". En Android: abre el menú de Chrome y pulsa "Instalar aplicación".'],
      ],
    },
    cta: { title: 'Empieza hoy. Es gratis.', sub: 'Ábrela en tu navegador o instálala en tu móvil en segundos.', button: 'Abrir Al Nour' },
    footer: 'Sin anuncios · sin cuentas · sin analíticas',
  },
  en: {
    nav: { features: 'Features', audience: 'Who it’s for', faq: 'FAQ', open: 'Open the app' },
    hero: {
      line1: 'Pray on time,',
      line2: 'learn every day',
      sub: 'Accurate prayer times, the full Quran, the Qibla and step-by-step guides to learn to pray. Free, no ads, no accounts — for new Muslims and lifelong ones.',
      primary: 'Open Al Nour',
      secondary: 'How to install',
    },
    strip: ['Prayer times', 'Full Quran', 'Qibla compass', 'Tasbih & dhikr', 'Learn to pray'],
    steps: {
      title: 'Get started in three steps',
      items: [
        ['Open Al Nour', 'In your browser, or install it on your home screen like any other app.'],
        ['Allow your location', 'So we can calculate the exact prayer times for your city — nothing to look up.'],
        ['Turn on alerts', 'We play the adhan at each prayer time, even when the app is closed.'],
      ],
    },
    purpose: {
      title: 'Our purpose',
      p1: 'Al Nour exists to support your daily prayer without complications: open your phone and know when to pray, which way, and what to recite.',
      p2: 'We want learning to be easy for those new to Islam, and daily life simpler for those who have always prayed. Everything is free and works offline.',
      more: 'Read the FAQ',
      chip: 'This is the app',
    },
    audience: {
      title: 'For every moment',
      items: [
        ['New to Islam', 'Learn salah, wudu and ghusl step by step.'],
        ['Daily prayer', 'Accurate times, adhan alerts and the Qibla.'],
        ['The Quran', 'Read, listen and understand word by word.'],
        ['Dhikr & duas', 'Tasbih, morning and evening adhkar, 61 duas.'],
      ],
    },
    features: {
      title: 'Everything you need',
      items: [
        ['Accurate times', 'From your GPS location and your mosque’s method.'],
        ['Adhan alerts', 'Notifications even when the app is closed.'],
        ['Precise Qibla', 'Great-circle bearing with magnetic correction.'],
        ['Nearby mosques', 'The closest ones, with directions in your maps.'],
        ['Quran with audio', '8 reciters, download to listen offline.'],
        ['Word by word', 'Each word highlighted as it is recited.'],
        ['Tasbih', '15 dhikr from the Sunnah plus your own.'],
        ['Hijri calendar', 'Umm al-Qura, recommended fasts and key dates.'],
        ['Works offline', 'Install it and use it without internet.'],
      ],
    },
    faq: {
      title: 'Frequently asked questions',
      items: [
        ['Is it free?', 'Yes. Every feature is free, with no ads and no paid tier.'],
        ['Do I need an account?', 'No. Your settings are stored only on your device.'],
        ['Which calculation method should I use?', 'Pick your mosque’s or your country’s in Settings (21 Sunni methods). If unsure, the default works well in most places.'],
        ['Does it work offline?', 'Yes. Once opened, the month’s times, downloaded Quran audio and the guides work without a connection.'],
        ['How do I install it on my phone?', 'iPhone: open the site in Safari, tap Share, then "Add to Home Screen". Android: open Chrome’s menu and tap "Install app".'],
      ],
    },
    cta: { title: 'Start today. It’s free.', sub: 'Open it in your browser or install it on your phone in seconds.', button: 'Open Al Nour' },
    footer: 'No ads · no accounts · no analytics',
  },
} as const;
