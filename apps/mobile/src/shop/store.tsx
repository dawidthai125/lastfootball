import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPurchaseFlow, ErrorCode, toPurchaseConfirmationRequest, useIAP } from 'expo-iap';
import type { PurchaseFlowStatus } from 'expo-iap';

import { api } from '@/lib/game';

import { confirmPurchase } from './confirm';
import type { ShopState } from './context';
import type { StoreProps } from './store-props';

type Message = ShopState['message'];

function messageFor(status: PurchaseFlowStatus): Message {
  switch (status.status) {
    case 'entitled':
      return { text: 'Gotowe. Produkt jest na Twoim koncie.', tone: 'ok' };
    case 'store_pending':
      return {
        text: 'Płatność jeszcze trwa. Produkt pojawi się po jej zakończeniu.',
        tone: 'warn',
      };
    case 'invalid':
      return { text: status.reason ?? 'Sklep nie potwierdził tego zakupu.', tone: 'danger' };
    default:
      return {
        text: 'Nie udało się teraz sprawdzić zakupu. Sprawdzimy go ponownie, nie płać drugi raz.',
        tone: 'warn',
      };
  }
}

/**
 * The connection with Apple or Google for one signed-in account. Every purchase goes to our
 * server first; only then the store hears that it is delivered. Unfinished ones are checked
 * again at every start.
 */
export function Store({ shop, onChange, onGranted }: StoreProps) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const flow = useMemo(() => {
    const epoch = api.epoch();
    return createPurchaseFlow({
      isConsumable: () => false,
      confirmWithBackend: (purchase) =>
        confirmPurchase(
          (body) => api.post('/purchases/verify', body, { epoch }),
          toPurchaseConfirmationRequest(purchase),
        ),
    });
  }, []);
  useEffect(() => () => flow.dispose(), [flow]);

  const { connected, products, fetchProducts, requestPurchase } = useIAP({
    purchaseFlow: flow,
    onPurchaseFlowOutcome: ({ status }) => {
      setBusy(false);
      setMessage(messageFor(status));
      if (status.status === 'entitled') onGranted();
    },
    onPurchaseError: (error) => {
      setBusy(false);
      setMessage(
        error.code === ErrorCode.UserCancelled
          ? null
          : { text: 'Zakup się nie udał. Sklep nie pobrał opłaty albo ją odda.', tone: 'danger' },
      );
    },
  });

  const onSale = shop.products
    .filter((p) => p.onSale)
    .map((p) => p.id)
    .join(',');
  useEffect(() => {
    if (connected && onSale) {
      void fetchProducts({ skus: onSale.split(','), type: 'in-app' }).catch(() => undefined);
    }
  }, [connected, onSale, fetchProducts]);

  const buy = useCallback(
    (productId: string) => {
      setBusy(true);
      setMessage(null);
      const account = shop.accountToken;
      requestPurchase({
        type: 'in-app',
        request: {
          apple: { sku: productId, appAccountToken: account },
          google: { skus: [productId], obfuscatedAccountId: account },
        },
      }).catch(() => setBusy(false));
    },
    [requestPurchase, shop.accountToken],
  );

  const restore = useCallback(() => {
    setBusy(true);
    setMessage(null);
    flow
      .recoverPurchases({ includeFinished: true })
      .then((found) => {
        if (found.length === 0) {
          setMessage({ text: 'Sklep nie ma zakupów do przywrócenia.', tone: 'warn' });
          return;
        }
        const best = found.find((f) => f.status.status === 'entitled') ?? found[0];
        if (best) setMessage(messageFor(best.status));
        onGranted();
      })
      .catch(() =>
        setMessage({
          text: 'Nie udało się połączyć ze sklepem. Spróbuj ponownie.',
          tone: 'danger',
        }),
      )
      .finally(() => setBusy(false));
  }, [flow, onGranted]);

  useEffect(() => {
    onChange({
      prices: Object.fromEntries(products.map((p) => [p.id, p.displayPrice])),
      storeReady: connected,
      busy,
      message,
      buy,
      restore,
    });
  }, [products, connected, busy, message, buy, restore, onChange]);

  return null;
}
