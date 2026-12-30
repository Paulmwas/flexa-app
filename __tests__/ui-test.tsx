import { fireEvent, render, screen } from '@testing-library/react-native';

import { icons } from '@/ui/Icon';
import { getThemePreference } from '@/services/preferences';
import { AppText, Button } from '@/ui/components';
import { resolveScheme, ThemeProvider, useTheme } from '@/ui/theme';
import { palettes } from '@/ui/tokens';

describe('resolveScheme', () => {
  it('follows an explicit choice', () => {
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('dark', 'light')).toBe('dark');
  });
  it('follows the system when set to system, defaulting to dark', () => {
    expect(resolveScheme('system', 'light')).toBe('light');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('dark');
  });
});

describe('icons', () => {
  it('never uses the fire icon (implies burning calories)', () => {
    for (const def of Object.values(icons)) expect(def.iconName).not.toBe('fire');
  });
});

function ThemeProbe() {
  const { scheme, colors, setPreference } = useTheme();
  return (
    <>
      <AppText testID="scheme">{scheme}</AppText>
      <AppText testID="bg">{colors.bg}</AppText>
      <Button label="Light" onPress={() => setPreference('light')} testID="to-light" />
    </>
  );
}

describe('ThemeProvider', () => {
  it('switches to light and stores the choice', async () => {
    await render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByTestId('to-light'));
    expect(screen.getByTestId('scheme')).toHaveTextContent('light');
    expect(screen.getByTestId('bg')).toHaveTextContent(palettes.light.bg);
    expect(getThemePreference()).toBe('light');
  });
});

describe('Button', () => {
  it('is an accessible button with its label and calls onPress', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <Button label="Start" icon="start" onPress={onPress} />
      </ThemeProvider>,
    );
    const btn = screen.getByRole('button', { name: 'Start' });
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await render(
      <ThemeProvider>
        <Button label="Start" onPress={onPress} disabled />
      </ThemeProvider>,
    );
    fireEvent.press(screen.getByRole('button', { name: 'Start' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});
