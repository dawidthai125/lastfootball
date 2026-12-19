import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, useWindowDimensions, type View } from 'react-native';

/** True while the phone keyboard is open. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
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
