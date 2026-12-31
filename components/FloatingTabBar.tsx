import { AppText as Text } from '@/components/ui/AppText';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { RADIUS, TOUCH_TARGET } from '@/constants/design';
import { FONTS } from '@/constants/Typography';
import { useTabBlurTarget } from '@/context/TabBlurContext';
import { usePathshalaTheme } from '@/context/ThemeContext';
import { hapticSelection } from '@/utils/haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  type GestureResponderHandlers,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface FloatingTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
      };
    }
  >;
  navigation?: {
    emit?: (event: {
      type: string;
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented: boolean };
    navigate?: (name: string) => void;
  };
  navigateToTab?: (routeKey: string) => void;
}

const TAP_SPRING = {
  damping: 24,
  stiffness: 225,
  mass: 0.85,
};

const FOLLOW_SPRING = {
  damping: 28,
  stiffness: 420,
  mass: 0.6,
};

const SETTLE_SPRING = {
  damping: 24,
  stiffness: 215,
  mass: 0.82,
};

const LIFT_SPRING = {
  damping: 22,
  stiffness: 320,
  mass: 0.7,
};

const DRAG_SLOP = 5;
const MAX_OVERSCROLL = 4.5;
const VELOCITY_PROJECTION_MS = 85;
const MAX_RELEASE_VELOCITY = 1400;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function applyRubberBand(
  value: number,
  maxX: number,
  maxOverscroll = MAX_OVERSCROLL
): number {
  if (value < 0) {
    const over = -value;
    return -(maxOverscroll * (1 - 1 / (over / 36 + 1)));
  }
  if (value > maxX) {
    const over = value - maxX;
    return maxX + maxOverscroll * (1 - 1 / (over / 36 + 1));
  }
  return value;
}

function getTabMeta(routeName: string): {
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
  label: string;
} {
  if (routeName === 'browse') {
    return {
      activeIcon: 'search',
      inactiveIcon: 'search-outline',
      label: 'খুঁজুন',
    };
  }
  if (routeName === 'library') {
    return {
      activeIcon: 'bookmark',
      inactiveIcon: 'bookmark-outline',
      label: 'আমার বই',
    };
  }
  return {
    activeIcon: 'book',
    inactiveIcon: 'book-outline',
    label: 'পাঠাগার',
  };
}

interface TabItemProps {
  index: number;
  routeName: string;
  isFocused: boolean;
  displayLabel: string;
  indicatorX: SharedValue<number>;
  tabWidthSV: SharedValue<number>;
  focusedIndexSV: SharedValue<number>;
  reduceMotionSV: SharedValue<boolean>;
  activeIconColor: string;
  inactiveIconColor: string;
  activeLabelColor: string;
  inactiveLabelColor: string;
  onPress: () => void;
}

function TabItem({
  index,
  routeName,
  isFocused,
  displayLabel,
  indicatorX,
  tabWidthSV,
  focusedIndexSV,
  reduceMotionSV,
  activeIconColor,
  inactiveIconColor,
  activeLabelColor,
  inactiveLabelColor,
  onPress,
}: TabItemProps) {
  const meta = getTabMeta(routeName);
  const labelText = displayLabel.replace(/ /g, '\u00A0');

  const contentScaleStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const progress = width > 0 ? indicatorX.value / width : focusedIndexSV.value;
    const active = Math.max(0, Math.min(1, 1 - Math.abs(progress - index)));
    const scale = reduceMotionSV.value ? 1 : 1 + active * 0.035;
    return {
      transform: [{ scale }],
    };
  });

  const activeIconStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const progress = width > 0 ? indicatorX.value / width : focusedIndexSV.value;
    const active = Math.max(0, Math.min(1, 1 - Math.abs(progress - index)));
    const scale = reduceMotionSV.value ? 1 : 0.9 + active * 0.1;
    return {
      opacity: active,
      transform: [{ scale }],
    };
  });

  const inactiveIconStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const progress = width > 0 ? indicatorX.value / width : focusedIndexSV.value;
    const active = Math.max(0, Math.min(1, 1 - Math.abs(progress - index)));
    const scale = reduceMotionSV.value ? 1 : 1 - active * 0.04;
    return {
      opacity: 1 - active,
      transform: [{ scale }],
    };
  });

  const activeLabelStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const progress = width > 0 ? indicatorX.value / width : focusedIndexSV.value;
    const active = Math.max(0, Math.min(1, 1 - Math.abs(progress - index)));
    return {
      opacity: active,
    };
  });

  const inactiveLabelStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const progress = width > 0 ? indicatorX.value / width : focusedIndexSV.value;
    const active = Math.max(0, Math.min(1, 1 - Math.abs(progress - index)));
    return {
      opacity: 1 - active,
    };
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={displayLabel}
      style={({ pressed }) => [
        styles.tabButton,
        pressed && styles.tabButtonPressed,
      ]}>
      <Animated.View style={[styles.tabContent, contentScaleStyle]}>
        <View style={styles.iconStack} pointerEvents="none">
          <Animated.View style={[styles.iconLayer, inactiveIconStyle]}>
            <Ionicons name={meta.inactiveIcon} size={19} color={inactiveIconColor} />
          </Animated.View>
          <Animated.View
            accessible={false}
            importantForAccessibility="no"
            aria-hidden
            style={[styles.iconLayer, activeIconStyle]}>
            <Ionicons name={meta.activeIcon} size={19} color={activeIconColor} />
          </Animated.View>
        </View>

        <View style={styles.labelStack} pointerEvents="none">
          <Animated.View style={inactiveLabelStyle}>
            <Text
              numberOfLines={1}
              textBreakStrategy="simple"
              style={[
                styles.tabLabel,
                {
                  color: inactiveLabelColor,
                  fontFamily: FONTS.serifMedium,
                },
              ]}>
              {labelText}
            </Text>
          </Animated.View>
          <Animated.View
            accessible={false}
            importantForAccessibility="no"
            aria-hidden
            style={[styles.labelActiveLayer, activeLabelStyle]}>
            <Text
              numberOfLines={1}
              textBreakStrategy="simple"
              style={[
                styles.tabLabel,
                {
                  color: activeLabelColor,
                  fontFamily: FONTS.serifBold,
                },
              ]}>
              {labelText}
            </Text>
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  );
}

export function FloatingTabBar({
  state,
  descriptors,
  navigation,
  navigateToTab,
}: FloatingTabBarProps) {
  const { theme, isDark } = usePathshalaTheme();
  const { activeBlurTarget } = useTabBlurTarget();
  const insets = useSafeAreaInsets();
  const [rowWidth, setRowWidth] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  const routeCount = Math.max(1, state.routes.length);
  const tabWidth = rowWidth > 0 ? rowWidth / routeCount : 0;

  const [panHandlers, setPanHandlers] = useState<
    GestureResponderHandlers | undefined
  >(undefined);

  const rowRef = useRef<ComponentRef<typeof View> | null>(null);
  const rowPageXRef = useRef<number | null>(null);
  const hasInitializedLayoutRef = useRef(false);
  const prevTabWidthRef = useRef(0);
  const pendingTargetIndexRef = useRef<number | null>(null);
  const idleStretchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    mode: 'direct' | 'follow';
    startPillX: number;
    anchorPillX: number;
    anchorDx: number;
    startTouchXInRow: number | null;
    lastTargetX: number;
    lastDx: number;
    lastHapticIndex: number;
  }>({
    active: false,
    mode: 'direct',
    startPillX: 0,
    anchorPillX: 0,
    anchorDx: 0,
    startTouchXInRow: null,
    lastTargetX: 0,
    lastDx: 0,
    lastHapticIndex: state.index,
  });

  const indicatorX = useSharedValue(0);
  const tabWidthSV = useSharedValue(0);
  const routeCountSV = useSharedValue(routeCount);
  const focusedIndexSV = useSharedValue(state.index);
  const reduceMotionSV = useSharedValue(false);
  const dragActiveSV = useSharedValue(0);
  const stretchSV = useSharedValue(0);

  const latestRef = useRef({
    state,
    routeCount,
    tabWidth,
    reduceMotion,
    navigation,
    navigateToTab,
  });

  useEffect(() => {
    latestRef.current = {
      state,
      routeCount,
      tabWidth,
      reduceMotion,
      navigation,
      navigateToTab,
    };
  });

  useEffect(() => {
    tabWidthSV.set(tabWidth);
    routeCountSV.set(routeCount);
    focusedIndexSV.set(state.index);
    reduceMotionSV.set(reduceMotion);
  }, [
    tabWidth,
    routeCount,
    state.index,
    reduceMotion,
    tabWidthSV,
    routeCountSV,
    focusedIndexSV,
    reduceMotionSV,
  ]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (active) setReduceMotion(Boolean(enabled));
    });
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => setReduceMotion(Boolean(enabled))
    );
    return () => {
      active = false;
      sub?.remove();
    };
  }, []);

  const measureRowWindowX = useCallback(() => {
    rowRef.current?.measureInWindow((x) => {
      if (typeof x === 'number' && Number.isFinite(x)) {
        rowPageXRef.current = x;
      }
    });
  }, []);

  useEffect(() => {
    if (tabWidth <= 0) return;
    const nextX = state.index * tabWidth;
    const widthChanged = Math.abs(prevTabWidthRef.current - tabWidth) > 0.5;
    prevTabWidthRef.current = tabWidth;

    if (!hasInitializedLayoutRef.current) {
      hasInitializedLayoutRef.current = true;
      indicatorX.set(nextX);
      return;
    }

    if (dragStateRef.current.active) {
      return;
    }

    if (widthChanged) {
      pendingTargetIndexRef.current = null;
      cancelAnimation(indicatorX);
      indicatorX.set(nextX);
      stretchSV.set(0);
      return;
    }

    if (pendingTargetIndexRef.current === state.index) {
      pendingTargetIndexRef.current = null;
      return;
    }
    pendingTargetIndexRef.current = null;

    if (reduceMotion) {
      cancelAnimation(indicatorX);
      indicatorX.set(nextX);
      stretchSV.set(0);
      return;
    }

    const currentX = indicatorX.get();
    const distance = Math.abs(nextX - currentX);

    indicatorX.set(withSpring(nextX, TAP_SPRING));
    if (distance > tabWidth * 0.25) {
      stretchSV.set(
        withSequence(
          withTiming(Math.min(0.65, distance / (tabWidth * 2)), {
            duration: 90,
          }),
          withSpring(0, SETTLE_SPRING)
        )
      );
    }
  }, [state.index, tabWidth, reduceMotion, indicatorX, stretchSV]);

  const emitAndNavigateToIndex = useCallback((targetIndex: number): boolean => {
    const {
      state: currentState,
      navigation: currentNav,
      navigateToTab: currentNavigateToTab,
    } = latestRef.current;
    const route = currentState.routes[targetIndex];
    if (!route) return false;
    const isFocused = currentState.index === targetIndex;

    if (currentNav?.emit) {
      const event = currentNav.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (event?.defaultPrevented) {
        return false;
      }

      if (!isFocused) {
        if (currentNav.navigate) {
          currentNav.navigate(route.name);
        } else if (currentNavigateToTab) {
          currentNavigateToTab(route.key);
        }
      }
      return true;
    }

    if (!isFocused) {
      if (currentNavigateToTab) {
        currentNavigateToTab(route.key);
      } else if (currentNav?.navigate) {
        currentNav.navigate(route.name);
      }
    }
    return true;
  }, []);

  const settleAfterGesture = useCallback(
    (targetIndex: number, velocityPxPerSec: number) => {
      const {
        state: currentState,
        tabWidth: currentTabWidth,
        reduceMotion: isReduced,
      } = latestRef.current;
      if (currentTabWidth <= 0) return;

      const didNavigate =
        targetIndex !== currentState.index
          ? emitAndNavigateToIndex(targetIndex)
          : true;
      const finalIndex = didNavigate ? targetIndex : currentState.index;
      const targetX = finalIndex * currentTabWidth;

      pendingTargetIndexRef.current =
        finalIndex !== currentState.index ? finalIndex : null;

      if (isReduced) {
        indicatorX.set(targetX);
        dragActiveSV.set(0);
        stretchSV.set(0);
        return;
      }

      const clampedVelocity = clamp(
        velocityPxPerSec,
        -MAX_RELEASE_VELOCITY,
        MAX_RELEASE_VELOCITY
      );

      indicatorX.set(
        withSpring(targetX, {
          ...SETTLE_SPRING,
          velocity: clampedVelocity,
        })
      );
      dragActiveSV.set(withSpring(0, LIFT_SPRING));
      stretchSV.set(withSpring(0, SETTLE_SPRING));
    },
    [dragActiveSV, emitAndNavigateToIndex, indicatorX, stretchSV]
  );

  useEffect(() => {
    const clearStretchTimer = () => {
      if (idleStretchTimerRef.current) {
        clearTimeout(idleStretchTimerRef.current);
        idleStretchTimerRef.current = null;
      }
    };

    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onStartShouldSetPanResponderCapture: () => false,
      onMoveShouldSetPanResponder: (_, gs) => {
        const { tabWidth: currentTabWidth, routeCount: count } =
          latestRef.current;
        if (currentTabWidth <= 0 || count < 2) return false;
        return (
          Math.abs(gs.dx) > DRAG_SLOP &&
          Math.abs(gs.dx) > Math.abs(gs.dy) * 1.1
        );
      },
      onMoveShouldSetPanResponderCapture: (_, gs) => {
        const { tabWidth: currentTabWidth, routeCount: count } =
          latestRef.current;
        if (currentTabWidth <= 0 || count < 2) return false;
        return (
          Math.abs(gs.dx) > DRAG_SLOP &&
          Math.abs(gs.dx) > Math.abs(gs.dy) * 1.1
        );
      },
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,

      onPanResponderGrant: (evt, gs) => {
        const {
          state: currentState,
          tabWidth: currentTabWidth,
          routeCount: count,
          reduceMotion: isReduced,
        } = latestRef.current;
        if (currentTabWidth <= 0 || count < 2) return;

        clearStretchTimer();
        cancelAnimation(indicatorX);
        const startPillX = indicatorX.get();
        const maxX = (count - 1) * currentTabWidth;
        const rowPageX = rowPageXRef.current;
        const startTouchXInRow =
          rowPageX !== null ? evt.nativeEvent.pageX - gs.dx - rowPageX : null;

        const touchedActivePill =
          startTouchXInRow === null ||
          (startTouchXInRow >= startPillX - 8 &&
            startTouchXInRow <= startPillX + currentTabWidth + 8);

        dragStateRef.current = {
          active: true,
          mode: touchedActivePill ? 'direct' : 'follow',
          startPillX,
          anchorPillX: startPillX,
          anchorDx: gs.dx,
          startTouchXInRow,
          lastTargetX: clamp(startPillX, 0, maxX),
          lastDx: gs.dx,
          lastHapticIndex: currentState.index,
        };

        measureRowWindowX();

        if (!isReduced) {
          dragActiveSV.set(withSpring(1, LIFT_SPRING));
        }

        if (touchedActivePill) {
          const rawX = startPillX + gs.dx;
          const nextX = isReduced
            ? clamp(rawX, 0, maxX)
            : applyRubberBand(rawX, maxX);
          indicatorX.set(nextX);
          dragStateRef.current.lastTargetX = clamp(rawX, 0, maxX);
        } else if (startTouchXInRow !== null) {
          const target = clamp(
            startTouchXInRow + gs.dx - currentTabWidth / 2,
            0,
            maxX
          );
          dragStateRef.current.lastTargetX = target;
          if (isReduced) {
            indicatorX.set(target);
          } else {
            indicatorX.set(withSpring(target, FOLLOW_SPRING));
          }
        }
      },

      onPanResponderMove: (_evt, gs) => {
        const drag = dragStateRef.current;
        const {
          tabWidth: currentTabWidth,
          routeCount: count,
          reduceMotion: isReduced,
        } = latestRef.current;
        if (!drag.active || currentTabWidth <= 0 || count < 2) return;

        const maxX = (count - 1) * currentTabWidth;
        let targetForHaptic = drag.lastTargetX;

        if (drag.mode === 'follow' && drag.startTouchXInRow !== null) {
          const rawFollow =
            drag.startTouchXInRow + gs.dx - currentTabWidth / 2;
          const clampedFollow = clamp(rawFollow, 0, maxX);
          drag.lastTargetX = clampedFollow;
          targetForHaptic = clampedFollow;

          if (isReduced) {
            indicatorX.set(clampedFollow);
            drag.mode = 'direct';
            drag.anchorPillX = clampedFollow;
            drag.anchorDx = gs.dx;
          } else if (Math.abs(clampedFollow - indicatorX.get()) <= 3) {
            drag.mode = 'direct';
            drag.anchorPillX = clampedFollow;
            drag.anchorDx = gs.dx;
            indicatorX.set(applyRubberBand(rawFollow, maxX));
          } else {
            indicatorX.set(withSpring(clampedFollow, FOLLOW_SPRING));
          }
        } else {
          const rawX = drag.anchorPillX + (gs.dx - drag.anchorDx);
          const nextX = isReduced
            ? clamp(rawX, 0, maxX)
            : applyRubberBand(rawX, maxX);
          indicatorX.set(nextX);
          drag.lastTargetX = clamp(rawX, 0, maxX);
          targetForHaptic = drag.lastTargetX;
        }

        if (!isReduced) {
          const stepSpeed = Math.abs(gs.dx - drag.lastDx);
          const stretchTarget = clamp(stepSpeed / 14, 0, 1);
          stretchSV.set(withTiming(stretchTarget, { duration: 70 }));
          clearStretchTimer();
          idleStretchTimerRef.current = setTimeout(() => {
            stretchSV.set(withSpring(0, SETTLE_SPRING));
            idleStretchTimerRef.current = null;
          }, 65);
        }
        drag.lastDx = gs.dx;

        const hoveredIndex = clamp(
          Math.round(targetForHaptic / currentTabWidth),
          0,
          count - 1
        );
        if (hoveredIndex !== drag.lastHapticIndex) {
          drag.lastHapticIndex = hoveredIndex;
          hapticSelection();
        }
      },

      onPanResponderRelease: (_evt, gs) => {
        const drag = dragStateRef.current;
        if (!drag.active) return;
        drag.active = false;
        clearStretchTimer();

        const {
          tabWidth: currentTabWidth,
          routeCount: count,
          reduceMotion: isReduced,
        } = latestRef.current;
        if (currentTabWidth <= 0 || count < 2) return;

        const baseX =
          drag.mode === 'follow' ? drag.lastTargetX : indicatorX.get();
        const projectedX = isReduced
          ? baseX
          : baseX + gs.vx * VELOCITY_PROJECTION_MS;
        const targetIndex = clamp(
          Math.round(projectedX / currentTabWidth),
          0,
          count - 1
        );

        settleAfterGesture(targetIndex, gs.vx * 1000);
      },

      onPanResponderTerminate: () => {
        const drag = dragStateRef.current;
        if (!drag.active) return;
        drag.active = false;
        clearStretchTimer();
        settleAfterGesture(latestRef.current.state.index, 0);
      },
    });

    setPanHandlers(responder.panHandlers);

    return () => {
      clearStretchTimer();
    };
  }, [dragActiveSV, indicatorX, measureRowWindowX, settleAfterGesture, stretchSV]);

  const indicatorStyle = useAnimatedStyle(() => {
    const width = tabWidthSV.value;
    const count = routeCountSV.value;
    const maxX = Math.max(0, (count - 1) * width);
    const x = indicatorX.value;

    if (reduceMotionSV.value || width <= 0) {
      return {
        transform: [{ translateX: x }],
      };
    }

    let edgeSquish = 0;
    if (x < 0) {
      edgeSquish = Math.min(1, -x / MAX_OVERSCROLL);
    } else if (x > maxX) {
      edgeSquish = Math.min(1, (x - maxX) / MAX_OVERSCROLL);
    }

    const lift = dragActiveSV.value;
    const stretch = stretchSV.value;

    const scaleX = 1 + lift * 0.028 + stretch * 0.025 - edgeSquish * 0.036;
    const scaleY = 1 + lift * 0.022 - stretch * 0.018 + edgeSquish * 0.03;

    return {
      transform: [{ translateX: x }, { scaleX }, { scaleY }],
    };
  });

  const sheenStyle = useAnimatedStyle(() => ({
    opacity: (isDark ? 0.52 : 0.72) + dragActiveSV.value * 0.18,
  }));

  const handleRowLayout = (e: LayoutChangeEvent) => {
    const nextWidth = e.nativeEvent.layout.width;
    if (nextWidth > 0 && Math.abs(nextWidth - rowWidth) > 0.5) {
      setRowWidth(nextWidth);
    }
    measureRowWindowX();
  };

  const activePillBg = isDark
    ? 'rgba(228, 118, 77, 0.24)'
    : 'rgba(185, 77, 37, 0.14)';

  return (
    <View
      style={[
        styles.floatingContainer,
        { bottom: Math.max(insets.bottom, 10) + 8 },
      ]}
      pointerEvents="box-none">
      <GlassSurface
        radius={RADIUS.pill}
        intensity={78}
        elevation="e2"
        blurTarget={activeBlurTarget}
        style={styles.dockOuter}
        contentStyle={styles.dockPadding}>
        <View
          ref={rowRef}
          style={[styles.tabsRow, webDragStyle]}
          onLayout={handleRowLayout}
          {...(panHandlers ?? {})}>
          {tabWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              accessible={false}
              importantForAccessibility="no-hide-descendants"
              style={[
                styles.slidingIndicator,
                {
                  width: tabWidth,
                  backgroundColor: activePillBg,
                  borderTopColor: theme.glassRimTop,
                  borderLeftColor: theme.glassRimTop,
                  borderRightColor: theme.glassRimBottom,
                  borderBottomColor: theme.glassRimBottom,
                },
                indicatorStyle,
              ]}>
              <Animated.View
                style={[
                  styles.pillTopSheen,
                  { backgroundColor: theme.glassSheen },
                  sheenStyle,
                ]}
              />
            </Animated.View>
          ) : null}

          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const meta = getTabMeta(route.name);
            const displayLabel = options.title ?? meta.label;

            const onPress = () => {
              hapticSelection();
              emitAndNavigateToIndex(index);
            };

            return (
              <TabItem
                key={route.key}
                index={index}
                routeName={route.name}
                isFocused={isFocused}
                displayLabel={displayLabel}
                indicatorX={indicatorX}
                tabWidthSV={tabWidthSV}
                focusedIndexSV={focusedIndexSV}
                reduceMotionSV={reduceMotionSV}
                activeIconColor={theme.accentTerracotta}
                inactiveIconColor={theme.textMuted}
                activeLabelColor={theme.accentTerracotta}
                inactiveLabelColor={theme.textSecondary}
                onPress={onPress}
              />
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}

const webDragStyle = Platform.select<ViewStyle>({
  web: {
    userSelect: 'none',
    touchAction: 'none',
    cursor: 'pointer',
  } as ViewStyle,
  default: {},
});

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockOuter: {
    width: 276,
    maxWidth: '100%',
  },
  dockPadding: {
    paddingVertical: 4,
    paddingHorizontal: 5,
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  slidingIndicator: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  pillTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '44%',
  },
  tabButton: {
    flex: 1,
    minHeight: TOUCH_TARGET.min,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabButtonPressed: {
    opacity: 0.82,
  },
  tabContent: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconStack: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelStack: {
    width: '100%',
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelActiveLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    width: '100%',
    textAlign: 'center',
    fontSize: 11.5,
    lineHeight: 19,
  },
});
