import React, { useState } from 'react';
import {
  ShieldCheck, PieChart, GraduationCap, Scissors, Rocket, Trash2, HelpCircle, ChevronUp, ChevronDown
} from 'lucide-react';
import { Transaction, Project, SubPainelType, BudgetRuleConfig, BankAccount, isTransferTransaction } from '../types';
import { BudgetGoalSelector } from './BudgetGoalSelector';

interface SubPanelsProps {
  activeType: SubPainelType;
  transactions: Transaction[];
  accounts?: BankAccount[];
  projects: Project[];
  onAddProject: (nome: string, valor: number, dataAlvo: string) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  saldoReal: number;
  saldoPoupanca?: number;
  currentMonth: number;
  currentYear: number;
  budgetConfig?: BudgetRuleConfig;
  onUpdateBudgetConfig?: (newConfig: BudgetRuleConfig) => void;
  onClose?: () => void;
}

interface BudgetRule503020Props {
  despesasMes: Transaction[];
  transferenciasReservaMes?: Transaction[];
  totalReceitasMes: number;
  formatValue: (v: number) => string;
  budgetConfig?: BudgetRuleConfig;
  accounts?: BankAccount[];
}

const BudgetRule503020: React.FC<BudgetRule503020Props> = ({
  despesasMes,
  transferenciasReservaMes = [],
  totalReceitasMes,
  formatValue,
  budgetConfig,
  accounts = []
}) => {
  const [expandedCards, setExpandedCards] = useState<{ needs: boolean; wants: boolean; savings: boolean }>({
    needs: false,
    wants: false,
    savings: false
  });

  const toggleCardExpand = (key: 'needs' | 'wants' | 'savings') => {
    setExpandedCards(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const needsCategories = ['moradia', 'alimentação', 'alimentacao', 'transporte', 'saúde', 'saude', 'educação', 'educacao', 'contas'];
  const savingsKeywords = ['investimento', 'investimentos', 'poupança', 'poupanca', 'reserva', 'fundo', 'emergência', 'emergencia', 'aporte', 'tesouro', 'cdb', 'ações', 'acoes', 'caixinha'];
  const returnKeywords = ['devolu', 'devolv', 'reembols', 'estorn', 'reposi'];

  const isSavingsTx = (d: Transaction) =>
    savingsKeywords.some(k => d.categoria.toLowerCase().includes(k) || (d.descricao || '').toLowerCase().includes(k));
  const isReturnTx = (d: Transaction) =>
    returnKeywords.some(k => d.categoria.toLowerCase().includes(k) || (d.descricao || '').toLowerCase().includes(k));
  const isNeedsTx = (d: Transaction) =>
    needsCategories.includes(d.categoria.toLowerCase()) && !isSavingsTx(d);

  const sortByDateDesc = (a: Transaction, b: Transaction) =>
    new Date(b.data).getTime() - new Date(a.data).getTime();

  const needsTransactions = despesasMes.filter(isNeedsTx).sort(sortByDateDesc);

  // Aportes válidos: despesas não-transferência de poupança/investimento + transferências para contas de investimento/poupança que tenham relação com reserva (e não sejam devoluções)
  const validReserveTransfers = transferenciasReservaMes.filter(
    (t) => isSavingsTx(t) && !isReturnTx(t)
  );
  const savingsMap = new Map<string, Transaction>();
  [...despesasMes.filter(isSavingsTx), ...validReserveTransfers].forEach((t) => {
    savingsMap.set(t.id, t);
  });
  const savingsTransactions = Array.from(savingsMap.values()).sort(sortByDateDesc);

  const wantsTransactions = despesasMes.filter((d) => !isNeedsTx(d) && !isSavingsTx(d)).sort(sortByDateDesc);

  // Mapear gastos reais do mês
  const actualNeeds = needsTransactions.reduce((s, d) => s + d.valor, 0);

  // Aportes intencionais em reserva de emergência e investimentos
  const actualInvested = savingsTransactions.reduce((s, d) => s + d.valor, 0);

  // Despesas de estilo de vida (exclui necessidades e aportes para reserva/investimentos)
  const actualWants = wantsTransactions.reduce((s, d) => s + d.valor, 0);

  // Definir se é simulação ou real
  const isSimulation = totalReceitasMes === 0;
  const incomeBase = isSimulation ? 5000 : totalReceitasMes;

  const targetNeedsPct = budgetConfig?.needsPct ?? 50;
  const targetWantsPct = budgetConfig?.wantsPct ?? 30;
  const targetSavingsPct = budgetConfig?.savingsPct ?? 20;

  const idealNeeds = incomeBase * (targetNeedsPct / 100);
  const idealWants = incomeBase * (targetWantsPct / 100);
  const idealSavings = incomeBase * (targetSavingsPct / 100);

  // Total destinado à reserva: apenas aportes intencionais (sem somar sobra livre ou transferências entre contas)
  const actualSaved = actualInvested;

  // Percentuais de uso do orçamento
  const needsPct = idealNeeds > 0 ? (actualNeeds / idealNeeds) * 100 : 0;
  const wantsPct = idealWants > 0 ? (actualWants / idealWants) * 100 : 0;
  const savingsPct = idealSavings > 0 ? (actualSaved / idealSavings) * 100 : 0;

  const renderTxList = (list: Transaction[], emptyMessage: string, accentClass: string) => (
    <div className="mt-2.5 pt-2.5 border-t border-zinc-200/70 dark:border-[#4C4E5D]/50 space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
      {list.length === 0 ? (
        <p className="text-[10px] text-zinc-400 dark:text-zinc-500 italic py-2 text-center">
          {emptyMessage}
        </p>
      ) : (
        list.map((tx) => {
          const dateParts = tx.data ? tx.data.split('-') : [];
          const shortDate = dateParts.length === 3 ? `${dateParts[2]}/${dateParts[1]}` : tx.data;
          const acc = accounts.find(a => a.id === tx.accountId);
          const destAcc = tx.transferTargetAccountId ? accounts.find(a => a.id === tx.transferTargetAccountId) : undefined;
          return (
            <div
              key={tx.id}
              className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-white/80 dark:bg-[#1E1E28]/80 border border-zinc-200/50 dark:border-[#4C4E5D]/40 text-[10px]"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                  {tx.descricao}
                </p>
                <p className="text-[9px] text-zinc-400 dark:text-zinc-500 truncate">
                  <span className="font-mono">{shortDate}</span>
                  {' · '}
                  <span>{tx.categoria}</span>
                  {acc ? (destAcc ? ` · ${acc.nome} → ${destAcc.nome}` : ` · ${acc.nome}`) : ''}
                </p>
              </div>
              <span className={`font-mono font-bold shrink-0 tabular-nums ${accentClass}`}>
                {formatValue(tx.valor)}
              </span>
            </div>
          );
        })
      )}
    </div>
  );

  return (
    <div className="p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-4 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-zinc-150 dark:border-[#4C4E5D]/60 pb-3 gap-2">
        <div>
          <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wide">
            <PieChart className="w-4 h-4 text-zinc-500" />
            Direcionador Orçamentário Estratégico (Regra {targetNeedsPct}-{targetWantsPct}-{targetSavingsPct})
          </h4>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Mapeamento de despesas reais versus alocação ideal baseada em sua receita
          </p>
        </div>
        <span className={`text-[9px] font-bold px-2.5 py-1 rounded-full self-start sm:self-center uppercase tracking-wider ${
          isSimulation
            ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20'
            : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
        }`}>
          {isSimulation ? 'Simulação (Renda R$ 5.000)' : 'Orçamento Real Ativo'}
        </span>
      </div>

      {isSimulation && (
        <div className="bg-zinc-50 dark:bg-[#252530] border border-zinc-200/80 dark:border-[#4C4E5D]/60 p-3 rounded-xl flex items-start gap-2">
          <HelpCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-[10px] text-zinc-600 dark:text-zinc-300 leading-tight">
            <strong>Por que tudo marcava R$ 0?</strong> A regra orçamentária calcula as divisões a partir das suas <strong>Receitas/Entradas externas</strong> do mês. Como você não possui receitas cadastradas neste mês ainda, ativamos esta <strong>simulação educativa com renda padrão de R$ 5.000,00</strong> para demonstrar o seu direcionamento! Adicione lançamentos de receita para ver seu orçamento real.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
        {/* ESSENCIAIS */}
        <div className="bg-zinc-50/70 dark:bg-[#252530] p-4 rounded-xl border border-zinc-200/70 dark:border-[#4C4E5D]/60 shadow-2xs space-y-2">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 uppercase block">Necessidades ({targetNeedsPct}%)</span>
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">Essenciais</span>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatValue(idealNeeds)}
            </span>
          </div>
          <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 flex justify-between text-[10px]">
            <span className="text-zinc-500 dark:text-zinc-400">Gasto Real:</span>
            <span className={`font-bold font-mono ${actualNeeds > idealNeeds ? 'text-rose-500' : 'text-zinc-700 dark:text-zinc-300'}`}>
              {formatValue(actualNeeds)}
            </span>
          </div>
          <div className="space-y-1">
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${actualNeeds > idealNeeds ? 'bg-rose-500' : 'bg-zinc-800 dark:bg-zinc-300'}`}
                style={{ width: `${Math.min(100, needsPct)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-[8px] font-bold uppercase tracking-wide">
              <span className={actualNeeds > idealNeeds ? 'text-rose-500' : 'text-zinc-600 dark:text-zinc-400'}>
                {needsPct.toFixed(0)}% Consumido
              </span>
              <span className="text-zinc-400">
                {actualNeeds > idealNeeds ? 'Excedeu!' : 'No limite'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleCardExpand('needs')}
            className="w-full mt-1 pt-2 border-t border-zinc-200/50 dark:border-[#4C4E5D]/40 flex items-center justify-between text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span>
              {expandedCards.needs ? 'Ocultar lançamentos' : `Ver lançamentos (${needsTransactions.length})`}
            </span>
            {expandedCards.needs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {expandedCards.needs && renderTxList(
            needsTransactions,
            'Nenhum gasto essencial registrado neste mês.',
            'text-zinc-800 dark:text-zinc-200'
          )}
        </div>

        {/* DESEJOS */}
        <div className="bg-zinc-50/70 dark:bg-[#252530] p-4 rounded-xl border border-zinc-200/70 dark:border-[#4C4E5D]/60 shadow-2xs space-y-2">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 uppercase block">Estilo de Vida ({targetWantsPct}%)</span>
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">Lazer & Desejos</span>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatValue(idealWants)}
            </span>
          </div>
          <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 flex justify-between text-[10px]">
            <span className="text-zinc-500 dark:text-zinc-400">Gasto Real:</span>
            <span className={`font-bold font-mono ${actualWants > idealWants ? 'text-rose-500' : 'text-zinc-700 dark:text-zinc-300'}`}>
              {formatValue(actualWants)}
            </span>
          </div>
          <div className="space-y-1">
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-500 ${actualWants > idealWants ? 'bg-rose-500' : 'bg-zinc-600 dark:bg-zinc-400'}`}
                style={{ width: `${Math.min(100, wantsPct)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-[8px] font-bold uppercase tracking-wide">
              <span className={actualWants > idealWants ? 'text-rose-500' : 'text-zinc-600 dark:text-zinc-400'}>
                {wantsPct.toFixed(0)}% Consumido
              </span>
              <span className="text-zinc-400">
                {actualWants > idealWants ? 'Excedeu!' : 'Sob controle'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleCardExpand('wants')}
            className="w-full mt-1 pt-2 border-t border-zinc-200/50 dark:border-[#4C4E5D]/40 flex items-center justify-between text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span>
              {expandedCards.wants ? 'Ocultar lançamentos' : `Ver lançamentos (${wantsTransactions.length})`}
            </span>
            {expandedCards.wants ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {expandedCards.wants && renderTxList(
            wantsTransactions,
            'Nenhum gasto de lazer ou desejos neste mês.',
            'text-zinc-800 dark:text-zinc-200'
          )}
        </div>

        {/* POUPANÇA / RESERVA */}
        <div className="bg-zinc-50/70 dark:bg-[#252530] p-4 rounded-xl border border-zinc-200/70 dark:border-[#4C4E5D]/60 shadow-2xs space-y-2">
          <div className="flex justify-between items-start">
            <div>
              <span className="text-[9px] font-bold text-zinc-400 dark:text-zinc-500 uppercase block">Futuro / Reserva ({targetSavingsPct}%)</span>
              <span className="text-[10px] font-semibold text-zinc-700 dark:text-zinc-300">Reserva & Investimentos</span>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 font-mono">
              {formatValue(idealSavings)}
            </span>
          </div>
          <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 flex justify-between text-[10px]">
            <span className="text-zinc-500 dark:text-zinc-400">Total Aportado:</span>
            <span className="font-bold font-mono text-emerald-500">
              {formatValue(actualSaved)}
            </span>
          </div>
          <div className="space-y-1">
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full transition-all duration-500"
                style={{ width: `${Math.min(100, savingsPct)}%` }}
              ></div>
            </div>
            <div className="flex justify-between text-[8px] font-bold uppercase tracking-wide">
              <span className="text-emerald-500">
                {savingsPct.toFixed(0)}% Meta Atingida
              </span>
              <span className="text-zinc-400">
                {actualSaved >= idealSavings ? 'Meta batida! 🎉' : 'Abaixo da meta'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => toggleCardExpand('savings')}
            className="w-full mt-1 pt-2 border-t border-zinc-200/50 dark:border-[#4C4E5D]/40 flex items-center justify-between text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <span>
              {expandedCards.savings ? 'Ocultar aportes' : `Ver aportes (${savingsTransactions.length})`}
            </span>
            {expandedCards.savings ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {expandedCards.savings && renderTxList(
            savingsTransactions,
            'Nenhum aporte em reserva ou investimento neste mês.',
            'text-emerald-600 dark:text-emerald-400'
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 p-3 bg-zinc-50 dark:bg-[#252530] rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 text-[10px] text-zinc-500 dark:text-zinc-400 leading-normal">
        <span>💡</span>
        <span>
          <strong>Como funciona a meta de {targetSavingsPct}% (Futuro / Reserva):</strong> O teto é calculado apenas sobre suas <strong>receitas externas</strong> do mês (salário e ganhos avulsos, ignorando transferências entre contas e pagamentos de fatura). Contam para a meta os lançamentos e transferências para contas de <em>Poupança / Investimento</em> identificados com categoria ou descrição de reserva/investimento (excluindo devoluções ou transferências sem relação com reserva).
        </span>
      </div>
    </div>
  );
};

export const SubPanels: React.FC<SubPanelsProps> = ({
  activeType,
  transactions,
  accounts = [],
  projects,
  onAddProject,
  onDeleteProject,
  saldoReal,
  saldoPoupanca,
  currentMonth,
  currentYear,
  budgetConfig,
  onUpdateBudgetConfig,
  onClose
}) => {
  // Draggable sliders state for Fat Cutter
  const [lazerCorte, setLazerCorte] = useState<number>(0);
  const [comprasCorte, setComprasCorte] = useState<number>(0);

  // New Dream State
  const [projNome, setProjNome] = useState('');
  const [projValor, setProjValor] = useState('');
  const [projData, setProjData] = useState('');

  if (!activeType) return null;

  // Calculators helper
  const formatValue = (v: number) =>
    `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Filter current month transactions (all, and non-transfers)
  const currentMonthAll = transactions.filter(t => {
    if (!t.data) return false;
    const parts = t.data.split('-');
    if (parts.length < 3) return false;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1; // Convert 1-12 to 0-11
    return month === currentMonth && year === currentYear;
  });

  const currentMonthTrans = currentMonthAll.filter(t => !isTransferTransaction(t));

  // Transfers specifically targeting investment or savings accounts (filtered later by reserve relation)
  const transferenciasReservaMes = currentMonthAll.filter(t => {
    if (t.tipoItem !== 'despesa' || t.isTransferCounterpart || !t.transferTargetAccountId) return false;
    const destAcc = accounts.find(a => a.id === t.transferTargetAccountId);
    return destAcc && (destAcc.tipo === 'poupanca' || destAcc.tipo === 'investimento');
  });

  const despesasMes = currentMonthTrans.filter(t => t.tipoItem === 'despesa');
  const totalDespesasMes = despesasMes.reduce((acc, t) => acc + t.valor, 0);

  // Only external revenues count towards budget base (exclude credit card bill payments and internal movements)
  const receitasMes = currentMonthTrans.filter(t => {
    if (t.tipoItem !== 'receita') return false;
    const cat = (t.categoria || '').toLowerCase().trim();
    if (cat === 'pagamento de fatura') return false;
    const acc = accounts.find(a => a.id === t.accountId);
    if (acc && acc.tipo === 'credito') return false;
    return true;
  });
  const totalReceitasMes = receitasMes.reduce((acc, t) => acc + t.valor, 0);

  const sobraMes = Math.max(0, totalReceitasMes - totalDespesasMes);

  // 1. Hardcore Mode (Saldo Real) calculations
  const formatLocalDate = (date: Date) => {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };

  const hoje = new Date();
  const ultimoDiaDoMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
  const diasRestantes = Math.max(1, ultimoDiaDoMes - hoje.getDate() + 1);
  const limiteDiario = Math.max(0, saldoReal / diasRestantes);
  const powerMeter = Math.min((saldoReal / 3000) * 100, 100);

  // 2. Fat Cutter category expenditures
  const lazerGastos = despesasMes.filter(d => d.categoria === 'Lazer').reduce((s, d) => s + d.valor, 0);
  const fixedCategories = ['Moradia', 'Alimentação', 'Transporte', 'Lazer'];
  const comprasGastos = despesasMes.filter(d => !fixedCategories.includes(d.categoria)).reduce((s, d) => s + d.valor, 0);

  const economiaLazer = lazerGastos * (lazerCorte / 100);
  const economiaCompras = comprasGastos * (comprasCorte / 100);
  const totalEconomia = economiaLazer + economiaCompras;

  // 3. Dreams target calculators
  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projNome || !projValor || !projData) return;
    await onAddProject(projNome, parseFloat(projValor), projData);
    setProjNome('');
    setProjValor('');
    setProjData('');
  };

  const calculateMonthsLeft = (targetStr: string) => {
    const today = new Date();
    const targeted = new Date(targetStr);
    const months = (targeted.getFullYear() - today.getFullYear()) * 12 + (targeted.getMonth() - today.getMonth());
    return Math.max(1, months);
  };

  return (
    <div className="w-full transition-all duration-300">
      {/* 1. MODO HARDCORE */}
      {activeType === 'saldo-real' && (
        <div className="p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-3.5 shadow-xs">
          <div className="flex justify-between items-center border-b border-zinc-150 dark:border-[#4C4E5D]/60 pb-2">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wide">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Modo Hardcore: Gasto Diário Seguro
            </h4>
            <div className="flex items-center gap-2">
              <span className="text-[9px] font-bold px-2 py-0.5 bg-zinc-100 dark:bg-[#3B3B49] text-zinc-700 dark:text-zinc-300 rounded-full">
                Saúde Financeira
              </span>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-[#252530] dark:hover:bg-[#4C4E5D]/60 transition-colors cursor-pointer"
                  title="Recolher card"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Recolher</span>
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
            <div className="space-y-1">
              <p className="text-[10px] uppercase font-bold text-zinc-400 dark:text-zinc-500">
                Seu limite diário recomendado:
              </p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {formatValue(limiteDiario)}
              </p>
            </div>
            <div className="md:col-span-2 space-y-1.5">
              <div className="flex justify-between text-[10px] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                <span>Energia do Caixa Atual</span>
                <span>{Math.max(0, powerMeter).toFixed(0)}%</span>
              </div>
              <div className="w-full bg-zinc-100 dark:bg-[#3B3B49] h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full transition-all duration-500"
                  style={{ width: `${Math.max(0, powerMeter)}%` }}
                ></div>
              </div>
            </div>
          </div>
          {saldoPoupanca !== undefined && saldoPoupanca > 0 && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-base">🛡️</span>
                <div>
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    Fundo de Poupança Protegido: {formatValue(saldoPoupanca)}
                  </p>
                  <p className="text-[10px] text-emerald-700/80 dark:text-emerald-400">
                    Segregado com sucesso da sua margem de consumo e do cálculo do limite de gastos diário.
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-full shrink-0">
                Reserva Intocada
              </span>
            </div>
          )}

          <p className="text-[10px] text-zinc-500 dark:text-zinc-400 pt-2 border-t border-zinc-100 dark:border-[#4C4E5D]/60">
            Fórmula inteligente baseada em sua liquidez acumulada real dividida pelos{' '}
            <strong className="text-zinc-700 dark:text-zinc-300">{diasRestantes} dias restantes</strong> do mês. Gastar abaixo de {formatValue(limiteDiario)} hoje melhora a sua projeção amanhã!
          </p>
        </div>
      )}

      {/* 2. PROJEÇÃO MÊS & DIRECIONADOR ORÇAMENTÁRIO (CARD FUNDIDO) */}
      {activeType === 'saldo' && (
        <div className="space-y-4">
          {/* Header Unificado do Card de Projeção Mês */}
          <div className="p-4 sm:p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-purple-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
                <PieChart className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-xs font-black text-zinc-900 dark:text-white uppercase tracking-wider">
                    Central de Projeção & Gestão Orçamentária
                  </h4>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900/40">
                    Alocação {budgetConfig?.needsPct ?? 50}% / {budgetConfig?.wantsPct ?? 30}% / {budgetConfig?.savingsPct ?? 20}%
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Personalize a divisão percentual da sua renda e veja o reflexo imediato nos limites e no termômetro real de despesas
                </p>
              </div>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-[#252530] dark:hover:bg-[#4C4E5D]/60 transition-colors cursor-pointer self-start sm:self-center shrink-0"
                title="Recolher card"
              >
                <ChevronUp className="w-4 h-4" />
                <span>Recolher</span>
              </button>
            )}
          </div>

          {/* 1. Seletor Visual Integrado de Metas (% de Renda) */}
          {budgetConfig && onUpdateBudgetConfig && (
            <BudgetGoalSelector
              budgetConfig={budgetConfig}
              onUpdateBudgetConfig={onUpdateBudgetConfig}
              monthlyIncome={totalReceitasMes}
              compactHeader
            />
          )}

          {/* 2. Termômetro Real de Consumo do Mês vs Metas */}
          <BudgetRule503020
            despesasMes={despesasMes}
            transferenciasReservaMes={transferenciasReservaMes}
            totalReceitasMes={totalReceitasMes}
            formatValue={formatValue}
            budgetConfig={budgetConfig}
            accounts={accounts}
          />
        </div>
      )}

      {/* 3. B-A-BA DE INVESTIMENTO */}
      {activeType === 'receitas' && (
        <div className="p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-3.5 shadow-xs">
          <div className="border-b border-zinc-150 dark:border-[#4C4E5D]/60 pb-2 flex justify-between items-center">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wide">
              <GraduationCap className="w-4.5 h-4.5 text-zinc-500" />
              Proporção de Investimentos: Projeção Anual
            </h4>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-[#252530] dark:hover:bg-[#4C4E5D]/60 transition-colors cursor-pointer"
                title="Recolher card"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Recolher</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-zinc-50/70 dark:bg-[#252530] p-3.5 rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 flex flex-col justify-between gap-2 text-[11px]">
              <div>
                <h5 className="font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-tight">Poupança Clássica</h5>
                <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[10px] leading-tight">Retorno nominal fixo (retorno real exposto à inflação).</p>
              </div>
              <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 text-[10px] font-medium">
                Retorno Estimado 1ano:{' '}
                <span className="text-rose-500 font-bold">{formatValue(Math.max(0, saldoReal) * 0.0617)}</span>
              </div>
            </div>
            <div className="bg-zinc-50/70 dark:bg-[#252530] p-3.5 rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 flex flex-col justify-between gap-2 text-[11px]">
              <div>
                <h5 className="font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-tight">CDB 100% CDI</h5>
                <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[10px] leading-tight">Liquidez imediata e proteção via FGC. Ótimo para sua reserva.</p>
              </div>
              <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 text-[10px] font-medium">
                Retorno Estimado 1ano:{' '}
                <span className="text-emerald-500 font-bold">{formatValue(Math.max(0, saldoReal) * 0.105)}</span>
              </div>
            </div>
            <div className="bg-zinc-50/70 dark:bg-[#252530] p-3.5 rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 flex flex-col justify-between gap-2 text-[11px]">
              <div>
                <h5 className="font-bold text-zinc-800 dark:text-zinc-200 uppercase tracking-tight">Tesouro Selic</h5>
                <p className="text-zinc-500 dark:text-zinc-400 mt-0.5 text-[10px] leading-tight">Máxima segurança soberana nacional, com rendimento indexado.</p>
              </div>
              <div className="border-t border-zinc-200/60 dark:border-[#4C4E5D]/60 pt-2 text-[10px] font-medium">
                Retorno Estimado 1ano:{' '}
                <span className="text-emerald-500 font-bold">{formatValue(Math.max(0, saldoReal) * 0.1075)}</span>
              </div>
            </div>
          </div>
          <p className="text-[10px] text-zinc-400 leading-normal">
            Calculado com base em seu patrimônio total de <strong className="text-zinc-600 dark:text-zinc-300">{formatValue(saldoReal)}</strong>. Rentabilidades simuladas com base nas taxas vigentes aproximadas (CDI e Selic atual).
          </p>
        </div>
      )}

      {/* 4. CORTADOR DE GORDURA */}
      {activeType === 'despesas' && (
        <div className="p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-4 shadow-xs">
          <div className="border-b border-zinc-150 dark:border-[#4C4E5D]/60 pb-2 flex justify-between items-center">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wide">
              <Scissors className="w-4 h-4 text-zinc-500" />
              Cortador de Gordura Opcional
            </h4>
            <div className="flex items-center gap-2">
              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                Economia Imediata: {formatValue(totalEconomia)}
              </div>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-[#252530] dark:hover:bg-[#4C4E5D]/60 transition-colors cursor-pointer"
                  title="Recolher card"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Recolher</span>
                </button>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-zinc-50/70 dark:bg-[#252530] p-4 rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-2.5">
              <div className="flex justify-between font-bold text-xs text-zinc-700 dark:text-zinc-300">
                <span>🍿 Economia Lazer (Total: {formatValue(lazerGastos)})</span>
                <span className="text-rose-500">{lazerCorte}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="50"
                step="5"
                value={lazerCorte}
                onChange={(e) => setLazerCorte(parseInt(e.target.value))}
                className="w-full accent-zinc-900 dark:accent-zinc-100 h-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg cursor-pointer transition-all"
              />
              <div className="flex justify-between items-center text-[10px] text-zinc-400 font-medium">
                <span>Economia estimada:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{formatValue(economiaLazer)}</span>
              </div>
            </div>
            <div className="bg-zinc-50/70 dark:bg-[#252530] p-4 rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-2.5">
              <div className="flex justify-between font-bold text-xs text-zinc-700 dark:text-zinc-300">
                <span>🛒 Compras Gerais (Total: {formatValue(comprasGastos)})</span>
                <span className="text-rose-500">{comprasCorte}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="50"
                step="5"
                value={comprasCorte}
                onChange={(e) => setComprasCorte(parseInt(e.target.value))}
                className="w-full accent-zinc-900 dark:accent-zinc-100 h-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg cursor-pointer transition-all"
              />
              <div className="flex justify-between items-center text-[10px] text-zinc-400 font-medium">
                <span>Economia estimada:</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{formatValue(economiaCompras)}</span>
              </div>
            </div>
          </div>
          <p className="text-[10px] text-zinc-400 leading-normal">
            Arraste os sliders acima para ver quanto você economizaria cortando supérfluos e reequilibrando seu estilo de consumo.
          </p>
        </div>
      )}

      {/* 5. PLANEJADOR DE SONHOS (DREAM PLANNER) */}
      {activeType === 'metas' && (
        <div className="p-5 bg-white dark:bg-[#32323F] rounded-2xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 space-y-4 shadow-xs">
          <div className="border-b border-zinc-150 dark:border-[#4C4E5D]/60 pb-2 flex justify-between items-center">
            <h4 className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wide">
              <Rocket className="w-4 h-4 text-zinc-500" />
              Planejador de Sonhos Multimetas
            </h4>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-bold text-zinc-600 dark:text-zinc-300 bg-zinc-100 hover:bg-zinc-200 dark:bg-[#252530] dark:hover:bg-[#4C4E5D]/60 transition-colors cursor-pointer"
                title="Recolher card"
              >
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Recolher</span>
              </button>
            )}
          </div>
          
          <form onSubmit={handleProjectSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-[9px] text-zinc-400 dark:text-zinc-500 font-bold block uppercase tracking-wider mb-1">
                Nome da Meta/Sonho
              </label>
              <input
                type="text"
                placeholder="Ex. Viagem, Notebook"
                value={projNome}
                onChange={(e) => setProjNome(e.target.value)}
                required
                className="w-full bg-zinc-50 dark:bg-[#252530] border border-zinc-200/80 dark:border-[#4C4E5D]/60 text-zinc-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-zinc-400 font-medium"
              />
            </div>
            <div>
              <label className="text-[9px] text-zinc-400 dark:text-zinc-500 font-bold block uppercase tracking-wider mb-1">
                Custo Total (R$)
              </label>
              <input
                type="number"
                placeholder="Ex. 5000"
                value={projValor}
                onChange={(e) => setProjValor(e.target.value)}
                required
                className="w-full bg-zinc-50 dark:bg-[#252530] border border-zinc-200/80 dark:border-[#4C4E5D]/60 text-zinc-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-zinc-400 font-medium"
              />
            </div>
            <div>
              <label className="text-[9px] text-zinc-400 dark:text-zinc-500 font-bold block uppercase tracking-wider mb-1">
                Prazo Alvo
              </label>
              <input
                type="date"
                value={projData}
                onChange={(e) => setProjData(e.target.value)}
                required
                className="w-full bg-zinc-50 dark:bg-[#252530] border border-zinc-200/80 dark:border-[#4C4E5D]/60 text-zinc-900 dark:text-white rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-zinc-400 font-medium"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-zinc-900 hover:bg-black dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-bold py-2.5 rounded-xl transition-all shadow-xs active:scale-98 flex items-center justify-center uppercase tracking-wide cursor-pointer"
            >
              Projetar Meta
            </button>
          </form>

          <div className="overflow-x-auto max-h-56 overflow-y-auto custom-scrollbar rounded-xl border border-zinc-200/80 dark:border-[#4C4E5D]/60 bg-zinc-50/30 dark:bg-[#252530]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-[#4C4E5D]/60 text-zinc-400 dark:text-zinc-500 text-[10px] uppercase font-bold bg-zinc-50 dark:bg-[#252530]">
                  <th className="p-3">Projeto</th>
                  <th className="p-3">Custo Total</th>
                  <th className="p-3">Prazo Alvo</th>
                  <th className="p-3">Aporte Sugerido</th>
                  <th className="p-3 text-center">Remover</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-zinc-200/60 dark:divide-[#4C4E5D]/40">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-zinc-400 dark:text-zinc-500 font-medium">
                      Nenhum projeto planejado. Crie suas metas no formulário acima!
                    </td>
                  </tr>
                ) : (
                  projects.map((p) => {
                    const monthsLeft = calculateMonthsLeft(p.dataAlvo);
                    const aporte = p.valor / monthsLeft;
                    const dateFormatted = new Date(p.dataAlvo + 'T12:00:00')
                      .toLocaleDateString('pt-BR', { timeZone: 'UTC' });

                    return (
                      <tr key={p.id} className="hover:bg-zinc-100/50 dark:hover:bg-[#1F1F24] transition-colors">
                        <td className="p-3 font-semibold text-zinc-800 dark:text-zinc-200">{p.nome}</td>
                        <td className="p-3 font-bold text-zinc-700 dark:text-zinc-300">{formatValue(p.valor)}</td>
                        <td className="p-3 font-medium text-zinc-600 dark:text-zinc-400">{dateFormatted}</td>
                        <td className="p-3 font-bold text-zinc-900 dark:text-white">
                          {formatValue(aporte)} /mês
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => onDeleteProject(p.id)}
                            className="p-1.5 text-zinc-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors rounded-lg hover:bg-zinc-100 dark:hover:bg-[#222226] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
