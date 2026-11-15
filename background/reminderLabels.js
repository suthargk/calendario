/* exported reminderLabels */

// Button labels for reminder notifications and in-page reminder cards. The
// worker has no access to the app's i18n bundle, so the few words it needs
// live here, keyed like the app's languages (src/i18n/index.jsx).
const REMINDER_LABELS = {
  en: { join: "Join", snooze: "Snooze 5 min", open: "Open event" },
  hi: { join: "जुड़ें", snooze: "5 मिनट बाद याद दिलाएँ", open: "इवेंट खोलें" },
  es: { join: "Unirse", snooze: "Posponer 5 min", open: "Abrir evento" },
  fr: { join: "Rejoindre", snooze: "Rappel dans 5 min", open: "Ouvrir l'événement" },
  de: { join: "Beitreten", snooze: "In 5 Min. erinnern", open: "Termin öffnen" },
  pt: { join: "Entrar", snooze: "Adiar 5 min", open: "Abrir evento" },
  it: { join: "Partecipa", snooze: "Posticipa di 5 min", open: "Apri evento" },
  tr: { join: "Katıl", snooze: "5 dk ertele", open: "Etkinliği aç" },
  ta: { join: "சேர்", snooze: "5 நிமி. கழித்து நினைவூட்டு", open: "நிகழ்வைத் திற" },
  te: { join: "చేరండి", snooze: "5 నిమి. తర్వాత గుర్తుచేయి", open: "ఈవెంట్ తెరువు" },
  bn: { join: "যোগ দিন", snooze: "৫ মিনিট পরে মনে করান", open: "ইভেন্ট খুলুন" },
  ja: { join: "参加", snooze: "5分後に再通知", open: "予定を開く" },
  ko: { join: "참여", snooze: "5분 후 다시 알림", open: "일정 열기" },
  "zh-CN": { join: "加入", snooze: "5 分钟后提醒", open: "打开日程" },
  ar: { join: "انضمام", snooze: "تذكير بعد 5 دقائق", open: "فتح الحدث" },
};

const reminderLabels = (language) => REMINDER_LABELS[language] || REMINDER_LABELS.en;
