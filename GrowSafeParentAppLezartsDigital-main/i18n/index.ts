import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import translationAr from "./locales/ar-KSA/translation.json";
import translationEn from "./locales/en-US/translation.json";
import translationFr from "./locales/fr-FR/translation.json";

const resources = {
  "en-US": { translation: translationEn },
  "fr-FR": { translation: translationFr },
  "ar-AR": { translation: translationAr },
};

const defaultLang = "ar-AR";

i18n.use(initReactI18next).init({
  compatibilityJSON: "v4",
  resources,
  lng: defaultLang,
  fallbackLng: defaultLang,
  interpolation: { escapeValue: false },
});

AsyncStorage.getItem("language").then((savedLanguage) => {
  if (savedLanguage && savedLanguage !== i18n.language) {
    i18n.changeLanguage(savedLanguage);
  }
});

export default i18n;
