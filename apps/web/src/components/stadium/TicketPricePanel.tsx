'use client';

import { useActionState } from 'react';

import { Button, Panel } from '@/components/ui';
import { fanMoodLabel } from '@/lib/club/fans';
import { saveTicketPrice, type TicketPriceState } from '@/lib/stadium/actions-tickets';
import {
  TICKET_PRICE_LABEL,
  TICKET_PRICES,
  ticketPriceNote,
  type TicketPrice,
} from '@/lib/stadium/ticket-price';

const INITIAL: TicketPriceState = {};

export function TicketPricePanel({ price, fanMood }: { price: TicketPrice; fanMood: number }) {
  const [state, action, pending] = useActionState(saveTicketPrice, INITIAL);
  return (
    <Panel title="Ceny biletów" flush>
      <div className="space-y-1 px-2.5 py-2.5 text-[13px]">
        <p className="text-[12px] text-[var(--lf-muted)]">
          Kibice: {fanMoodLabel(fanMood)} ({fanMood} ze 100). Ceny działają w lidze i pucharze.
        </p>
        {state.error ? (
          <p className="text-[12px] text-[var(--lf-danger)]" role="alert">
            {state.error}
          </p>
        ) : null}
        {TICKET_PRICES.map((item) => (
          <form key={item} action={action} className="lf-sta-row">
            <input type="hidden" name="price" value={item} />
            <div>
              <p className="text-[var(--lf-text-strong)]">{TICKET_PRICE_LABEL[item]}</p>
              <p className="text-[12px] text-[var(--lf-muted)]">{ticketPriceNote(item, fanMood)}</p>
            </div>
            {item === price ? (
              <span className="text-[12px] text-[var(--lf-muted)]">Wybrane</span>
            ) : (
              <Button type="submit" variant="default" size="sm" disabled={pending}>
                Wybierz
              </Button>
            )}
          </form>
        ))}
      </div>
    </Panel>
  );
}
