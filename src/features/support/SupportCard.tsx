/**
 * Calm message and support lines (research/B-habits-food.md §5.4, rules 27 and 30).
 * Only numbers checked on an official page are listed; see SUPPORT_CHECKED_ON.
 */
import type { ReactNode } from 'react';

import { strings, SUPPORT_CHECKED_ON } from '@/content/strings.en';
import { AppText, Card } from '@/ui/components';

export function SupportCard({ children }: { children?: ReactNode }) {
  const s = strings.support;
  return (
    <Card>
      <AppText variant="headline">{s.heading}</AppText>
      <AppText>{s.body}</AppText>
      <AppText variant="label">{s.lines}</AppText>
      <AppText>{s.danger}</AppText>
      <AppText variant="caption" muted>
        {s.checked(SUPPORT_CHECKED_ON)}
      </AppText>
      {children}
    </Card>
  );
}
