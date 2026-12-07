import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileCheck2,
  Plus,
  Trash2,
  MessageSquare,
  UserCog
} from 'lucide-react';
import {
  MEDIA_APROVACAO,
  formatDateBR,
  formatScore,
  getEffectiveScore,
  getScoreSteps,
  inferStatusFromScore,
  registroKey,
  roundScore
} from '../utils/storage';

const FILTROS_SALA = [
  { id: 'todos', label: 'Todos' },
  { id: 'pendentes', label: 'Pendentes' },
  { id: 'na_media', label: 'Na média (≥ 6,0)' },
  { id: 'abaixo', label: 'Abaixo (< 6,0)' },
  { id: 'justificado', label: 'Justificado' }
];

function formatStepLabel(step) {
  return Number.isInteger(step) ? String(step) : formatScore(step);
}

function getStepActiveClass(step, valorMax) {
  const max = Number(valorMax) > 0 ? Number(valorMax) : 10;
  const score10 = (step / max) * 10;
  if (score10 >= MEDIA_APROVACAO) {
    return 'bg-emerald-600 text-white border-emerald-600 shadow-sm';
  }
  if (score10 >= 4) {
    return 'bg-amber-500 text-white border-amber-500 shadow-sm';
  }
  return 'bg-rose-600 text-white border-rose-600 shadow-sm';
}

export default function ClassroomView({
  alunos,
  atividades,
  atividadeAtivaId,
  onSelectAtividade,
  registros,
  onSetRegistro,
  onMarcarTodosFeito,
  onOpenNovaAtividade,
  onEditAtividade,
  onDeleteAtividade,
  onEditAluno
}) {
  const [filtroStatus, setFiltroStatus] = useState('todos');

  const atividadeAtual = useMemo(() => {
    if (!atividades.length) return null;
    return atividades.find((a) => a.id === atividadeAtivaId) || atividades[atividades.length - 1];
  }, [atividades, atividadeAtivaId]);

  const currentIdx = atividadeAtual
    ? atividades.findIndex((a) => a.id === atividadeAtual.id)
    : -1;

  const stats = useMemo(() => {
    if (!atividadeAtual) {
      return { na_media: 0, atencao: 0, abaixo_4: 0, abaixo: 0, justificado: 0, pendentes: 0 };
    }
    const maxVal = Number(atividadeAtual.valorMax) || 10;
    let na_media = 0;
    let atencao = 0;
    let abaixo_4 = 0;
    let justificado = 0;
    let pendentes = 0;

    for (const aluno of alunos) {
      const reg = registros[registroKey(aluno.id, atividadeAtual.id)];
      if (!reg?.status && (reg?.nota === null || reg?.nota === undefined)) {
        pendentes++;
      } else if (reg?.status === 'justificado') {
        justificado++;
      } else {
        const sc = getEffectiveScore(reg, maxVal);
        if (sc === null) {
          pendentes++;
        } else {
          const score10 = (sc / maxVal) * 10;
          if (score10 >= MEDIA_APROVACAO) na_media++;
          else if (score10 >= 4) atencao++;
          else abaixo_4++;
        }
      }
    }
    return {
      na_media,
      atencao,
      abaixo_4,
      abaixo: atencao + abaixo_4,
      justificado,
      pendentes
    };
  }, [alunos, atividadeAtual, registros]);

  const alunosFiltrados = useMemo(() => {
    if (!atividadeAtual) return [];
    if (filtroStatus === 'todos') return alunos;
    const maxVal = Number(atividadeAtual.valorMax) || 10;
    return alunos.filter((aluno) => {
      const reg = registros[registroKey(aluno.id, atividadeAtual.id)];
      const isJust = reg?.status === 'justificado';
      const sc = getEffectiveScore(reg, maxVal);

      if (filtroStatus === 'pendentes') return !isJust && sc === null;
      if (filtroStatus === 'justificado') return isJust;
      if (sc === null || isJust) return false;
      const score10 = (sc / maxVal) * 10;
      if (filtroStatus === 'na_media') return score10 >= MEDIA_APROVACAO;
      if (filtroStatus === 'abaixo') return score10 < MEDIA_APROVACAO;
      return true;
    });
  }, [alunos, atividadeAtual, registros, filtroStatus]);

  if (!atividadeAtual) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center shadow-sm max-w-lg mx-auto mt-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 text-blue-900 flex items-center justify-center mb-4">
          <Plus className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Nenhuma atividade selecionável
        </h2>
        <p className="text-sm text-slate-500 mt-1.5 mb-5">
          Crie uma atividade para usar o Modo Sala com cartões grandes e rápidos no seu iPhone ou iPad mini.
        </p>
        <button
          type="button"
          onClick={onOpenNovaAtividade}
          className="inline-flex items-center gap-2 bg-blue-900 hover:bg-blue-800 active:scale-95 text-white font-semibold px-5 py-3 rounded-xl shadow-sm transition"
        >
          <Plus className="w-5 h-5" />
          Criar Nova Atividade
        </button>
      </div>
    );
  }

  const maxVal = Number(atividadeAtual.valorMax) || 10;
  const steps = getScoreSteps(maxVal);
  const avaliados = alunos.length - stats.pendentes;
  const pctConcluido = alunos.length > 0 ? Math.round((avaliados / alunos.length) * 100) : 0;

  const handleSelectStepScore = (alunoId, stepValue) => {
    const reg = registros[registroKey(alunoId, atividadeAtual.id)];
    const currentScore = getEffectiveScore(reg, maxVal);

    if (
      reg?.status !== 'justificado' &&
      currentScore !== null &&
      Math.abs(roundScore(currentScore) - roundScore(stepValue)) < 0.001
    ) {
      onSetRegistro(alunoId, atividadeAtual.id, null, maxVal, { nota: null });
      return;
    }

    const inferredStatus = inferStatusFromScore(stepValue, maxVal);
    onSetRegistro(alunoId, atividadeAtual.id, inferredStatus, maxVal, {
      nota: roundScore(stepValue)
    });
  };

  const handleToggleJustificado = (alunoId) => {
    const reg = registros[registroKey(alunoId, atividadeAtual.id)];
    const nextStatus = reg?.status === 'justificado' ? null : 'justificado';
    onSetRegistro(alunoId, atividadeAtual.id, nextStatus, maxVal, { nota: null });
  };

  return (
    <div className="space-y-4">
      {/* Activity Selector & Progress Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-3.5 sm:p-4 space-y-3">
        {/* Top Row: Activity Switcher */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentIdx <= 0}
            onClick={() => onSelectAtividade(atividades[currentIdx - 1].id)}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 transition shrink-0"
            aria-label="Atividade anterior"
          >
            <ChevronLeft className="w-5 h-5 text-slate-700" />
          </button>

          <select
            value={atividadeAtual.id}
            onChange={(e) => onSelectAtividade(e.target.value)}
            className="flex-1 min-w-0 bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl px-3 py-2.5 text-sm sm:text-base font-bold text-slate-900 outline-none"
          >
            {atividades.map((atv) => (
              <option key={atv.id} value={atv.id}>
                {atv.titulo} ({atv.trimestre}º Trim • {formatDateBR(atv.data)} • Max{' '}
                {formatScore(atv.valorMax)})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={currentIdx >= atividades.length - 1}
            onClick={() => onSelectAtividade(atividades[currentIdx + 1].id)}
            className="p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 transition shrink-0"
            aria-label="Próxima atividade"
          >
            <ChevronRight className="w-5 h-5 text-slate-700" />
          </button>

          <button
            type="button"
            onClick={() => onEditAtividade(atividadeAtual)}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition shrink-0"
            title="Editar atividade"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteAtividade(atividadeAtual)}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
            title="Excluir atividade"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar + Quick Counts */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-slate-700">
                {avaliados}/{alunos.length} avaliados ({pctConcluido}%)
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold">
                Na média: {stats.na_media}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                Atenção: {stats.atencao}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                Abaixo: {stats.abaixo_4}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-semibold">
                Just.: {stats.justificado}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onMarcarTodosFeito(atividadeAtual)}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-semibold px-3 py-1.5 rounded-xl transition shadow-sm"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Lançar Nota Máxima ({formatScore(maxVal)})</span>
            </button>
          </div>

          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
            {alunos.length > 0 && (
              <>
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${(stats.na_media / alunos.length) * 100}%` }}
                />
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{ width: `${(stats.atencao / alunos.length) * 100}%` }}
                />
                <div
                  className="bg-rose-500 transition-all duration-300"
                  style={{ width: `${(stats.abaixo_4 / alunos.length) * 100}%` }}
                />
                <div
                  className="bg-sky-500 transition-all duration-300"
                  style={{ width: `${(stats.justificado / alunos.length) * 100}%` }}
                />
              </>
            )}
          </div>
        </div>

        {/* Status Quick Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {FILTROS_SALA.map((f) => {
            const active = filtroStatus === f.id;
            const count =
              f.id === 'todos'
                ? alunos.length
                : f.id === 'pendentes'
                ? stats.pendentes
                : stats[f.id];
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroStatus(f.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{f.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tactile Student Cards Grid */}
      {alunosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
          Nenhum aluno neste filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pb-8">
          {alunosFiltrados.map((aluno) => {
            const originalIndex = alunos.findIndex((a) => a.id === aluno.id);
            const reg = registros[registroKey(aluno.id, atividadeAtual.id)];
            const isJustificado = reg?.status === 'justificado';
            const score = getEffectiveScore(reg, maxVal);
            const score10 = score !== null ? (score / maxVal) * 10 : null;

            const borderLeftClass = isJustificado
              ? 'border-l-sky-500'
              : score10 === null
              ? 'border-l-slate-300'
              : score10 >= MEDIA_APROVACAO
              ? 'border-l-emerald-500'
              : score10 >= 4
              ? 'border-l-amber-400'
              : 'border-l-rose-500';

            const badgeClass = isJustificado
              ? 'bg-sky-50 text-sky-700'
              : score10 === null
              ? 'bg-slate-100 text-slate-500'
              : score10 >= MEDIA_APROVACAO
              ? 'bg-emerald-50 text-emerald-700'
              : score10 >= 4
              ? 'bg-amber-50 text-amber-700'
              : 'bg-rose-50 text-rose-700';

            return (
              <div
                key={aluno.id}
                className={`bg-white rounded-2xl border border-slate-200 border-l-4 ${borderLeftClass} shadow-sm p-3.5 sm:p-4 flex flex-col gap-3`}
              >
                {/* Card Header: Student Identity + Current Score */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {String(originalIndex + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 leading-tight truncate">
                        {aluno.nome}
                      </h3>
                      {aluno.matricula && (
                        <p className="text-xs text-slate-400 font-mono mt-0.5">
                          Mat. {aluno.matricula}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className={`px-2.5 py-1 rounded-xl text-sm font-bold ${badgeClass}`}>
                      {isJustificado ? 'Just.' : score !== null ? formatScore(score) : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditAluno(aluno)}
                      className="p-1.5 text-slate-400 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition"
                      title="Editar aluno"
                    >
                      <UserCog className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 6 Large Tactile Score Scale Buttons (0, 2, 4, 6, 8, 10) */}
                <div className="grid grid-cols-6 gap-1.5">
                  {steps.map((step) => {
                    const isSelected =
                      !isJustificado &&
                      score !== null &&
                      Math.abs(roundScore(score) - roundScore(step)) < 0.001;
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => handleSelectStepScore(aluno.id, step)}
                        className={`flex items-center justify-center min-h-[48px] rounded-xl border font-bold text-sm transition active:scale-95 ${
                          isSelected
                            ? getStepActiveClass(step, maxVal)
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                        title={
                          isSelected
                            ? `Nota ${formatScore(step)} (toque novamente para limpar)`
                            : `Lançar ${formatScore(step)}`
                        }
                      >
                        {formatStepLabel(step)}
                      </button>
                    );
                  })}
                </div>

                {/* Justificado + Observation Row */}
                <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleToggleJustificado(aluno.id)}
                    className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-bold transition active:scale-95 shrink-0 ${
                      isJustificado
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-700'
                    }`}
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Justificado</span>
                  </button>

                  <div className="relative flex-1 min-w-0">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={reg?.obs || ''}
                      onChange={(e) =>
                        onSetRegistro(
                          aluno.id,
                          atividadeAtual.id,
                          undefined,
                          maxVal,
                          { obs: e.target.value }
                        )
                      }
                      placeholder="Obs. rápida..."
                      className="w-full h-8 pl-8 pr-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-lg outline-none transition"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
