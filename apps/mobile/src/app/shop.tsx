import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { useShop } from '@/shop/context';
import { storeOpen } from '@/shop/provider';
import { Body, Button, Card, Failure, Loading, Notice, Page } from '@/ui/kit';

export default function ShopScreen() {
  const { shop, error, prices, storeReady, busy, message, reload, buy, restore } = useShop();
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  if (!shop) {
    return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  }
  const open = storeOpen(shop);

  return (
    <Page>
      <Body tone="muted">Dodatki nie zmieniają wyników, poziomu ani treningu.</Body>
      <Notice text={message?.text ?? null} tone={message?.tone} />
      {shop.products.map((product) => {
        const price = prices[product.id];
        return (
          <Card key={product.id} title={product.name}>
            <Body>{product.description}</Body>
            {product.owned ? (
              <Body bold tone="ok">
                Masz ten produkt
              </Body>
            ) : open && product.onSale ? (
              <Button
                label={price ? `Kup za ${price}` : 'Wczytywanie ceny…'}
                disabled={!price || !storeReady}
                busy={busy}
                onPress={() => buy(product.id)}
              />
            ) : null}
          </Card>
        );
      })}
      {open ? (
        <Button
          kind="secondary"
          label="Przywróć zakupy"
          disabled={!storeReady}
          busy={busy}
          onPress={restore}
        />
      ) : (
        <Card title="Sklep jest jeszcze zamknięty">
          <Body>Cała gra działa bez zakupów.</Body>
        </Card>
      )}
    </Page>
  );
}
