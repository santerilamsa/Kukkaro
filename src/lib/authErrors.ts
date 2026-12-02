import { MIN_PASSWORD_LENGTH } from './password'

// Supabasen englanninkieliset virheet suomeksi
export function translateAuthError(message: string): string {
  if (message.includes('Invalid login credentials')) return 'Väärä sähköposti tai salasana.'
  if (message.includes('Email not confirmed')) return 'Vahvista ensin sähköpostiosoitteesi sähköpostiin tulleesta linkistä.'
  if (message.includes('User already registered')) return 'Tällä sähköpostilla on jo tili. Kirjaudu sisään.'
  if (message.includes('Password should be at least')) {
    // Palvelimen raja voi olla tiukempi kuin sovelluksen, joten näytetään sen ilmoittama luku
    const length = message.match(/at least (\d+)/)?.[1] ?? MIN_PASSWORD_LENGTH
    return `Salasanan pitää olla vähintään ${length} merkkiä.`
  }
  if (message.includes('should be different from the old password')) return 'Uuden salasanan pitää erota vanhasta.'
  if (/rate limit|you can only request this after/i.test(message)) return 'Liian monta yritystä. Odota hetki ja yritä uudelleen.'
  // Verkkovirheen teksti riippuu selaimesta: Chrome, Safari ja Firefox
  if (/failed to fetch|load failed|networkerror/i.test(message)) {
    return 'Yhteys palvelimeen epäonnistui. Tarkista verkkoyhteys ja yritä uudelleen.'
  }
  return 'Jokin meni vikaan. Yritä hetken kuluttua uudelleen.'
}
