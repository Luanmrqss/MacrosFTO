import { useEffect, useRef } from "react";
import { Animated, Keyboard, NativeModules, Platform } from "react-native";

/**
 * Hook that tracks keyboard height using Animated.Value.
 *
 * In Expo Go, Modals natively inherit adjustResize so applying our own
 * padding causes an extreme double-shift. In a standalone APK, Modals
 * default to adjustPan (not resizing), so we MUST apply the offset manually.
 */

// NativeModules.ExponentConstants exists in Expo Go (and some Expo builds).
// We cautiously identify Expo Go so we skip manual offset there.
const expoConstants = NativeModules.ExponentConstants;
const IS_EXPO_GO = expoConstants?.appOwnership === "expo";

export function useAnimatedKeyboard() {
  const keyboardPadding = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // If Expo Go is natively resizing the screen, we don't apply our manual layout push.
    if (IS_EXPO_GO && Platform.OS === "android") {
      return;
    }

    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      Animated.timing(keyboardPadding, {
        toValue: e.endCoordinates.height,
        duration: Platform.OS === "ios" ? 250 : 120,
        useNativeDriver: false,
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      Animated.timing(keyboardPadding, {
        toValue: 0,
        duration: Platform.OS === "ios" ? 200 : 100,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return keyboardPadding;
}
