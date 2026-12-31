import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { usePathshalaTheme } from '@/context/ThemeContext';

const LOGO_LIGHT = require('@/assets/images/brand/logo-light.png');
const LOGO_DARK = require('@/assets/images/brand/logo-dark.png');

export const BRAND_LOGO_ASPECT_RATIO = 768 / 336;

export interface BrandLogoProps {
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
}

export function BrandLogo({
  width,
  height,
  style,
  imageStyle,
  accessibilityLabel = 'পাঠশালা — নির্মল বাংলা সাহিত্যের আসর',
}: BrandLogoProps) {
  const { isDark } = usePathshalaTheme();

  let resolvedWidth = width;
  let resolvedHeight = height;

  if (resolvedWidth != null && resolvedHeight == null) {
    resolvedHeight = resolvedWidth / BRAND_LOGO_ASPECT_RATIO;
  } else if (resolvedHeight != null && resolvedWidth == null) {
    resolvedWidth = resolvedHeight * BRAND_LOGO_ASPECT_RATIO;
  } else if (resolvedWidth == null && resolvedHeight == null) {
    resolvedHeight = 48;
    resolvedWidth = resolvedHeight * BRAND_LOGO_ASPECT_RATIO;
  }

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.frame,
        {
          width: resolvedWidth,
          height: resolvedHeight,
        },
        style,
      ]}>
      <Image
        source={isDark ? LOGO_DARK : LOGO_LIGHT}
        resizeMode="contain"
        fadeDuration={0}
        style={[styles.image, imageStyle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
