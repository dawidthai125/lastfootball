import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';

import { ballOf, spotsOf, type Spot } from '@/lib/live';
import type { Live } from '@/lib/types';

import { Pitch } from './pitch';
import { color, font } from './theme';

const DOT = 20;
const BALL = 10;

/** Two teams and the ball. Everybody glides to the place in the new frame within `ms`. */
export function LivePitch({
  live,
  frame,
  colors,
  ms,
}: {
  live: Live;
  frame: readonly number[];
  colors: { readonly home: string; readonly away: string };
  ms: number;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const spots = spotsOf(frame);
  return (
    <Pitch
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {size.width === 0 ? null : (
        <>
          {[...spots].map(([index, spot]) => {
            const player = live.players[index];
            if (!player) return null;
            return (
              <Mover key={player.id} spot={spot} size={size} width={DOT} ms={ms}>
                <Text
                  allowFontScaling={false}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                  style={[styles.dot, { backgroundColor: colors[player.side] }]}
                >
                  {player.number}
                </Text>
              </Mover>
            );
          })}
          <Mover spot={ballOf(frame)} size={size} width={BALL} ms={ms}>
            <Animated.View style={styles.ball} />
          </Mover>
        </>
      )}
    </Pitch>
  );
}

function Mover({
  spot,
  size,
  width,
  ms,
  children,
}: {
  spot: Spot;
  size: { readonly width: number; readonly height: number };
  width: number;
  ms: number;
  children: React.ReactNode;
}) {
  // A strip at each edge, so nobody is cut off at the line.
  const x = spot.x * (size.width - width);
  const y = spot.y * (size.height - width);
  const place = useRef(new Animated.ValueXY({ x, y })).current;
  useEffect(() => {
    if (ms === 0) {
      place.setValue({ x, y });
      return;
    }
    const move = Animated.timing(place, {
      toValue: { x, y },
      duration: ms,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    move.start();
    return () => move.stop();
  }, [place, x, y, ms]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.mover, { transform: place.getTranslateTransform() }]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  mover: { position: 'absolute', left: 0, top: 0 },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    overflow: 'hidden',
    textAlign: 'center',
    lineHeight: DOT,
    color: color.onGold,
    fontFamily: font.bold,
    fontSize: 11,
  },
  ball: {
    width: BALL,
    height: BALL,
    borderRadius: BALL / 2,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#12100a',
  },
});
