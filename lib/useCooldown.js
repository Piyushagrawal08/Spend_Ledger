'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * A countdown that keeps an email-sending button from being pressed again
 * too soon — part of keeping the app's email use small.
 *
 * @param {number} seconds - How long one cooldown lasts.
 * @returns {[number, () => void]} Seconds still to wait (0 when ready), and a
 *   function that starts a new cooldown.
 */
export function useCooldown(seconds) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (remaining <= 0) return undefined;
    const timer = setTimeout(() => setRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  const start = useCallback(() => setRemaining(seconds), [seconds]);

  return [remaining, start];
}
