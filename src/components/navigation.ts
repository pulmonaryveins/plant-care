import { router } from 'expo-router';

/** router.back(), or Today when there is no history (e.g. the page was reloaded or opened from a link). */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
