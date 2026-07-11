import { useEffect, useState } from "react";

import ar from "./locales/ar";
import bn from "./locales/bn";
import ja from "./locales/ja";
import ko from "./locales/ko";
import ta from "./locales/ta";
import te from "./locales/te";
import tr from "./locales/tr";
import zhCN from "./locales/zh-CN";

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
    signInWithOutlook: "Sign in with Outlook",
    interfaceTheme: "Interface theme",
    interfaceThemeDescription: "Customise your calendar theme",
    system: "system",
    light: "light",
    dark: "dark",
    accentColor: "Accent color",
    accentColorDescription: "Select your calendar accent color",
    scrollEventList: "Scroll event list",
    scrollEventListDescription: "Auto scroll event with current time",
    expandMultipleEvents: "Expand multiple events",
    expandMultipleEventsDescription: "Keep several events expanded at once instead of collapsing others",
    timeFormat: "Time format",
    timeFormatDescription: "Choose how to display the time",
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
    account: "Account",
    connectedWithGoogle: "Connected with Google",
    connectedWithOutlook: "Connected with Outlook",
    lastSynced: "Last synced",
    syncNow: "Sync Now",
    syncing: "Syncing...",
    never: "never",
    justNow: "just now",
    minuteAgo: "minute ago",
    minutesAgo: "minutes ago",
    hourAgo: "hour ago",
    hoursAgo: "hours ago",
    dayAgo: "day ago",
    daysAgo: "days ago",
    syncStatus: "Sync Status",
    connectedCalendars: "Connected Calendars",
    primaryCalendar: "Primary Calendar",
    loadingCalendars: "Loading calendars...",
    noCalendarsFound: "No calendars found",
    disconnecting: "Disconnecting...",
    disconnectGoogleAccount: "Disconnect Google Account",
    disconnectOutlookAccount: "Disconnect Outlook Account",
    dataSecurityNote: "Your events and data are secure and never shared with anyone.",
    showEventDetail: "Show Event Detail",
    deleteEvent: "Delete Event",
    deleteRecurringEvent: "Delete recurring event",
    deleteEventDescription: "Are you certain you want to delete event? This action is irreversible.",
    thisEvent: "This event",
    thisAndFollowingEvents: "This and following events",
    allEvents: "All events",
    cancel: "Cancel",
    now: "Now",
    endsIn: "Ends in",
    startsIn: "Starts in",
    join: "Join",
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
    seeAll: "See all",
    more: "More",
    moreAttachments: "more attachments",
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
    rsvpPrompt: "Are you going to attend?",
    rsvpYes: "Yes",
    rsvpNo: "No",
    allTimesLocal: "All times are shown in your local time",
    organizer: "Organizer",
    you: "You",
    cancelled: "Cancelled",
    tentative: "Tentative",
    liveNow: "Live now",
    started: "Started",
    ago: "ago",
    ended: "Ended",
    at: "at",
    edit: "Edit",
    copyLink: "Copy Link",
    linkCopied: "Copied!",
    openCalendar: "Open Calendar",
    reminder: "Reminder",
    noReminder: "No reminder set",
    openInMaps: "Open in Maps",
    timeZone: "Time zone",
    viewFullCalendar: "View full calendar",
    settingThingsUp: "Setting things up...",
    checkingSignInStatus: "Checking your sign-in status",
  },
  hi: {
    today: "आज", fullCalendar: "पूरा कैलेंडर", settings: "सेटिंग्स", settingsSubtitle: "अपने कैलेंडर अनुभव को आसानी से अनुकूलित करें.", appearance: "दिखावट", integrations: "इंटीग्रेशन", search: "खोजें", sortByTime: "समय के अनुसार क्रमबद्ध करें", meetings: "मीटिंग्स", holidays: "छुट्टियां", noMeetings: "इस दिन कोई मीटिंग नहीं", noMeetingsDescription: "आने वाली मीटिंग्स देखने के लिए नीचे दिए गए बटन पर क्लिक करें.", loginDescription: "इस ब्राउज़र एक्सटेंशन से अपना कैलेंडर देखने के लिए साइन इन करें!", signingIn: "साइन इन हो रहा है...", signInWithGoogle: "Google से साइन इन करें", signInWithOutlook: "Outlook से साइन इन करें", interfaceTheme: "इंटरफेस थीम", interfaceThemeDescription: "अपनी कैलेंडर थीम बदलें", system: "सिस्टम", light: "लाइट", dark: "डार्क", accentColor: "एक्सेंट रंग", accentColorDescription: "अपना कैलेंडर एक्सेंट रंग चुनें", scrollEventList: "इवेंट सूची स्क्रॉल करें", scrollEventListDescription: "वर्तमान समय के साथ इवेंट ऑटो स्क्रॉल करें", expandMultipleEvents: "कई इवेंट खोलें", expandMultipleEventsDescription: "अन्य इवेंट बंद किए बिना एक साथ कई इवेंट खुले रखें", timeFormat: "समय प्रारूप", timeFormatDescription: "समय कैसे दिखाना है चुनें", twelveHourTime: "12-घंटे का समय (AM/PM)", twentyFourHourTime: "24-घंटे का समय", preview: "पूर्वावलोकन", showCurrentTime: "वर्तमान समय दिखाएं", showCurrentTimeDescription: "Today के पास लाइव घड़ी दिखाएं", language: "भाषा", languageDescription: "कैलेंडर की भाषा चुनें", integrationsDescription: "आपके कैलेंडर के लिए उपलब्ध इंटीग्रेशन", googleSyncDescription: "ऐप और Google के बीच कैलेंडर डेटा सिंक करें", outlookSyncDescription: "ऐप और Outlook के बीच कैलेंडर डेटा सिंक करें", account: "खाता", connectedWithGoogle: "Google से जुड़ा हुआ", connectedWithOutlook: "Outlook से जुड़ा हुआ", lastSynced: "अंतिम सिंक", syncNow: "अभी सिंक करें", syncing: "सिंक हो रहा है...", never: "कभी नहीं", justNow: "अभी अभी", minuteAgo: "मिनट पहले", minutesAgo: "मिनट पहले", hourAgo: "घंटा पहले", hoursAgo: "घंटे पहले", dayAgo: "दिन पहले", daysAgo: "दिन पहले", syncStatus: "सिंक स्थिति", connectedCalendars: "जुड़े हुए कैलेंडर", primaryCalendar: "प्राथमिक कैलेंडर", loadingCalendars: "कैलेंडर लोड हो रहे हैं...", noCalendarsFound: "कोई कैलेंडर नहीं मिला", disconnecting: "डिस्कनेक्ट हो रहा है...", disconnectGoogleAccount: "Google खाता डिस्कनेक्ट करें", disconnectOutlookAccount: "Outlook खाता डिस्कनेक्ट करें", dataSecurityNote: "आपकी घटनाएं और डेटा सुरक्षित हैं और कभी किसी के साथ साझा नहीं किए जाते.", showEventDetail: "इवेंट विवरण दिखाएं", deleteEvent: "इवेंट हटाएं", deleteRecurringEvent: "दोहराया जाने वाला इवेंट हटाएं", deleteEventDescription: "क्या आप निश्चित हैं कि आप इवेंट हटाना चाहते हैं? यह कार्रवाई वापस नहीं होगी.", thisEvent: "यह इवेंट", thisAndFollowingEvents: "यह और आगे के इवेंट", allEvents: "सभी इवेंट", cancel: "रद्द करें", now: "अभी", endsIn: "समाप्त होने में", startsIn: "शुरू होने में", join: "जुड़ें", joinMeeting: "मीटिंग में शामिल हों", attendee: "सहभागी", confirmed: "पुष्टि", before: "पहले", calendar: "कैलेंडर", duration: "अवधि", description: "विवरण", attendees: "सहभागी", attachments: "अटैचमेंट", seeMore: "और देखें", joinByPhone: "फोन से शामिल हों", location: "स्थान", by: "द्वारा", noTitle: "(कोई शीर्षक नहीं)", online: "ऑनलाइन", noInternet: "इंटरनेट नहीं", onlineNow: "अब आप ऑनलाइन हैं", checkInternet: "अपना इंटरनेट कनेक्शन जांचें", previousMonth: "पिछला महीना", nextMonth: "अगला महीना", previousDate: "पिछली तारीख", nextDate: "अगली तारीख", rsvpPrompt: "क्या आप भाग लेंगे?", rsvpYes: "हाँ", rsvpNo: "नहीं", allTimesLocal: "सभी समय आपके स्थानीय समय में दिखाए जाते हैं", viewFullCalendar: "पूरा कैलेंडर देखें", settingThingsUp: "सेटअप हो रहा है...", checkingSignInStatus: "आपकी साइन-इन स्थिति जांची जा रही है", organizer: "आयोजक", you: "आप", cancelled: "रद्द", tentative: "अस्थायी", liveNow: "अभी लाइव", started: "शुरू हुआ", ago: "पहले", ended: "समाप्त", at: "को", edit: "संपादित करें", copyLink: "लिंक कॉपी करें", linkCopied: "कॉपी हो गया!", openCalendar: "कैलेंडर खोलें", reminder: "रिमाइंडर", noReminder: "कोई रिमाइंडर सेट नहीं है", openInMaps: "मैप्स में खोलें", timeZone: "समय क्षेत्र", seeAll: "सभी देखें", more: "अधिक", moreAttachments: "और अटैचमेंट",
  },
  es: {
    today: "Hoy", fullCalendar: "Calendario completo", settings: "Ajustes", settingsSubtitle: "Personaliza tu calendario fácilmente.", appearance: "Apariencia", integrations: "Integraciones", search: "Buscar", sortByTime: "Ordenar por hora", meetings: "Reuniones", holidays: "Festivos", noMeetings: "No hay reuniones este día", noMeetingsDescription: "Haz clic en el botón de abajo para ver las próximas reuniones.", loginDescription: "Inicia sesión para acceder a tu calendario desde esta extensión.", signingIn: "Iniciando sesión...", signInWithGoogle: "Iniciar sesión con Google", signInWithOutlook: "Iniciar sesión con Outlook", interfaceTheme: "Tema de interfaz", interfaceThemeDescription: "Personaliza el tema del calendario", system: "sistema", light: "claro", dark: "oscuro", accentColor: "Color de acento", accentColorDescription: "Selecciona el color de acento", scrollEventList: "Desplazar lista de eventos", scrollEventListDescription: "Desplazar automáticamente según la hora actual", expandMultipleEvents: "Expandir varios eventos", expandMultipleEventsDescription: "Mantén varios eventos expandidos a la vez en lugar de cerrar los demás", timeFormat: "Formato de hora", timeFormatDescription: "Elige cómo mostrar la hora", twelveHourTime: "Hora de 12 (AM/PM)", twentyFourHourTime: "Hora de 24", preview: "Vista previa", showCurrentTime: "Mostrar hora actual", showCurrentTimeDescription: "Muestra un reloj en vivo junto a Today", language: "Idioma", languageDescription: "Selecciona el idioma del calendario", integrationsDescription: "Integraciones disponibles para tu calendario", googleSyncDescription: "Sincroniza datos entre la app y Google", outlookSyncDescription: "Sincroniza datos entre la app y Outlook", account: "Cuenta", connectedWithGoogle: "Conectado con Google", connectedWithOutlook: "Conectado con Outlook", lastSynced: "Última sincronización", syncNow: "Sincronizar ahora", syncing: "Sincronizando...", never: "nunca", justNow: "justo ahora", minuteAgo: "minuto atrás", minutesAgo: "minutos atrás", hourAgo: "hora atrás", hoursAgo: "horas atrás", dayAgo: "día atrás", daysAgo: "días atrás", syncStatus: "Estado de sincronización", connectedCalendars: "Calendarios conectados", primaryCalendar: "Calendario principal", loadingCalendars: "Cargando calendarios...", noCalendarsFound: "No se encontraron calendarios", disconnecting: "Desconectando...", disconnectGoogleAccount: "Desconectar cuenta de Google", disconnectOutlookAccount: "Desconectar cuenta de Outlook", dataSecurityNote: "Tus eventos y datos están seguros y nunca se comparten con nadie.", showEventDetail: "Ver detalle del evento", deleteEvent: "Eliminar evento", deleteRecurringEvent: "Eliminar evento recurrente", deleteEventDescription: "¿Seguro que quieres eliminar el evento? Esta acción no se puede deshacer.", thisEvent: "Este evento", thisAndFollowingEvents: "Este y los siguientes eventos", allEvents: "Todos los eventos", cancel: "Cancelar", now: "Ahora", endsIn: "Termina en", startsIn: "Comienza en", join: "Unirse", joinMeeting: "Unirse a la reunión", attendee: "asistente", confirmed: "confirmados", before: "antes", calendar: "Calendario", duration: "Duración", description: "Descripción", attendees: "Asistentes", attachments: "Archivos adjuntos", seeMore: "Ver más", joinByPhone: "Unirse por teléfono", location: "Ubicación", by: "por", noTitle: "(Sin título)", online: "En línea", noInternet: "Sin internet", onlineNow: "Ya estás en línea", checkInternet: "Comprueba tu conexión", previousMonth: "Mes anterior", nextMonth: "Mes siguiente", previousDate: "Fecha anterior", nextDate: "Fecha siguiente", rsvpPrompt: "¿Vas a asistir?", rsvpYes: "Sí", rsvpNo: "No", allTimesLocal: "Todas las horas se muestran en tu hora local", viewFullCalendar: "Ver calendario completo", settingThingsUp: "Configurando todo...", checkingSignInStatus: "Comprobando tu estado de inicio de sesión", organizer: "Organizador", you: "Tú", cancelled: "Cancelado", tentative: "Provisional", liveNow: "En vivo ahora", started: "Comenzó", ago: "hace", ended: "Finalizado", at: "a las", edit: "Editar", copyLink: "Copiar enlace", linkCopied: "¡Copiado!", openCalendar: "Abrir calendario", reminder: "Recordatorio", noReminder: "Sin recordatorio configurado", openInMaps: "Abrir en Maps", timeZone: "Zona horaria", seeAll: "Ver todo", more: "Más", moreAttachments: "más archivos adjuntos",
  },
  fr: {
    today: "Aujourd'hui", fullCalendar: "Calendrier complet", settings: "Paramètres", settingsSubtitle: "Personnalisez facilement votre calendrier.", appearance: "Apparence", integrations: "Intégrations", search: "Rechercher", sortByTime: "Trier par heure", meetings: "Réunions", holidays: "Jours fériés", noMeetings: "Aucune réunion ce jour", noMeetingsDescription: "Cliquez sur le bouton ci-dessous pour voir les prochaines réunions.", loginDescription: "Connectez-vous pour accéder à votre calendrier depuis cette extension.", signingIn: "Connexion...", signInWithGoogle: "Se connecter avec Google", signInWithOutlook: "Se connecter avec Outlook", interfaceTheme: "Thème de l'interface", interfaceThemeDescription: "Personnalisez le thème du calendrier", system: "système", light: "clair", dark: "sombre", accentColor: "Couleur d'accent", accentColorDescription: "Sélectionnez la couleur d'accent", scrollEventList: "Faire défiler la liste", scrollEventListDescription: "Défilement automatique selon l'heure actuelle", expandMultipleEvents: "Développer plusieurs événements", expandMultipleEventsDescription: "Garder plusieurs événements développés au lieu de fermer les autres", timeFormat: "Format de l'heure", timeFormatDescription: "Choisissez comment afficher l'heure", twelveHourTime: "Heure sur 12 (AM/PM)", twentyFourHourTime: "Heure sur 24", preview: "Aperçu", showCurrentTime: "Afficher l'heure actuelle", showCurrentTimeDescription: "Afficher une horloge en direct à côté de Today", language: "Langue", languageDescription: "Sélectionnez la langue du calendrier", integrationsDescription: "Les intégrations disponibles pour votre calendrier", googleSyncDescription: "Synchroniser les données entre l'app et Google", outlookSyncDescription: "Synchroniser les données entre l'app et Outlook", account: "Compte", connectedWithGoogle: "Connecté avec Google", connectedWithOutlook: "Connecté avec Outlook", lastSynced: "Dernière synchronisation", syncNow: "Synchroniser", syncing: "Synchronisation...", never: "jamais", justNow: "à l'instant", minuteAgo: "minute", minutesAgo: "minutes", hourAgo: "heure", hoursAgo: "heures", dayAgo: "jour", daysAgo: "jours", syncStatus: "État de synchronisation", connectedCalendars: "Calendriers connectés", primaryCalendar: "Calendrier principal", loadingCalendars: "Chargement des calendriers...", noCalendarsFound: "Aucun calendrier trouvé", disconnecting: "Déconnexion...", disconnectGoogleAccount: "Déconnecter le compte Google", disconnectOutlookAccount: "Déconnecter le compte Outlook", dataSecurityNote: "Vos événements et données sont sécurisés et ne sont jamais partagés.", showEventDetail: "Afficher le détail", deleteEvent: "Supprimer l'événement", deleteRecurringEvent: "Supprimer l'événement récurrent", deleteEventDescription: "Voulez-vous vraiment supprimer cet événement ? Cette action est irréversible.", thisEvent: "Cet événement", thisAndFollowingEvents: "Cet événement et les suivants", allEvents: "Tous les événements", cancel: "Annuler", now: "Maintenant", endsIn: "Se termine dans", startsIn: "Commence dans", join: "Rejoindre", joinMeeting: "Rejoindre la réunion", attendee: "participant", confirmed: "confirmés", before: "avant", calendar: "Calendrier", duration: "Durée", description: "Description", attendees: "Participants", attachments: "Pièces jointes", seeMore: "Voir plus", joinByPhone: "Rejoindre par téléphone", location: "Lieu", by: "par", noTitle: "(Sans titre)", online: "En ligne", noInternet: "Pas d'internet", onlineNow: "Vous êtes en ligne", checkInternet: "Vérifiez votre connexion", previousMonth: "Mois précédent", nextMonth: "Mois suivant", previousDate: "Date précédente", nextDate: "Date suivante", rsvpPrompt: "Allez-vous participer ?", rsvpYes: "Oui", rsvpNo: "Non", allTimesLocal: "Toutes les heures sont affichées dans votre heure locale", viewFullCalendar: "Voir le calendrier complet", settingThingsUp: "Configuration en cours...", checkingSignInStatus: "Vérification de votre statut de connexion", organizer: "Organisateur", you: "Vous", cancelled: "Annulé", tentative: "Provisoire", liveNow: "En direct", started: "Commencé", ago: "il y a", ended: "Terminé", at: "à", edit: "Modifier", copyLink: "Copier le lien", linkCopied: "Copié !", openCalendar: "Ouvrir le calendrier", reminder: "Rappel", noReminder: "Aucun rappel défini", openInMaps: "Ouvrir dans Maps", timeZone: "Fuseau horaire", seeAll: "Tout voir", more: "Plus", moreAttachments: "pièces jointes supplémentaires",
  },
  de: {
    today: "Heute", fullCalendar: "Vollständiger Kalender", settings: "Einstellungen", settingsSubtitle: "Passen Sie Ihren Kalender einfach an.", appearance: "Darstellung", integrations: "Integrationen", search: "Suchen", sortByTime: "Nach Zeit sortieren", meetings: "Meetings", holidays: "Feiertage", noMeetings: "Keine Meetings an diesem Tag", noMeetingsDescription: "Klicken Sie unten, um kommende Meetings zu sehen.", loginDescription: "Melden Sie sich an, um Ihren Kalender in dieser Erweiterung zu nutzen.", signingIn: "Anmeldung...", signInWithGoogle: "Mit Google anmelden", signInWithOutlook: "Mit Outlook anmelden", interfaceTheme: "Oberflächendesign", interfaceThemeDescription: "Kalenderdesign anpassen", system: "System", light: "hell", dark: "dunkel", accentColor: "Akzentfarbe", accentColorDescription: "Akzentfarbe auswählen", scrollEventList: "Eventliste scrollen", scrollEventListDescription: "Automatisch zur aktuellen Zeit scrollen", expandMultipleEvents: "Mehrere Events erweitern", expandMultipleEventsDescription: "Mehrere Events gleichzeitig geöffnet halten, statt andere zu schließen", timeFormat: "Zeitformat", timeFormatDescription: "Wählen Sie, wie die Zeit angezeigt wird", twelveHourTime: "12-Stunden-Zeit (AM/PM)", twentyFourHourTime: "24-Stunden-Zeit", preview: "Vorschau", showCurrentTime: "Aktuelle Uhrzeit anzeigen", showCurrentTimeDescription: "Live-Uhr neben Today anzeigen", language: "Sprache", languageDescription: "Kalendersprache auswählen", integrationsDescription: "Verfügbare Integrationen für Ihren Kalender", googleSyncDescription: "Kalenderdaten zwischen App und Google synchronisieren", outlookSyncDescription: "Kalenderdaten zwischen App und Outlook synchronisieren", account: "Konto", connectedWithGoogle: "Mit Google verbunden", connectedWithOutlook: "Mit Outlook verbunden", lastSynced: "Zuletzt synchronisiert vor", syncNow: "Jetzt synchronisieren", syncing: "Synchronisiere...", never: "nie", justNow: "gerade eben", minuteAgo: "Minute", minutesAgo: "Minuten", hourAgo: "Stunde", hoursAgo: "Stunden", dayAgo: "Tag", daysAgo: "Tagen", syncStatus: "Sync-Status", connectedCalendars: "Verbundene Kalender", primaryCalendar: "Hauptkalender", loadingCalendars: "Kalender werden geladen...", noCalendarsFound: "Keine Kalender gefunden", disconnecting: "Wird getrennt...", disconnectGoogleAccount: "Google-Konto trennen", disconnectOutlookAccount: "Outlook-Konto trennen", dataSecurityNote: "Ihre Termine und Daten sind sicher und werden mit niemandem geteilt.", showEventDetail: "Eventdetails anzeigen", deleteEvent: "Event löschen", deleteRecurringEvent: "Wiederkehrendes Event löschen", deleteEventDescription: "Möchten Sie dieses Event wirklich löschen? Diese Aktion ist endgültig.", thisEvent: "Dieses Event", thisAndFollowingEvents: "Dieses und folgende Events", allEvents: "Alle Events", cancel: "Abbrechen", now: "Jetzt", endsIn: "Endet in", startsIn: "Beginnt in", join: "Beitreten", joinMeeting: "Meeting beitreten", attendee: "Teilnehmer", confirmed: "bestätigt", before: "vorher", calendar: "Kalender", duration: "Dauer", description: "Beschreibung", attendees: "Teilnehmer", attachments: "Anhänge", seeMore: "Mehr anzeigen", joinByPhone: "Per Telefon beitreten", location: "Ort", by: "von", noTitle: "(Kein Titel)", online: "Online", noInternet: "Kein Internet", onlineNow: "Sie sind jetzt online", checkInternet: "Prüfen Sie Ihre Verbindung", previousMonth: "Vorheriger Monat", nextMonth: "Nächster Monat", previousDate: "Vorheriges Datum", nextDate: "Nächstes Datum", rsvpPrompt: "Werden Sie teilnehmen?", rsvpYes: "Ja", rsvpNo: "Nein", allTimesLocal: "Alle Zeiten werden in Ihrer Ortszeit angezeigt", viewFullCalendar: "Vollständigen Kalender anzeigen", settingThingsUp: "Wird eingerichtet...", checkingSignInStatus: "Ihr Anmeldestatus wird überprüft", organizer: "Organisator", you: "Sie", cancelled: "Abgesagt", tentative: "Vorläufig", liveNow: "Jetzt live", started: "Begonnen", ago: "vor", ended: "Beendet", at: "um", edit: "Bearbeiten", copyLink: "Link kopieren", linkCopied: "Kopiert!", openCalendar: "Kalender öffnen", reminder: "Erinnerung", noReminder: "Keine Erinnerung festgelegt", openInMaps: "In Maps öffnen", timeZone: "Zeitzone", seeAll: "Alle anzeigen", more: "Mehr", moreAttachments: "weitere Anhänge",
  },
};

translations.pt = {
  ...translations.es,
  today: "Hoje",
  fullCalendar: "Calendário completo",
  settings: "Configurações",
  settingsSubtitle: "Personalize sua experiência de calendário com facilidade.",
  appearance: "Aparência",
  integrations: "Integrações",
  search: "Pesquisar",
  sortByTime: "Ordenar por hora",
  meetings: "Reuniões",
  holidays: "Feriados",
  language: "Idioma",
  languageDescription: "Selecione o idioma do calendário",
  signInWithGoogle: "Entrar com Google",
  joinMeeting: "Entrar na reunião",
  join: "Entrar",
  cancel: "Cancelar",
  now: "Agora",
  endsIn: "Termina em",
  startsIn: "Começa em",
  loginDescription: "Entre para acessar seu calendário nesta extensão do navegador!",
  signingIn: "Entrando...",
  noMeetings: "Nenhuma reunião para este dia",
  noMeetingsDescription: "Clique no botão abaixo para ver as próximas reuniões.",
  rsvpPrompt: "Você vai participar?",
  rsvpYes: "Sim",
  rsvpNo: "Não",
  allTimesLocal: "Todos os horários são exibidos no seu horário local",
  viewFullCalendar: "Ver calendário completo",
  settingThingsUp: "Configurando...",
  checkingSignInStatus: "Verificando seu status de login",
  seeAll: "Ver tudo",
  more: "Mais",
  moreAttachments: "mais anexos",
  organizer: "Organizador",
  you: "Você",
  cancelled: "Cancelado",
  tentative: "Provisório",
  liveNow: "Ao vivo agora",
  started: "Iniciado",
  ago: "atrás",
  ended: "Encerrado",
  at: "às",
  edit: "Editar",
  copyLink: "Copiar link",
  linkCopied: "Copiado!",
  openCalendar: "Abrir calendário",
  reminder: "Lembrete",
  noReminder: "Nenhum lembrete definido",
  openInMaps: "Abrir no Maps",
  timeZone: "Fuso horário",
};
translations.it = {
  ...translations.es,
  today: "Oggi",
  fullCalendar: "Calendario completo",
  settings: "Impostazioni",
  settingsSubtitle: "Personalizza facilmente la tua esperienza di calendario.",
  appearance: "Aspetto",
  integrations: "Integrazioni",
  search: "Cerca",
  sortByTime: "Ordina per ora",
  meetings: "Riunioni",
  holidays: "Festività",
  language: "Lingua",
  languageDescription: "Seleziona la lingua del calendario",
  signInWithGoogle: "Accedi con Google",
  joinMeeting: "Partecipa alla riunione",
  join: "Partecipa",
  cancel: "Annulla",
  now: "Ora",
  endsIn: "Termina in",
  startsIn: "Inizia in",
  loginDescription: "Accedi per usare il calendario da questa estensione del browser!",
  signingIn: "Accesso in corso...",
  noMeetings: "Nessuna riunione per questo giorno",
  noMeetingsDescription: "Clicca il pulsante qui sotto per vedere le prossime riunioni.",
  rsvpPrompt: "Parteciperai?",
  rsvpYes: "Sì",
  rsvpNo: "No",
  allTimesLocal: "Tutti gli orari sono mostrati nel tuo orario locale",
  viewFullCalendar: "Visualizza calendario completo",
  settingThingsUp: "Configurazione in corso...",
  checkingSignInStatus: "Verifica dello stato di accesso in corso",
  seeAll: "Vedi tutto",
  more: "Altro",
  moreAttachments: "altri allegati",
  organizer: "Organizzatore",
  you: "Tu",
  cancelled: "Annullato",
  tentative: "Provvisorio",
  liveNow: "In diretta ora",
  started: "Iniziato",
  ago: "fa",
  ended: "Terminato",
  at: "alle",
  edit: "Modifica",
  copyLink: "Copia link",
  linkCopied: "Copiato!",
  openCalendar: "Apri calendario",
  reminder: "Promemoria",
  noReminder: "Nessun promemoria impostato",
  openInMaps: "Apri in Maps",
  timeZone: "Fuso orario",
};
translations.tr = tr;
translations.ta = ta;
translations.te = te;
translations.bn = bn;
translations.ja = ja;
translations.ko = ko;
translations["zh-CN"] = zhCN;
translations.ar = ar;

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
