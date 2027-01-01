import type { ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';

const LINE = 'rgba(255,255,255,0.28)';

/** Pitch with its lines. `tall` = own goal at the bottom, else goals on the left and right. */
export function Pitch({
  tall = false,
  children,
  onLayout,
}: {
  tall?: boolean;
  children: ReactNode;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
  return (
    <View onLayout={onLayout} style={[styles.pitch, { aspectRatio: tall ? 0.78 : 1.54 }]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {tall ? (
          <>
            <View style={[styles.line, { left: 0, right: 0, top: '50%', height: 1 }]} />
            <View style={[styles.box, { left: '22%', right: '22%', top: -1, height: '15%' }]} />
            <View style={[styles.box, { left: '22%', right: '22%', bottom: -1, height: '15%' }]} />
          </>
        ) : (
          <>
            <View style={[styles.line, { top: 0, bottom: 0, left: '50%', width: 1 }]} />
            <View style={[styles.box, { top: '22%', bottom: '22%', left: -1, width: '15%' }]} />
            <View style={[styles.box, { top: '22%', bottom: '22%', right: -1, width: '15%' }]} />
          </>
        )}
        <View style={styles.middle}>
          <View style={styles.circle} />
        </View>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: LINE,
    backgroundColor: '#14432c',
    overflow: 'hidden',
  },
  line: { position: 'absolute', backgroundColor: LINE },
  box: { position: 'absolute', borderWidth: 1, borderColor: LINE },
  middle: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circle: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, borderColor: LINE },
});
