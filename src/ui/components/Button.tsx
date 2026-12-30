import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { radius, space, touch } from '@/ui/tokens';

import { AppText } from './AppText';

/**
 * primary  — the ONE main action on a screen (orange).
 * secondary — outlined, for other actions.
 * quiet    — text-only, for low-pressure choices ("Not today").
 * danger   — stop / pain / delete only.
 */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  size?: 'regular' | 'start';
  disabled?: boolean;
  accessibilityHint?: string;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  size = 'regular',
  disabled,
  accessibilityHint,
  testID,
}: Props) {
  const { colors } = useTheme();

  const bg =
    variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  const fg =
    variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.bg : colors.text;
  const borderColor = variant === 'secondary' ? colors.border : 'transparent';
  const height = size === 'start' ? touch.startButton : variant === 'quiet' ? touch.min : touch.button;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'secondary' ? 2 : 0,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: variant === 'quiet' ? 'center' : 'stretch',
        },
      ]}>
      <View style={styles.row}>
        {icon ? <Icon name={icon} color={fg} size={size === 'start' ? 22 : 18} /> : null}
        <AppText variant={size === 'start' ? 'headline' : 'label'} color={fg} style={styles.text}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, maxWidth: '100%' },
  text: { flexShrink: 1, textAlign: 'center' },
});
