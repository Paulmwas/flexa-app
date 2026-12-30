import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { strings } from '@/content/strings.en';
import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { radius, space, touch } from '@/ui/tokens';

import { AppText } from './AppText';

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * Bottom sheet: a visible close button, Back closes it, and it never opens another sheet
 * (research/E-design.md §4).
 */
export function Sheet({ visible, title, onClose, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={strings.common.close} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: colors.surfaceRaised, paddingBottom: insets.bottom + space.lg },
        ]}>
        <View style={styles.header}>
          <AppText variant="headline" style={{ flex: 1 }}>
            {title}
          </AppText>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={strings.common.close}
            style={styles.close}>
            <Icon name="close" />
          </Pressable>
        </View>
        <View style={{ gap: space.sm }}>{children}</View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  close: { width: touch.min, height: touch.min, alignItems: 'center', justifyContent: 'center' },
});
