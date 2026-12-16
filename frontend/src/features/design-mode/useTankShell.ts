import { useEffect, useState } from 'react';
import type { Equipment } from './catalog';
import { loadDesignModel } from './designGlb';
import { findTank3qShell } from './tankShell';

export function useTankShell(item: Equipment | undefined) {
  const assetId = item?.modelAsset?.id;
  const [supportedAsset, setSupportedAsset] = useState<string>();
  useEffect(() => {
    if (!assetId) return;
    let active = true;
    loadDesignModel(assetId).then(model => {
      if (active) setSupportedAsset(findTank3qShell(model) ? assetId : undefined);
    }).catch(() => { if (active) setSupportedAsset(undefined); });
    return () => { active = false; };
  }, [assetId]);
  return item?.kind === 'tank3q' || item?.kind === 'ediTapWater' || (assetId !== undefined && assetId === supportedAsset);
}
