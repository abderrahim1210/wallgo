import countries from "i18n-iso-countries";
import ar from "i18n-iso-countries/langs/ar.json";
import en from "i18n-iso-countries/langs/en.json";

countries.registerLocale(ar);
countries.registerLocale(en);

export function getCountries(lang: string) {
  return Object.entries(countries.getNames(lang, { select: "official" }))
    .map(([code, label]) => ({ value: code, label }))
    .sort((a, b) => a.label.localeCompare(b.label, lang));
}

export function getCountryName(code: string, lang: string) {
  return countries.getName(code, lang, { select: "official" }) ?? code;
}