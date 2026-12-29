import { useState } from 'react';
import { KaitoOsCrest } from '../AppIcons';

interface TermsGateProps {
  onAccept: () => void;
}

export default function TermsGate({ onAccept }: TermsGateProps) {
  const [checked, setChecked] = useState(false);

  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#08080A] px-4 py-8 text-[#F4F4F5]">
      <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-[#111114] p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-3 pb-5 border-b border-white/[0.08]">
          <KaitoOsCrest size={34} />
          <h1 className="text-xl font-bold tracking-tight text-white font-display">
            kaito-os 利用規約
          </h1>
        </div>

        <div className="mt-5 max-h-[52vh] space-y-5 overflow-y-auto pr-2 text-sm leading-relaxed text-[#D4D4D8]">
          <p>
            kaito-os を利用する前に、以下の利用規約を確認し同意してください。同意しない場合は本サービスを利用できません。
          </p>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-white">1. アカウントとデータ管理</h2>
            <p className="text-[#A1A1AA]">
              登録時に必要なユーザーIDとユーザー名は重複不可で管理されます。パスワードは暗号化ハッシュとして保存されます。利用状況・設定・制作アプリはユーザーごとに分離して保存されます。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-white">2. 成人向けコンテンツの条件付きルール</h2>
            <p className="text-[#A1A1AA]">
              成人向けコンテンツは、事前警告・モザイク／ぼかし表示・年齢確認を適用したうえで条件付きで許可されます。未成年者の閲覧を防ぐための年齢確認を回避する行為は禁止します。違法な成人向けコンテンツは全面的に禁止です。
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-white">3. 禁止事項</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[#A1A1AA]">
              <li>チャットサイトの公開・運営</li>
              <li>詐欺サイト・フィッシングサイトの公開や誘導</li>
              <li>マルウェア、マイニング、その他危険なプログラムの配布・実行</li>
              <li>隔離・不正目的のサイトやシステムへの妨害行為</li>
              <li>他人に迷惑や危害を与えるコンテンツ・行為</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-white">4. 審査・削除・アカウント停止</h2>
            <p className="text-[#A1A1AA]">
              kaito-studio から kaito-app へ公開されるアプリは自動および管理者による安全審査の対象となります。規約違反が確認された場合、事前通知なくアプリの公開拒否・削除、ユーザーへの警告、一時利用停止、または永久停止を行うことがあります。
            </p>
          </section>
        </div>

        <div className="mt-6 border-t border-white/[0.08] pt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-3 text-sm text-[#E4E4E7] cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className="h-4 w-4 rounded accent-[#DC2626] cursor-pointer"
            />
            <span>利用規約の内容を確認し、同意します</span>
          </label>
          <button
            type="button"
            disabled={!checked}
            onClick={onAccept}
            className="h-11 shrink-0 rounded-lg bg-[#DC2626] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#B91C1C] disabled:bg-white/10 disabled:text-white/35 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
          >
            同意して進む
          </button>
        </div>
      </div>
    </div>
  );
}
