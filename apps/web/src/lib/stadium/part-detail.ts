import { formatMoney } from '@/lib/finance/format-money';
import {
  homePitchBonus,
  stadiumSeatLabel,
  ticketIncome,
  trainingSessionCap,
  type StadiumPart,
} from '@/lib/stadium/levels';

/** What a part of the ground gives now and after the next level. */
export function partDetail(part: StadiumPart, level: number): string {
  if (part === 'stands') {
    const seats = stadiumSeatLabel(level);
    const tickets = formatMoney(ticketIncome({ standsLevel: level, attendance: 'lively' }));
    if (level >= 3) {
      return `Miejsca: ${seats}. Bilety przy pełnej frekwencji: ${tickets}. Na boisku widać dach.`;
    }
    const nextSeats = stadiumSeatLabel(level + 1);
    const nextTickets = formatMoney(ticketIncome({ standsLevel: level + 1, attendance: 'lively' }));
    return `Teraz ${seats}, bilety ${tickets}. Po rozbudowie ${nextSeats}, bilety ${nextTickets}.`;
  }
  if (part === 'pitch') {
    const now = homePitchBonus(level);
    if (level >= 3)
      return `Twoi zawodnicy u siebie: +${now} do gry. Obaj widzowie meczu biorą poziom domu.`;
    if (level <= 0) {
      return 'Od poziomu 1 twoi zawodnicy grają lepiej u siebie. Obaj widzowie meczu biorą poziom domu.';
    }
    return `Twoi zawodnicy u siebie: +${now} do gry. Po rozbudowie +${homePitchBonus(level + 1)}.`;
  }
  const now = trainingSessionCap(level);
  if (level >= 3) return `Na jednym treningu rośnie do ${now} zawodników.`;
  return `Na jednym treningu rośnie do ${now} zawodników. Po rozbudowie do ${trainingSessionCap(level + 1)}.`;
}
