import { StyleSheet, View, type ViewProps } from 'react-native';

import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

/**
 * A note from the coach or an offer: an amber edge, no box. Kept visibly different from
 * the session and its actions, so the page reads "what to do" first and "by the way" second.
 */
export function Notice({ style, children, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View {...rest} style={[styles.row, style]}>
      <View style={[styles.edge, { backgroundColor: colors.warning }]} />
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  edge: { width: 3, borderRadius: 2 },
  body: { flex: 1, gap: space.sm, paddingVertical: 2 },
});
