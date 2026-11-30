import { useSettingsContext, ReminderSettings } from './SettingsContext';

export type { ReminderSettings };

export const useSettings = () => {
  return useSettingsContext();
};
