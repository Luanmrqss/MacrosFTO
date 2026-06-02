import React, { useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Animated,
  Easing,
  Dimensions,
  Platform,
} from "react-native";
import { Flame } from "lucide-react-native";
import * as SplashScreen from "expo-splash-screen";
import { useTheme } from "../context/ThemeContext";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

interface CustomSplashScreenProps {
  isReady: boolean;
  onAnimationComplete: () => void;
}

export default function CustomSplashScreen({
  isReady,
  onAnimationComplete,
}: CustomSplashScreenProps) {
  const { theme } = useTheme();

  // Animation values
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const containerScale = useRef(new Animated.Value(1)).current;

  const logoScale = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;

  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(30)).current;

  const pulseScale = useRef(new Animated.Value(1)).current;

  const [hasStartedExit, setHasStartedExit] = useState(false);
  const mountTime = useRef(Date.now());
  const MIN_DISPLAY_TIME = 1200; // Snappier time in ms to display the splash screen

  useEffect(() => {
    // Hide native splash screen as soon as CustomSplashScreen is mounted and drawing
    SplashScreen.hideAsync().catch(() => {});

    // 1. Initial Animations (Logo bounce and fade-in)
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
        easing: Easing.out(Easing.quad),
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 50,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Title & Subtitle fade-in with slide-up
    Animated.sequence([
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslateY, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
          easing: Easing.out(Easing.back(1)),
        }),
      ]),
    ]).start();

    // 3. Continuous Pulse Animation for the Flame icon
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseScale, {
          toValue: 1.12,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseScale, {
          toValue: 0.95,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Watch for isReady prop to handle exit animation
  useEffect(() => {
    if (isReady && !hasStartedExit) {
      const timeElapsed = Date.now() - mountTime.current;
      const remainingTime = Math.max(0, MIN_DISPLAY_TIME - timeElapsed);

      const runExitAnimation = () => {
        setHasStartedExit(true);
        Animated.parallel([
          Animated.timing(containerOpacity, {
            toValue: 0,
            duration: 450,
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(containerScale, {
            toValue: 1.08,
            duration: 500,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]).start(() => {
          onAnimationComplete();
        });
      };

      if (remainingTime > 0) {
        const timer = setTimeout(runExitAnimation, remainingTime);
        return () => clearTimeout(timer);
      } else {
        runExitAnimation();
      }
    }
  }, [isReady, hasStartedExit, onAnimationComplete]);

  // Interpolate glow opacity to keep it soft and transparent (max 0.08)
  const glowOpacity = logoOpacity.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.08],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <View style={styles.content}>
        {/* Logo and Glow Wrapper */}
        <View style={styles.logoWrapper}>
          {/* Glow Ambient Effect (Behind the Logo) */}
          <Animated.View
            style={[
              styles.glowAmbient,
              {
                backgroundColor: theme.colors.primary,
                shadowColor: theme.colors.primary,
                opacity: glowOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          />

          {/* Animated Logo Container */}
          <Animated.View
            style={[
              styles.logoContainer,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            {/* Inner Ring (Static / Glow) */}
            <View
              style={[
                styles.innerRing,
                {
                  borderColor: theme.colors.secondary,
                  shadowColor: theme.colors.secondary,
                },
              ]}
            />

            {/* Center Icon (Pulsing) */}
            <Animated.View
              style={[
                styles.centerIconBg,
                {
                  backgroundColor: theme.colors.surfaceElevated,
                  borderColor: theme.colors.borderLight,
                  transform: [{ scale: pulseScale }],
                },
              ]}
            >
              <Flame size={38} color={theme.colors.primary} fill={theme.colors.primary} />
            </Animated.View>
          </Animated.View>
        </View>

        {/* Brand Information */}
        <Animated.View
          style={[
            styles.brandContainer,
            {
              opacity: titleOpacity,
              transform: [{ translateY: titleTranslateY }],
            },
          ]}
        >
          <Text style={[styles.title, { color: theme.colors.text }]}>
            Macros<Text style={{ color: theme.colors.primary }}>FTO</Text>
          </Text>
          <Text style={[styles.subtitle, { color: theme.colors.textSecondary }]}>
            Nutrição & Performance
          </Text>
        </Animated.View>
      </View>

      {/* Footer Info */}
      <Animated.View style={[styles.footer, { opacity: titleOpacity }]}>
        <Text style={[styles.versionText, { color: theme.colors.textMuted }]}>
          MacrosFTO v1.1.0 • Seu diário de macros sob controle
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: Platform.OS === "ios" ? 60 : 40,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    marginTop: SCREEN_HEIGHT * 0.1,
  },
  logoWrapper: {
    width: 140,
    height: 140,
    marginBottom: 28,
    position: "relative",
  },
  glowAmbient: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    opacity: 0.15,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 100,
    elevation: 20,
    top: -20,
    left: -20,
  },
  logoContainer: {
    width: 140,
    height: 140,
    position: "absolute",
    top: 0,
    left: 0,
  },
  innerRing: {
    position: "absolute",
    width: 106,
    height: 106,
    borderRadius: 53,
    borderWidth: 1.5,
    opacity: 0.5,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 2,
    top: 17,
    left: 17,
  },
  centerIconBg: {
    position: "absolute",
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    top: 29,
    left: 29,
  },
  brandContainer: {
    alignItems: "center",
  },
  title: {
    fontSize: 34,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "600",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  footer: {
    width: "80%",
    alignItems: "center",
  },
  versionText: {
    fontSize: 10,
    fontWeight: "500",
    letterSpacing: 0.2,
  },
});
