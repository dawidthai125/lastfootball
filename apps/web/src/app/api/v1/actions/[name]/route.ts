import { ACTION_NAMES, type ActionName } from '@/lib/api/action-names';
import { ACTIONS } from '@/lib/api/actions';
import { fail, failFromAction, formOf, ok, readBody, settleAction } from '@/lib/api/http';
import { clubRoute, WRITE } from '@/lib/api/route';

export const dynamic = 'force-dynamic';

const isName = (name: string | undefined): name is ActionName =>
  ACTION_NAMES.some((known) => known === name);

/** Does one thing in the club. The rules are in the shared actions of the site. */
export const POST = clubRoute(WRITE, async ({ request, params }) => {
  const { name } = params;
  if (!isName(name)) return fail('not_found');
  const action = ACTIONS[name];
  const body = await readBody(request, action.fields);
  if ('refusal' in body) return body.refusal;
  const result = await settleAction(() => action.run(formOf(body.value)));
  if (result === 'redirected') {
    return ok({ message: typeof action.done === 'string' ? action.done : 'Gotowe.', next: null });
  }
  if (result.error) return failFromAction(result.error);
  const next = action.next?.(result) ?? null;
  return ok({
    message:
      next?.text ??
      result.message ??
      (typeof action.done === 'string' ? action.done : action.done(result)),
    next,
  });
});
