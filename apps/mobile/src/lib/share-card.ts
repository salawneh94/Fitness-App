import type { RefObject } from 'react';
import { Platform, type View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

export type ShareOutcome = 'shared' | 'downloaded' | 'unavailable' | 'failed';

/**
 * Turn a view into a PNG and hand it to the phone's share sheet — Instagram, WhatsApp, Photos. On
 * the web, where there's no share sheet for files, it's downloaded instead.
 */
export async function shareView(ref: RefObject<View | null>, fileName: string): Promise<ShareOutcome> {
  if (!ref.current) return 'failed';
  try {
    if (Platform.OS === 'web') {
      const dataUri = await captureRef(ref, { format: 'png', quality: 1, result: 'data-uri' });
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = `${fileName}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return 'downloaded';
    }
    const uri = await captureRef(ref, { format: 'png', quality: 1, result: 'tmpfile' });
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your workout', UTI: 'public.png' });
    return 'shared';
  } catch {
    return 'failed';
  }
}
