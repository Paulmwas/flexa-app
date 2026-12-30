import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/ui/theme';
import { fonts, type } from '@/ui/tokens';

export type TextVariant = 'display' | 'title' | 'headline' | 'body' | 'label' | 'caption';

const variantStyle = {
  display: { fontFamily: fonts.display, fontSize: type.display, lineHeight: type.display * 1.05 },
  title: { fontFamily: fonts.display, fontSize: type.title, lineHeight: type.title * 1.15 },
  headline: { fontFamily: fonts.bodySemi, fontSize: type.headline, lineHeight: type.headline * 1.3 },
  body: { fontFamily: fonts.body, fontSize: type.body, lineHeight: type.body * 1.4 },
  label: { fontFamily: fonts.bodyMedium, fontSize: type.label, lineHeight: type.label * 1.3 },
  caption: { fontFamily: fonts.body, fontSize: type.caption, lineHeight: type.caption * 1.35 },
} as const;

type Props = TextProps & { variant?: TextVariant; muted?: boolean; color?: string };

export function AppText({ variant = 'body', muted, color, style, ...rest }: Props) {
  const { colors } = useTheme();
  return (
    <Text
      {...rest}
      style={[variantStyle[variant], { color: color ?? (muted ? colors.textMuted : colors.text) }, style]}
    />
  );
}
