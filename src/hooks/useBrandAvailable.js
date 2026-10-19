import { useEffect, useState } from 'react';
import { brandAvailable } from '../data/brand';

/** true/false quando já se sabe se os arquivos da marca estão no bucket; null enquanto confere */
export function useBrandAvailable() {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    let alive = true;
    brandAvailable().then((v) => { if (alive) setOk(v); });
    return () => { alive = false; };
  }, []);
  return ok;
}
