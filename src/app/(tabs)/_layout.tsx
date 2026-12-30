import { Tabs } from 'expo-router';

import { strings } from '@/content/strings.en';
import { Icon, type IconName } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { fonts } from '@/ui/tokens';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: strings.tabs.today, icon: 'today' },
  { name: 'plan', title: strings.tabs.plan, icon: 'plan' },
  { name: 'progress', title: strings.tabs.progress, icon: 'progress' },
  { name: 'settings', title: strings.tabs.settings, icon: 'settings' },
];

export default function TabLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.divider,
          minHeight: 64,
        },
        tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 13 },
      }}>
      {tabs.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color }) => <Icon name={t.icon} color={String(color)} size={22} />,
          }}
        />
      ))}
    </Tabs>
  );
}
