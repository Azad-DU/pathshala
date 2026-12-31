import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { RADIUS } from '@/constants/design';
import { FONTS, toBanglaNumber } from '@/constants/Typography';
import { usePathshalaTheme } from '@/context/ThemeContext';

export interface AppLaunchSplashProps {
  onFinish: () => void;
}

export function AppLaunchSplash({ onFinish }: AppLaunchSplashProps) {
  const { theme, isDark } = usePathshalaTheme();
  const insets = useSafeAreaInsets();
  const finishedRef = useRef(false);

  const appVersion = Constants.expoConfig?.version ?? '1.1.1';
  const banglaVersion = toBanglaNumber(appVersion);

  const overlayOpacity = useSharedValue(1);
  const contentExitY = useSharedValue(0);
  const contentExitOpacity = useSharedValue(1);

  const outerHaloScale = useSharedValue(0.65);
  const outerHaloOpacity = useSharedValue(0);
  const innerHaloScale = useSharedValue(0.68);
  const innerHaloOpacity = useSharedValue(0);

  const emblemOpacity = useSharedValue(0);
  const emblemScale = useSharedValue(0.84);
  const emblemTranslateY = useSharedValue(14);

  const dividerOpacity = useSharedValue(0);
  const dividerScaleX = useSharedValue(0);

  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(10);
  const footerOpacity = useSharedValue(0);
  const footerTranslateY = useSharedValue(8);

  useEffect(() => {
    let active = true;
    let exitTimer: ReturnType<typeof setTimeout> | undefined;

    const handleComplete = () => {
      if (!active || finishedRef.current) return;
      finishedRef.current = true;
      onFinish();
    };

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!active) return;
        if (reduced) {
          outerHaloScale.set(1);
          outerHaloOpacity.set(0.75);
          innerHaloScale.set(1);
          innerHaloOpacity.set(0.75);
          emblemOpacity.set(1);
          emblemScale.set(1);
          emblemTranslateY.set(0);
          dividerOpacity.set(1);
          dividerScaleX.set(1);
          subtitleOpacity.set(1);
          subtitleTranslateY.set(0);
          footerOpacity.set(1);
          footerTranslateY.set(0);

          exitTimer = setTimeout(() => {
            overlayOpacity.set(
              withTiming(0, { duration: 180 }, (finished) => {
                if (finished) {
                  runOnJS(handleComplete)();
                }
              })
            );
          }, 350);
          return;
        }

        const easeOut = Easing.out(Easing.cubic);

        // Warm concentric halo breathing ring
        outerHaloScale.set(
          withSequence(
            withTiming(1.06, { duration: 480, easing: easeOut }),
            withTiming(1.0, { duration: 420, easing: easeOut })
          )
        );
        outerHaloOpacity.set(
          withSequence(
            withTiming(1, { duration: 380, easing: easeOut }),
            withTiming(0.75, { duration: 480, easing: easeOut })
          )
        );
        innerHaloScale.set(
          withDelay(
            70,
            withSequence(
              withTiming(1.05, { duration: 440, easing: easeOut }),
              withTiming(1.0, { duration: 400, easing: easeOut })
            )
          )
        );
        innerHaloOpacity.set(
          withDelay(
            70,
            withSequence(
              withTiming(1, { duration: 360, easing: easeOut }),
              withTiming(0.75, { duration: 460, easing: easeOut })
            )
          )
        );

        // Spring wordmark entrance
        emblemOpacity.set(withTiming(1, { duration: 320, easing: easeOut }));
        emblemScale.set(
          withSpring(1, { damping: 18, stiffness: 165, mass: 0.85 })
        );
        emblemTranslateY.set(
          withSpring(0, { damping: 18, stiffness: 165, mass: 0.85 })
        );

        // Ornamental terracotta diamond divider
        dividerOpacity.set(
          withDelay(180, withTiming(1, { duration: 280, easing: easeOut }))
        );
        dividerScaleX.set(
          withDelay(180, withTiming(1, { duration: 380, easing: easeOut }))
        );

        // Staggered editorial caption
        subtitleOpacity.set(
          withDelay(280, withTiming(1, { duration: 360, easing: easeOut }))
        );
        subtitleTranslateY.set(
          withDelay(280, withTiming(0, { duration: 360, easing: easeOut }))
        );

        footerOpacity.set(
          withDelay(380, withTiming(1, { duration: 360, easing: easeOut }))
        );
        footerTranslateY.set(
          withDelay(380, withTiming(0, { duration: 360, easing: easeOut }))
        );

        // Silky dissolve exit
        exitTimer = setTimeout(() => {
          contentExitY.set(
            withTiming(-14, { duration: 260, easing: Easing.out(Easing.quad) })
          );
          contentExitOpacity.set(
            withTiming(0, { duration: 260, easing: Easing.out(Easing.quad) })
          );
          overlayOpacity.set(
            withTiming(
              0,
              { duration: 340, easing: Easing.out(Easing.quad) },
              (finished) => {
                if (finished) {
                  runOnJS(handleComplete)();
                }
              }
            )
          );
        }, 1350);
      })
      .catch(() => {
        handleComplete();
      });

    return () => {
      active = false;
      if (exitTimer) clearTimeout(exitTimer);
    };
  }, [
    contentExitOpacity,
    contentExitY,
    dividerOpacity,
    dividerScaleX,
    emblemOpacity,
    emblemScale,
    emblemTranslateY,
    footerOpacity,
    footerTranslateY,
    innerHaloOpacity,
    innerHaloScale,
    onFinish,
    outerHaloOpacity,
    outerHaloScale,
    overlayOpacity,
    subtitleOpacity,
    subtitleTranslateY,
  ]);

  const overlayAnimStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const exitTransformStyle = useAnimatedStyle(() => ({
    opacity: contentExitOpacity.value,
    transform: [{ translateY: contentExitY.value }],
  }));

  const outerHaloStyle = useAnimatedStyle(() => ({
    opacity: outerHaloOpacity.value,
    transform: [{ scale: outerHaloScale.value }],
  }));

  const innerHaloStyle = useAnimatedStyle(() => ({
    opacity: innerHaloOpacity.value,
    transform: [{ scale: innerHaloScale.value }],
  }));

  const emblemAnimStyle = useAnimatedStyle(() => ({
    opacity: emblemOpacity.value,
    transform: [
      { translateY: emblemTranslateY.value },
      { scale: emblemScale.value },
    ],
  }));

  const dividerAnimStyle = useAnimatedStyle(() => ({
    opacity: dividerOpacity.value,
    transform: [{ scaleX: dividerScaleX.value }],
  }));

  const subtitleAnimStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{ translateY: subtitleTranslateY.value }],
  }));

  const footerAnimStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value * contentExitOpacity.value,
    transform: [{ translateY: footerTranslateY.value + contentExitY.value }],
  }));

  const outerRingBg = isDark
    ? 'rgba(228, 118, 77, 0.06)'
    : 'rgba(185, 77, 37, 0.05)';
  const outerRingBorder = isDark
    ? 'rgba(228, 118, 77, 0.14)'
    : 'rgba(185, 77, 37, 0.12)';
  const innerRingBg = isDark
    ? 'rgba(228, 118, 77, 0.09)'
    : 'rgba(185, 77, 37, 0.08)';
  const innerRingBorder = isDark
    ? 'rgba(228, 118, 77, 0.22)'
    : 'rgba(185, 77, 37, 0.17)';

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        { backgroundColor: theme.canvas },
        overlayAnimStyle,
      ]}>
      <Animated.View style={[styles.centerBlock, exitTransformStyle]}>
        <View style={styles.emblemStage}>
          <Animated.View
            style={[
              styles.outerHalo,
              { backgroundColor: outerRingBg, borderColor: outerRingBorder },
              outerHaloStyle,
            ]}
          />
          <Animated.View
            style={[
              styles.innerHalo,
              { backgroundColor: innerRingBg, borderColor: innerRingBorder },
              innerHaloStyle,
            ]}
          />

          <Animated.View style={[styles.emblemWrap, emblemAnimStyle]}>
            <BrandLogo width={252} />
          </Animated.View>
        </View>

        <Animated.View style={[styles.dividerRow, dividerAnimStyle]}>
          <View
            style={[
              styles.dividerLine,
              { backgroundColor: theme.accentTerracotta },
            ]}
          />
          <View
            style={[
              styles.dividerDiamond,
              { backgroundColor: theme.accentTerracotta },
            ]}
          />
          <View
            style={[
              styles.dividerLine,
              { backgroundColor: theme.accentTerracotta },
            ]}
          />
        </Animated.View>

        <Animated.View style={subtitleAnimStyle}>
          <Text style={[styles.tagline, { color: theme.textSecondary }]}>
            চিরায়ত বাংলা সাহিত্যের আসর
          </Text>
        </Animated.View>
      </Animated.View>

      <Animated.View
        style={[
          styles.footer,
          { bottom: Math.max(insets.bottom, 20) + 18 },
          footerAnimStyle,
        ]}>
        <View
          style={[
            styles.versionPill,
            {
              backgroundColor: theme.surface,
              borderColor: theme.borderSubtle,
            },
          ]}>
          <Text style={[styles.versionText, { color: theme.accentTerracotta }]}>
            সংস্করণ {banglaVersion}
          </Text>
        </View>
        <Text style={[styles.offlineCaption, { color: theme.textMuted }]}>
          সম্পূর্ণ অফলাইন পাঠাগার
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emblemStage: {
    width: 312,
    height: 164,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerHalo: {
    position: 'absolute',
    width: 312,
    height: 156,
    borderRadius: 78,
    borderWidth: StyleSheet.hairlineWidth,
  },
  innerHalo: {
    position: 'absolute',
    width: 274,
    height: 132,
    borderRadius: 66,
    borderWidth: StyleSheet.hairlineWidth,
  },
  emblemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    marginBottom: 12,
  },
  dividerLine: {
    width: 22,
    height: 2,
    borderRadius: 1,
  },
  dividerDiamond: {
    width: 6,
    height: 6,
    borderRadius: 1.5,
    transform: [{ rotate: '45deg' }],
  },
  tagline: {
    fontFamily: FONTS.serifMedium,
    fontSize: 13.5,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    gap: 6,
  },
  versionPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  versionText: {
    fontFamily: FONTS.serifBold,
    fontSize: 12,
    textAlign: 'center',
  },
  offlineCaption: {
    fontFamily: FONTS.serifMedium,
    fontSize: 11.5,
    textAlign: 'center',
  },
});
