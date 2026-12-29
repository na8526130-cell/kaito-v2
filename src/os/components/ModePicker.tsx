import { Monitor, Smartphone } from 'lucide-react';
import { KaitoOsCrest } from '../AppIcons';
import { ROLE_LABELS } from '../registry';
import type { OsDeviceMode, OsUser } from '../types';

interface ModePickerProps {
  user: OsUser;
  onSelect: (mode: OsDeviceMode) => void;
}

export default function ModePicker({ user, onSelect }: ModePickerProps) {
  return (
    <div
      className="flex min-h-[100dvh] w-full flex-col items-center justify-center bg-[#08080A] px-4 py-10 text-[#F4F4F5]"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(8,8,10,0.45), rgba(8,8,10,0.72)), url('/src/assets/images/kaito_os_wallpaper_desktop_1798531514326.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div className="w-full max-w-2xl">
        <div className="flex flex-col items-center text-center">
          <KaitoOsCrest size={48} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-white font-display">
            表示モードを選択
          </h1>
          <p className="mt-1.5 text-sm text-[#D4D4D8]">
            {user.username} · {ROLE_LABELS[user.role]}（設定からいつでも切り替えできます）
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onSelect('desktop')}
            className="group flex flex-col items-start rounded-2xl border border-white/18 bg-[#111118]/58 p-6 text-left shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150 transition-colors hover:border-[#EF4444]/70 hover:bg-[#191216]/68 cursor-pointer"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DC2626]/20 text-[#EF4444]">
              <Monitor className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">パソコン版</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D4D4D8]">
              マルチウィンドウ・タスクバー・スタートメニュー。音楽を流しながら検索やゲームを同時に操作できます。
            </p>
          </button>

          <button
            type="button"
            onClick={() => onSelect('mobile')}
            className="group flex flex-col items-start rounded-2xl border border-white/18 bg-[#111118]/58 p-6 text-left shadow-[0_20px_50px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-2xl backdrop-saturate-150 transition-colors hover:border-[#EF4444]/70 hover:bg-[#191216]/68 cursor-pointer"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#DC2626]/20 text-[#EF4444]">
              <Smartphone className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">スマホ版</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D4D4D8]">
              片手で操作しやすいホーム画面とドック。全画面アプリ切り替えとバックグラウンド再生に対応します。
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
