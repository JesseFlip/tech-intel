import { useState, useEffect, useCallback } from 'react';

/**
 * Fetch the pipeline-written macro/market snapshot (public/macro-data.json).
 * The file is rebuilt daily by GitHub Actions; we re-poll hourly so an open tab
 * picks up a new deploy.
 */
async function loadMacroData() {
  const response = await fetch(`${import.meta.env.BASE_URL}macro-data.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`Failed to fetch macro data: ${response.status}`);
  const data = await response.json();
  if (!data) throw new Error('No macro data available');
  return data;
}

export function useMacroData(refreshInterval = 3600000) { // Default: 1 hour
  const [macroData, setMacroData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // State is only set inside async callbacks, never synchronously in an effect.
  const apply = useCallback((promise) => {
    promise
      .then((data) => {
        setMacroData(data);
        setError(null);
      })
      .catch((err) => {
        console.error('Error fetching macro data:', err);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    apply(loadMacroData());
    if (!refreshInterval || refreshInterval <= 0) return undefined;
    const interval = setInterval(() => apply(loadMacroData()), refreshInterval);
    return () => clearInterval(interval);
  }, [apply, refreshInterval]);

  const refresh = useCallback(() => {
    setLoading(true);
    apply(loadMacroData());
  }, [apply]);

  return {
    macroData,
    loading,
    error,
    lastUpdated: macroData?.last_updated ? new Date(macroData.last_updated) : null,
    refresh,
  };
}

export default useMacroData;
