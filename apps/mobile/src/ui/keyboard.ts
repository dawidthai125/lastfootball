import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, useWindowDimensions, type View } from 'react-native';

/** Height of the open keyboard. Null while it is closed, zero or less when it floats. */
export function useKeyboardHeight(): number | null {
  const [height, setHeight] = useState<number | null>(null);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (e) =>
      setHeight(e.endCoordinates.height),
    );
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(null));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/** How much of a view the keyboard covers. Zero when the system already made the view smaller. */
export function coveredBy(view: { y: number; height: number }, keyboardTop: number): number {
  if (keyboardTop <= 0) return 0;
  return Math.max(0, Math.min(view.height, Math.round(view.y + view.height - keyboardTop)));
}

/**
 * A floating keyboard (tablets) takes no space at the bottom, so Android reports no height for it.
 * In landscape it opens over the right half: the page then moves to the left half.
 */
export function columnBeside(
  keyboardHeight: number | null,
  window: { width: number; height: number },
): number | null {
  const floats = keyboardHeight !== null && keyboardHeight <= 0;
  return floats && window.width > window.height ? Math.floor(window.width / 2) : null;
}

/**
 * A docked keyboard on a tablet in landscape leaves a low, wide strip. Two fields next to each
 * other, a message and the button fit in it without scrolling; one under the other they do not.
 */
export function lowAndWide(
  keyboardHeight: number | null,
  window: { width: number; height: number },
): boolean {
  const docked = keyboardHeight !== null && keyboardHeight > 0;
  return docked && window.width >= 600 && window.width > window.height;
}

/**
 * Android draws the app under the keyboard (edge to edge), so a page must leave the space itself.
 * The iPhone does it alone with `automaticallyAdjustKeyboardInsets`.
 */
export function useKeyboardSpace() {
  const page = useRef<ComponentRef<typeof View>>(null);
  const [space, setSpace] = useState(0);
  const [height, setHeight] = useState<number | null>(null);
  const window = useWindowDimensions();
  const onShow = useCallback((top: number) => {
    page.current?.measureInWindow((_x, y, _width, height) =>
      setSpace(coveredBy({ y, height }, top)),
    );
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => {
      setHeight(e.endCoordinates.height);
      onShow(e.endCoordinates.screenY);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => {
      setHeight(null);
      setSpace(0);
    });
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [onShow]);
  return { page, space, column: columnBeside(height, window) };
}
