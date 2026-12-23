import React from 'react';
import { formatTimeMMSS } from '../game/rules';
import { RunSummary } from '../game/types';

interface PauseModalProps {
  wave: number;
  kills: number;
  elapsedSeconds: number;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  wave,
  kills,
  elapsedSeconds,
  onResume,
  onRestart,
  onTitle,
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label="Jogo Pausado"
    className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/82 p-4"
  >
    <div className="w-full max-w-[420px] steampunk-plate p-6 sm:p-7 text-center">
      <h2 className="font-display text-2xl font-extrabold tracking-[0.16em] text-[#fff4e8]">
        PAUSADO
      </h2>

      <div className="mt-5 grid grid-cols-3 gap-2 py-3 border-y border-[#5c4333]/50 font-mono-num">
        <div>
          <div className="text-[10px] text-[#a89a8e]">ONDA</div>
          <div className="text-base font-bold text-[#f7eee4]">{wave}/10</div>
        </div>
        <div>
          <div className="text-[10px] text-[#a89a8e]">TEMPO</div>
          <div className="text-base font-bold text-[#f7eee4]">{formatTimeMMSS(elapsedSeconds)}</div>
        </div>
        <div>
          <div className="text-[10px] text-[#a89a8e]">ABATES</div>
          <div className="text-base font-bold text-[#f87171]">{kills}</div>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 font-display text-sm font-bold tracking-widest text-white bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 cursor-pointer"
        >
          CONTINUAR
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-2.5 text-xs font-bold tracking-wider text-[#e8dfd5] bg-[#1e171c] hover:bg-[#2d2127] border border-[#8c5d36]/55 cursor-pointer"
        >
          REINICIAR CAÇADA
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="w-full py-2.5 text-xs font-bold tracking-wider text-[#bdb0a4] bg-[#151116] hover:bg-[#221a20] border border-[#523d32]/55 cursor-pointer"
        >
          MENU PRINCIPAL
        </button>
      </div>
    </div>
  </div>
);

interface OutcomeModalProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onTitle: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({ summary, onPlayAgain, onTitle }) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={summary.victory ? 'Vitória' : 'Fim de Jogo'}
    className="fixed inset-0 z-30 flex items-center justify-center bg-[#070508]/86 p-4"
  >
    <div className="w-full max-w-[500px] steampunk-crimson-plate p-6 sm:p-8 text-center">
      <p
        className={`text-xs font-mono-num font-bold tracking-[0.22em] ${
          summary.victory ? 'text-[#f59e0b]' : 'text-[#f87171]'
        }`}
      >
        {summary.biomeName} · {summary.difficultyName}
      </p>
      <h2 className="font-display text-3xl font-extrabold tracking-[0.14em] text-[#fff4e8] mt-1">
        {summary.victory ? 'VITÓRIA DO CAÇADOR' : 'CAÇADOR ABATIDO'}
      </h2>

      <div className="mt-6 grid grid-cols-3 gap-3 py-4 border-y border-[#7a3430]/50 font-mono-num">
        <div>
          <div className="text-[10px] text-[#b5a79a]">ONDA</div>
          <div className="text-lg font-bold text-[#fff4e8]">
            {summary.waveReached}/{summary.totalWaves}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#b5a79a]">TEMPO</div>
          <div className="text-lg font-bold text-[#fff4e8]">{formatTimeMMSS(summary.elapsedSeconds)}</div>
        </div>
        <div>
          <div className="text-[10px] text-[#b5a79a]">ABATES</div>
          <div className="text-lg font-bold text-[#f87171]">{summary.kills}</div>
        </div>
        <div>
          <div className="text-[10px] text-[#b5a79a]">PONTUAÇÃO</div>
          <div className="text-base font-bold text-[#fde68a]">
            {summary.score.toLocaleString('pt-BR')}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#b5a79a]">RECORDE</div>
          <div className="text-base font-bold text-[#e8dfd5]">
            {summary.bestScore.toLocaleString('pt-BR')}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#b5a79a]">ALMAS GANHAS</div>
          <div className="text-base font-bold text-[#84cc16]">+{summary.soulsEarned}</div>
        </div>
      </div>

      {summary.bossHpRemainingPct !== undefined && !summary.victory && (
        <p className="mt-3 text-xs font-mono-num text-[#fca5a5]">
          Vida restante do Chefe: {summary.bossHpRemainingPct}%
        </p>
      )}

      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          data-start="true"
          onClick={onPlayAgain}
          className="flex-1 py-3 font-display text-sm font-bold tracking-widest text-white bg-[#b91c1c] hover:bg-[#dc2626] border border-[#f87171]/60 cursor-pointer"
        >
          JOGAR NOVAMENTE
        </button>
        <button
          type="button"
          onClick={onTitle}
          className="flex-1 py-3 text-xs font-bold tracking-wider text-[#e8dfd5] bg-[#1a1419] hover:bg-[#2a1f25] border border-[#8c5d36]/55 cursor-pointer"
        >
          MENU PRINCIPAL
        </button>
      </div>
    </div>
  </div>
);
