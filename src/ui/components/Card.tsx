import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View {...rest} style={[styles.card, { backgroundColor: colors.surface }, style]} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.sm },
});
