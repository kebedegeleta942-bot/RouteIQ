import React from 'react';
import { DISPATCH_TONE } from '../../../lib/dispatch';
import type { DispatchStatus } from '../../../types/routeiq';

export const DispatchPill: React.FC<{ s: DispatchStatus }> = ({ s }) => (
  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${DISPATCH_TONE[s]}`}>{s}</span>
);
