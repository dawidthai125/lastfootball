import type { createClient } from '@/lib/supabase/server';
import { emptyStadiumLevels, type StadiumLevels } from '@/lib/stadium/levels';
import { isTicketPrice, type TicketPrice } from '@/lib/stadium/ticket-price';
import { isCoachGroup, type CoachGroup } from '@/lib/training/coach';
import { parseStaffLevel, type StaffLevel } from '@/lib/training/staff';
import { clampStyle } from '@/lib/training/style';

type AppSupabase = Awaited<ReturnType<typeof createClient>>;

export type ClubBuild = {
  readonly coachGroup: CoachGroup | null;
  readonly levels: StadiumLevels;
  /** Pressing habit 0..8. Missing column stays 0. */
  readonly stylePressing: number;
  /** Tempo habit 0..8. Missing column stays 0. */
  readonly styleTempo: number;
  /** Width habit 0..8. Missing column stays 0. */
  readonly styleWidth: number;
  readonly physio: boolean;
  readonly assistantGroup: CoachGroup | null;
  readonly ticketPrice: TicketPrice;
  readonly fanMood: number;
  readonly staffLevel: StaffLevel;
  /** Some part is a default, because the read failed. Do not write back or charge from it. */
  readonly readFailed: boolean;
};

function clampLevel(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(3, Math.trunc(value)));
}

/** Levels and coach. Missing columns stay at the old game: no coach, stadium 0. */
export async function readClubBuild(supabase: AppSupabase, clubId: string): Promise<ClubBuild> {
  const rich = await supabase
    .from('clubs')
    .select('coach_group, stands_level, pitch_level, training_center_level')
    .eq('id', clubId)
    .maybeSingle();

  const style = await supabase
    .from('clubs')
    .select('style_pressing')
    .eq('id', clubId)
    .maybeSingle();
  const stylePressing =
    style.error || !style.data
      ? 0
      : clampStyle((style.data as { style_pressing?: number }).style_pressing ?? 0);

  const tempo = await supabase.from('clubs').select('style_tempo').eq('id', clubId).maybeSingle();
  const styleTempo =
    tempo.error || !tempo.data
      ? 0
      : clampStyle((tempo.data as { style_tempo?: number }).style_tempo ?? 0);

  const width = await supabase.from('clubs').select('style_width').eq('id', clubId).maybeSingle();
  const styleWidth =
    width.error || !width.data
      ? 0
      : clampStyle((width.data as { style_width?: number }).style_width ?? 0);

  const staff = await supabase
    .from('clubs')
    .select('physio, assistant_group')
    .eq('id', clubId)
    .maybeSingle();
  const staffRow =
    staff.error || !staff.data
      ? null
      : (staff.data as { physio?: boolean | null; assistant_group?: string | null });
  const physio = staffRow?.physio === true;
  const assistantGroup = isCoachGroup(staffRow?.assistant_group) ? staffRow.assistant_group : null;

  const fans = await supabase
    .from('clubs')
    .select('ticket_price, fan_mood, staff_level')
    .eq('id', clubId)
    .maybeSingle();
  const fansRow = (fans.data ?? null) as {
    ticket_price?: string;
    fan_mood?: number;
    staff_level?: number;
  } | null;
  const ticketPrice = isTicketPrice(fansRow?.ticket_price) ? fansRow.ticket_price : 'normal';
  const fanMood = typeof fansRow?.fan_mood === 'number' ? fansRow.fan_mood : 60;

  const staffLevel = parseStaffLevel(fansRow?.staff_level);

  const readFailed = [rich, style, tempo, width, staff, fans].some(
    (read) => read.error || !read.data,
  );

  if (rich.error || !rich.data) {
    return {
      coachGroup: null,
      levels: emptyStadiumLevels(),
      stylePressing,
      styleTempo,
      styleWidth,
      physio,
      assistantGroup,
      ticketPrice,
      fanMood,
      staffLevel,
      readFailed,
    };
  }

  const row = rich.data as {
    coach_group: string | null;
    stands_level: number;
    pitch_level: number;
    training_center_level: number;
  };
  return {
    coachGroup: isCoachGroup(row.coach_group) ? row.coach_group : null,
    levels: {
      stands: clampLevel(row.stands_level),
      pitch: clampLevel(row.pitch_level),
      trainingCenter: clampLevel(row.training_center_level),
    },
    stylePressing,
    styleTempo,
    styleWidth,
    physio,
    assistantGroup,
    ticketPrice,
    fanMood,
    staffLevel,
    readFailed,
  };
}
