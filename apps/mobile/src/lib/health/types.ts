import type { HealthSnapshot } from '@fittrack/shared';

/** The phone's health store: Apple Health on iOS, Health Connect on Android. */
export interface HealthProvider {
  /** "Apple Health" / "Health Connect" */
  name: string;
  /** Is there a health store on this device at all (Health Connect may need installing)? */
  isAvailable(): Promise<boolean>;
  /** Ask for read access. True when the person said yes (iOS never says whether reading was refused). */
  requestAccess(): Promise<boolean>;
  /** Everything from the last `days` days, in the app's terms. */
  read(days: number): Promise<HealthSnapshot>;
  /** Where to change what the app may read. */
  openSettings?(): void;
}
