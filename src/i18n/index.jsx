import { useEffect, useState } from "react";

export const LANGUAGE_STORAGE_KEY = "language";
export const LANGUAGE_CHANGE_EVENT = "language-change";

export const languageOptions = [
  { id: 1, value: "en", title: "English", default: true },
  { id: 2, value: "hi", title: "Hindi - हिन्दी" },
  { id: 3, value: "es", title: "Spanish - Español" },
  { id: 4, value: "fr", title: "French - Français" },
  { id: 5, value: "de", title: "German - Deutsch" },
  { id: 6, value: "pt", title: "Portuguese - Português" },
  { id: 7, value: "it", title: "Italian - Italiano" },
  { id: 8, value: "tr", title: "Turkish - Türkçe" },
  { id: 9, value: "ta", title: "Tamil - தமிழ்" },
  { id: 10, value: "te", title: "Telugu - తెలుగు" },
  { id: 11, value: "bn", title: "Bengali - বাংলা" },
  { id: 12, value: "ja", title: "Japanese - 日本語" },
  { id: 13, value: "ko", title: "Korean - 한국어" },
  { id: 14, value: "zh-CN", title: "Chinese Simplified - 简体中文" },
  { id: 15, value: "ar", title: "Arabic - العربية" },
];

const translations = {
  en: {
    today: "Today",
    fullCalendar: "Full calendar",
    settings: "Settings",
    settingsSubtitle: "Tailor your calendar experience with ease.",
    appearance: "Appearance",
    integrations: "Integrations",
    search: "Search",
    sortByTime: "Sort by time",
    meetings: "Meetings",
    holidays: "Holidays",
    noMeetings: "No meetings for this day",
    noMeetingsDescription: "Click on the button below to see the upcoming meetings.",
    loginDescription: "Sign in to access your calendar right from this browser extension!",
    signingIn: "Signing in...",
    signInWithGoogle: "Sign in with Google",
    interfaceTheme: "Interface theme",
    interfaceThemeDescription: "Customise your calendar theme",
    system: "system",
    light: "light",
    dark: "dark",
    accentColor: "Accent color",
    accentColorDescription: "Select your calendar accent color",
    scrollEventList: "Scroll event list",
    scrollEventListDescription: "Auto scroll event with current time",
    timeFormat: "Time format",
    timeFormatDescription: "Choose how to display the time",
    systemDefault: "System default",
    twelveHourTime: "12-Hour Time (AM/PM)",
    twentyFourHourTime: "24-Hour Time",
    preview: "Preview",
    showCurrentTime: "Show current time",
    showCurrentTimeDescription: "Display a live clock next to Today",
    language: "Language",
    languageDescription: "Select the language of the calendar",
    integrationsDescription: "The various integrations available to your calendar",
    googleSyncDescription: "Sync calendar data between App and Google",
    outlookSyncDescription: "Sync calendar data between App and Outlook",
    showEventDetail: "Show Event Detail",
    deleteEvent: "Delete Event",
    deleteRecurringEvent: "Delete recurring event",
    deleteEventDescription: "Are you certain you want to delete event? This action is irreversible.",
    thisEvent: "This event",
    thisAndFollowingEvents: "This and following events",
    allEvents: "All events",
    cancel: "Cancel",
    joinMeeting: "Join Meeting",
    attendee: "attendee",
    confirmed: "confirmed",
    before: "before",
    calendar: "Calendar",
    duration: "Duration",
    description: "Description",
    attendees: "Attendees",
    attachments: "Attachments",
    seeMore: "See more",
    joinByPhone: "Join by phone",
    location: "Location",
    by: "by",
    noTitle: "(No title)",
    online: "Online",
    noInternet: "No internet",
    onlineNow: "You're online now",
    checkInternet: "Check your internet connection",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    previousDate: "Previous date",
    nextDate: "Next date",
  },
  hi: {
    today: "आज", fullCalendar: "पूरा कैलेंडर", settings: "सेटिंग्स", settingsSubtitle: "अपने कैलेंडर अनुभव को आसानी से अनुकूलित करें.", appearance: "दिखावट", integrations: "इंटीग्रेशन", search: "खोजें", sortByTime: "समय के अनुसार क्रमबद्ध करें", meetings: "मीटिंग्स", holidays: "छुट्टियां", noMeetings: "इस दिन कोई मीटिंग नहीं", noMeetingsDescription: "आने वाली मीटिंग्स देखने के लिए नीचे दिए गए बटन पर क्लिक करें.", loginDescription: "इस ब्राउज़र एक्सटेंशन से अपना कैलेंडर देखने के लिए साइन इन करें!", signingIn: "साइन इन हो रहा है...", signInWithGoogle: "Google से साइन इन करें", interfaceTheme: "इंटरफेस थीम", interfaceThemeDescription: "अपनी कैलेंडर थीम बदलें", system: "सिस्टम", light: "लाइट", dark: "डार्क", accentColor: "एक्सेंट रंग", accentColorDescription: "अपना कैलेंडर एक्सेंट रंग चुनें", scrollEventList: "इवेंट सूची स्क्रॉल करें", scrollEventListDescription: "वर्तमान समय के साथ इवेंट ऑटो स्क्रॉल करें", timeFormat: "समय प्रारूप", timeFormatDescription: "समय कैसे दिखाना है चुनें", systemDefault: "सिस्टम डिफ़ॉल्ट", twelveHourTime: "12-घंटे का समय (AM/PM)", twentyFourHourTime: "24-घंटे का समय", preview: "पूर्वावलोकन", showCurrentTime: "वर्तमान समय दिखाएं", showCurrentTimeDescription: "Today के पास लाइव घड़ी दिखाएं", language: "भाषा", languageDescription: "कैलेंडर की भाषा चुनें", integrationsDescription: "आपके कैलेंडर के लिए उपलब्ध इंटीग्रेशन", googleSyncDescription: "ऐप और Google के बीच कैलेंडर डेटा सिंक करें", outlookSyncDescription: "ऐप और Outlook के बीच कैलेंडर डेटा सिंक करें", showEventDetail: "इवेंट विवरण दिखाएं", deleteEvent: "इवेंट हटाएं", deleteRecurringEvent: "दोहराया जाने वाला इवेंट हटाएं", deleteEventDescription: "क्या आप निश्चित हैं कि आप इवेंट हटाना चाहते हैं? यह कार्रवाई वापस नहीं होगी.", thisEvent: "यह इवेंट", thisAndFollowingEvents: "यह और आगे के इवेंट", allEvents: "सभी इवेंट", cancel: "रद्द करें", joinMeeting: "मीटिंग में शामिल हों", attendee: "सहभागी", confirmed: "पुष्टि", before: "पहले", calendar: "कैलेंडर", duration: "अवधि", description: "विवरण", attendees: "सहभागी", attachments: "अटैचमेंट", seeMore: "और देखें", joinByPhone: "फोन से शामिल हों", location: "स्थान", by: "द्वारा", noTitle: "(कोई शीर्षक नहीं)", online: "ऑनलाइन", noInternet: "इंटरनेट नहीं", onlineNow: "अब आप ऑनलाइन हैं", checkInternet: "अपना इंटरनेट कनेक्शन जांचें", previousMonth: "पिछला महीना", nextMonth: "अगला महीना", previousDate: "पिछली तारीख", nextDate: "अगली तारीख",
  },
  es: {
    today: "Hoy", fullCalendar: "Calendario completo", settings: "Ajustes", settingsSubtitle: "Personaliza tu calendario fácilmente.", appearance: "Apariencia", integrations: "Integraciones", search: "Buscar", sortByTime: "Ordenar por hora", meetings: "Reuniones", holidays: "Festivos", noMeetings: "No hay reuniones este día", noMeetingsDescription: "Haz clic en el botón de abajo para ver las próximas reuniones.", loginDescription: "Inicia sesión para acceder a tu calendario desde esta extensión.", signingIn: "Iniciando sesión...", signInWithGoogle: "Iniciar sesión con Google", interfaceTheme: "Tema de interfaz", interfaceThemeDescription: "Personaliza el tema del calendario", system: "sistema", light: "claro", dark: "oscuro", accentColor: "Color de acento", accentColorDescription: "Selecciona el color de acento", scrollEventList: "Desplazar lista de eventos", scrollEventListDescription: "Desplazar automáticamente según la hora actual", timeFormat: "Formato de hora", timeFormatDescription: "Elige cómo mostrar la hora", systemDefault: "Predeterminado del sistema", twelveHourTime: "Hora de 12 (AM/PM)", twentyFourHourTime: "Hora de 24", preview: "Vista previa", showCurrentTime: "Mostrar hora actual", showCurrentTimeDescription: "Muestra un reloj en vivo junto a Today", language: "Idioma", languageDescription: "Selecciona el idioma del calendario", integrationsDescription: "Integraciones disponibles para tu calendario", googleSyncDescription: "Sincroniza datos entre la app y Google", outlookSyncDescription: "Sincroniza datos entre la app y Outlook", showEventDetail: "Ver detalle del evento", deleteEvent: "Eliminar evento", deleteRecurringEvent: "Eliminar evento recurrente", deleteEventDescription: "¿Seguro que quieres eliminar el evento? Esta acción no se puede deshacer.", thisEvent: "Este evento", thisAndFollowingEvents: "Este y los siguientes eventos", allEvents: "Todos los eventos", cancel: "Cancelar", joinMeeting: "Unirse a la reunión", attendee: "asistente", confirmed: "confirmados", before: "antes", calendar: "Calendario", duration: "Duración", description: "Descripción", attendees: "Asistentes", attachments: "Archivos adjuntos", seeMore: "Ver más", joinByPhone: "Unirse por teléfono", location: "Ubicación", by: "por", noTitle: "(Sin título)", online: "En línea", noInternet: "Sin internet", onlineNow: "Ya estás en línea", checkInternet: "Comprueba tu conexión", previousMonth: "Mes anterior", nextMonth: "Mes siguiente", previousDate: "Fecha anterior", nextDate: "Fecha siguiente",
  },
  fr: {
    today: "Aujourd'hui", fullCalendar: "Calendrier complet", settings: "Paramètres", settingsSubtitle: "Personnalisez facilement votre calendrier.", appearance: "Apparence", integrations: "Intégrations", search: "Rechercher", sortByTime: "Trier par heure", meetings: "Réunions", holidays: "Jours fériés", noMeetings: "Aucune réunion ce jour", noMeetingsDescription: "Cliquez sur le bouton ci-dessous pour voir les prochaines réunions.", loginDescription: "Connectez-vous pour accéder à votre calendrier depuis cette extension.", signingIn: "Connexion...", signInWithGoogle: "Se connecter avec Google", interfaceTheme: "Thème de l'interface", interfaceThemeDescription: "Personnalisez le thème du calendrier", system: "système", light: "clair", dark: "sombre", accentColor: "Couleur d'accent", accentColorDescription: "Sélectionnez la couleur d'accent", scrollEventList: "Faire défiler la liste", scrollEventListDescription: "Défilement automatique selon l'heure actuelle", timeFormat: "Format de l'heure", timeFormatDescription: "Choisissez comment afficher l'heure", systemDefault: "Par défaut du système", twelveHourTime: "Heure sur 12 (AM/PM)", twentyFourHourTime: "Heure sur 24", preview: "Aperçu", showCurrentTime: "Afficher l'heure actuelle", showCurrentTimeDescription: "Afficher une horloge en direct à côté de Today", language: "Langue", languageDescription: "Sélectionnez la langue du calendrier", integrationsDescription: "Les intégrations disponibles pour votre calendrier", googleSyncDescription: "Synchroniser les données entre l'app et Google", outlookSyncDescription: "Synchroniser les données entre l'app et Outlook", showEventDetail: "Afficher le détail", deleteEvent: "Supprimer l'événement", deleteRecurringEvent: "Supprimer l'événement récurrent", deleteEventDescription: "Voulez-vous vraiment supprimer cet événement ? Cette action est irréversible.", thisEvent: "Cet événement", thisAndFollowingEvents: "Cet événement et les suivants", allEvents: "Tous les événements", cancel: "Annuler", joinMeeting: "Rejoindre la réunion", attendee: "participant", confirmed: "confirmés", before: "avant", calendar: "Calendrier", duration: "Durée", description: "Description", attendees: "Participants", attachments: "Pièces jointes", seeMore: "Voir plus", joinByPhone: "Rejoindre par téléphone", location: "Lieu", by: "par", noTitle: "(Sans titre)", online: "En ligne", noInternet: "Pas d'internet", onlineNow: "Vous êtes en ligne", checkInternet: "Vérifiez votre connexion", previousMonth: "Mois précédent", nextMonth: "Mois suivant", previousDate: "Date précédente", nextDate: "Date suivante",
  },
  de: {
    today: "Heute", fullCalendar: "Vollständiger Kalender", settings: "Einstellungen", settingsSubtitle: "Passen Sie Ihren Kalender einfach an.", appearance: "Darstellung", integrations: "Integrationen", search: "Suchen", sortByTime: "Nach Zeit sortieren", meetings: "Meetings", holidays: "Feiertage", noMeetings: "Keine Meetings an diesem Tag", noMeetingsDescription: "Klicken Sie unten, um kommende Meetings zu sehen.", loginDescription: "Melden Sie sich an, um Ihren Kalender in dieser Erweiterung zu nutzen.", signingIn: "Anmeldung...", signInWithGoogle: "Mit Google anmelden", interfaceTheme: "Oberflächendesign", interfaceThemeDescription: "Kalenderdesign anpassen", system: "System", light: "hell", dark: "dunkel", accentColor: "Akzentfarbe", accentColorDescription: "Akzentfarbe auswählen", scrollEventList: "Eventliste scrollen", scrollEventListDescription: "Automatisch zur aktuellen Zeit scrollen", timeFormat: "Zeitformat", timeFormatDescription: "Wählen Sie, wie die Zeit angezeigt wird", systemDefault: "Systemstandard", twelveHourTime: "12-Stunden-Zeit (AM/PM)", twentyFourHourTime: "24-Stunden-Zeit", preview: "Vorschau", showCurrentTime: "Aktuelle Uhrzeit anzeigen", showCurrentTimeDescription: "Live-Uhr neben Today anzeigen", language: "Sprache", languageDescription: "Kalendersprache auswählen", integrationsDescription: "Verfügbare Integrationen für Ihren Kalender", googleSyncDescription: "Kalenderdaten zwischen App und Google synchronisieren", outlookSyncDescription: "Kalenderdaten zwischen App und Outlook synchronisieren", showEventDetail: "Eventdetails anzeigen", deleteEvent: "Event löschen", deleteRecurringEvent: "Wiederkehrendes Event löschen", deleteEventDescription: "Möchten Sie dieses Event wirklich löschen? Diese Aktion ist endgültig.", thisEvent: "Dieses Event", thisAndFollowingEvents: "Dieses und folgende Events", allEvents: "Alle Events", cancel: "Abbrechen", joinMeeting: "Meeting beitreten", attendee: "Teilnehmer", confirmed: "bestätigt", before: "vorher", calendar: "Kalender", duration: "Dauer", description: "Beschreibung", attendees: "Teilnehmer", attachments: "Anhänge", seeMore: "Mehr anzeigen", joinByPhone: "Per Telefon beitreten", location: "Ort", by: "von", noTitle: "(Kein Titel)", online: "Online", noInternet: "Kein Internet", onlineNow: "Sie sind jetzt online", checkInternet: "Prüfen Sie Ihre Verbindung", previousMonth: "Vorheriger Monat", nextMonth: "Nächster Monat", previousDate: "Vorheriges Datum", nextDate: "Nächstes Datum",
  },
};

translations.pt = { ...translations.es, today: "Hoje", settings: "Configurações", appearance: "Aparência", integrations: "Integrações", search: "Pesquisar", meetings: "Reuniões", holidays: "Feriados", language: "Idioma", signInWithGoogle: "Entrar com Google", joinMeeting: "Entrar na reunião", cancel: "Cancelar" };
translations.it = { ...translations.es, today: "Oggi", settings: "Impostazioni", appearance: "Aspetto", integrations: "Integrazioni", search: "Cerca", meetings: "Riunioni", holidays: "Festività", language: "Lingua", signInWithGoogle: "Accedi con Google", joinMeeting: "Partecipa alla riunione", cancel: "Annulla" };
translations.tr = { ...translations.en, today: "Bugün", settings: "Ayarlar", appearance: "Görünüm", integrations: "Entegrasyonlar", search: "Ara", meetings: "Toplantılar", holidays: "Tatiller", language: "Dil", signInWithGoogle: "Google ile oturum aç", joinMeeting: "Toplantıya katıl", cancel: "İptal" };
translations.ta = { ...translations.en, today: "இன்று", settings: "அமைப்புகள்", appearance: "தோற்றம்", integrations: "ஒருங்கிணைப்புகள்", search: "தேடு", meetings: "கூட்டங்கள்", holidays: "விடுமுறைகள்", language: "மொழி", signInWithGoogle: "Google மூலம் உள்நுழைக", joinMeeting: "கூட்டத்தில் சேரவும்", cancel: "ரத்து" };
translations.te = { ...translations.en, today: "ఈ రోజు", settings: "సెట్టింగులు", appearance: "రూపం", integrations: "ఇంటిగ్రేషన్లు", search: "వెతకండి", meetings: "మీటింగులు", holidays: "సెలవులు", language: "భాష", signInWithGoogle: "Googleతో సైన్ ఇన్ చేయండి", joinMeeting: "మీటింగ్‌లో చేరండి", cancel: "రద్దు" };
translations.bn = { ...translations.en, today: "আজ", settings: "সেটিংস", appearance: "চেহারা", integrations: "ইন্টিগ্রেশন", search: "অনুসন্ধান", meetings: "মিটিং", holidays: "ছুটি", language: "ভাষা", signInWithGoogle: "Google দিয়ে সাইন ইন করুন", joinMeeting: "মিটিংয়ে যোগ দিন", cancel: "বাতিল" };
translations.ja = { ...translations.en, today: "今日", settings: "設定", appearance: "外観", integrations: "連携", search: "検索", meetings: "会議", holidays: "祝日", language: "言語", signInWithGoogle: "Googleでログイン", joinMeeting: "会議に参加", cancel: "キャンセル" };
translations.ko = { ...translations.en, today: "오늘", settings: "설정", appearance: "모양", integrations: "연동", search: "검색", meetings: "회의", holidays: "공휴일", language: "언어", signInWithGoogle: "Google로 로그인", joinMeeting: "회의 참여", cancel: "취소" };
translations["zh-CN"] = { ...translations.en, today: "今天", settings: "设置", appearance: "外观", integrations: "集成", search: "搜索", meetings: "会议", holidays: "节假日", language: "语言", signInWithGoogle: "使用 Google 登录", joinMeeting: "加入会议", cancel: "取消" };
translations.ar = { ...translations.en, today: "اليوم", settings: "الإعدادات", appearance: "المظهر", integrations: "عمليات التكامل", search: "بحث", meetings: "الاجتماعات", holidays: "العطلات", language: "اللغة", signInWithGoogle: "تسجيل الدخول باستخدام Google", joinMeeting: "الانضمام إلى الاجتماع", cancel: "إلغاء" };

export const getCurrentLanguage = () => {
  const storedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  const isSupported = languageOptions.some(({ value }) => value === storedLanguage);

  return isSupported ? storedLanguage : "en";
};

export const translate = (language, key) => {
  return translations[language]?.[key] || translations.en[key] || key;
};

export const useTranslation = () => {
  const [language, setLanguage] = useState(getCurrentLanguage);

  useEffect(() => {
    const handleLanguageChange = (event) => {
      setLanguage(event.detail || getCurrentLanguage());
    };

    window.addEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);

    return () => {
      window.removeEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);
    };
  }, []);

  return {
    language,
    t: (key) => translate(language, key),
  };
};
