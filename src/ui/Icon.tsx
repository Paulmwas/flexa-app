/**
 * The only place the app imports Font Awesome. Screens use names, not icon objects,
 * so swapping the icon library later is a one-file change. See docs/DECISIONS.md.
 * Font Awesome Free: icons CC BY 4.0, code MIT — credited on the About screen.
 */
import {
  faBackwardStep,
  faBell,
  faBellSlash,
  faCalendarDays,
  faCheck,
  faChartLine,
  faCircleCheck,
  faCloudArrowUp,
  faCommentDots,
  faDumbbell,
  faEllipsis,
  faFeather,
  faForwardStep,
  faGear,
  faHand,
  faHeartPulse,
  faHourglassHalf,
  faMinus,
  faMugHot,
  faPause,
  faPlay,
  faPlus,
  faRightLeft,
  faSun,
  faVolumeHigh,
  faVolumeXmark,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';

import { useTheme } from '@/ui/theme';
import { iconSize } from '@/ui/tokens';

export const icons = {
  today: faSun,
  plan: faCalendarDays,
  progress: faChartLine,
  settings: faGear,
  start: faPlay,
  resume: faPlay,
  pause: faPause,
  next: faForwardStep,
  previous: faBackwardStep,
  swap: faRightLeft,
  easier: faFeather,
  rest: faHourglassHalf,
  done: faCircleCheck,
  reminderOn: faBell,
  reminderOff: faBellSlash,
  stop: faHand, // pain / stop — always shown in danger colour
  health: faHeartPulse,
  soundOn: faVolumeHigh,
  soundOff: faVolumeXmark,
  coach: faCommentDots,
  shortSession: faMugHot,
  equipment: faDumbbell,
  more: faEllipsis,
  close: faXmark,
  check: faCheck,
  minus: faMinus,
  plus: faPlus,
  sync: faCloudArrowUp,
} as const;

export type IconName = keyof typeof icons;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  testID?: string;
};

/** Decorative by default: give the surrounding button an accessibilityLabel. */
export function Icon({ name, size = iconSize.default, color, testID }: Props) {
  const { colors } = useTheme();
  return (
    <FontAwesomeIcon
      icon={icons[name]}
      size={size}
      color={color ?? colors.text}
      testID={testID}
    />
  );
}
