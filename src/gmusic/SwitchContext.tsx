import React, { createContext, useContext } from 'react';
import type { ActiveService } from '../App';

interface GmusicSwitchCtx {
  activeApp: ActiveService;
  onSwitchApp: (app: ActiveService) => void;
}

export const GmusicSwitchContext = createContext<GmusicSwitchCtx>({
  activeApp: 'kaito-music',
  onSwitchApp: () => {},
});

export const GmusicServiceSelect: React.FC<{ compact?: boolean }> = () => null;
