// Props every settings section receives.
import type { Settings, SettingsPatch } from '../../api/settings';

export interface SectionProps {
  settings: Settings;
  patch: (p: SettingsPatch) => Promise<Settings | undefined>;
}
