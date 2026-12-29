import type { Controller, Config, Frame, ManagedPlugin } from '@mercuryworkshop/scramjet-controller';
import type { ScramjetHeaders as ScramjetHeadersType, Plugin as PluginType } from '@mercuryworkshop/scramjet';

declare global {
  interface Window {
    $scramjet: {
      ScramjetHeaders: typeof ScramjetHeadersType;
      Plugin: typeof PluginType;
      defaultConfig?: Record<string, unknown>;
    };
    $scramjetController: {
      Controller: typeof Controller;
      Frame: typeof Frame;
      ManagedPlugin: typeof ManagedPlugin;
      config: Config;
      versionInfo: { version: string; build: string; date: string };
    };
  }
}

export {};
