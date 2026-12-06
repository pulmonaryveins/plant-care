import { useEffect, useState } from 'react';

import { getPhotoUri } from './photoStore';

/** Resolves a stored photo's display URI (async on web). Undefined while loading or when there is no photo. */
export function usePhotoUri(name: string | null | undefined): string | undefined {
  const [uri, setUri] = useState<{ name: string; uri: string }>();
  useEffect(() => {
    if (!name) return;
    let alive = true;
    getPhotoUri(name).then(
      (u) => alive && setUri({ name, uri: u }),
      () => undefined, // missing photo: show the illustration instead
    );
    return () => {
      alive = false;
    };
  }, [name]);
  return name && uri?.name === name ? uri.uri : undefined;
}
