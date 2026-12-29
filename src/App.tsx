import KaitoOsApp from './os/KaitoOsApp';
import { isGasRuntime } from './utils/runtime';

export type ActiveService =
  | 'kaito-tube'
  | 'kaito-nico'
  | 'iptv'
  | 'kaito-music'
  | 'kaito-abema'
  | 'kaito-downloader'
  | 'kaito-bili'
  | 'kaito-instagram'
  | 'kaito-unblock'
  | 'kaito-line';

export { isGasRuntime };

export default function App() {
  return <KaitoOsApp />;
}
