import { useEffect, useState } from "react";
import { Keyboard, KeyboardEvent, Platform } from "react-native";

/**
 * Returns the current keyboard height (0 when hidden).
 * Works correctly inside Modal on Android.
 */
export function useKeyboardOffset() {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS === "android") return;

    const show = Keyboard.addListener(
      "keyboardWillShow",
      (e: KeyboardEvent) => setKeyboardHeight(e.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      "keyboardWillHide",
      () => setKeyboardHeight(0),
    );

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return keyboardHeight;
}
