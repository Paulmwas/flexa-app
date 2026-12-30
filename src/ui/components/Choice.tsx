import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { radius, space, touch } from '@/ui/tokens';

import { AppText } from './AppText';

type Props = {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
  /** checkbox = multi-select, radio = single choice */
  role?: 'checkbox' | 'radio';
  testID?: string;
};

/** A large selectable card for onboarding and settings choices. */
export function OptionCard({ label, detail, selected, onPress, role = 'radio', testID }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={{ checked: selected, selected }}
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.card,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: colors.surface,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{label}</AppText>
        {detail ? (
          <AppText variant="label" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.check,
          { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' },
        ]}>
        {selected ? <Icon name="check" size={14} color={colors.onPrimary} /> : null}
      </View>
    </Pressable>
  );
}

/** A small toggle pill. */
export function Chip({ label, selected, onPress, testID }: Omit<Props, 'detail' | 'role'>) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      testID={testID}
      style={[
        styles.chip,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primary : 'transparent',
        },
      ]}>
      <AppText variant="label" color={selected ? colors.onPrimary : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: touch.button + 8,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  check: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
