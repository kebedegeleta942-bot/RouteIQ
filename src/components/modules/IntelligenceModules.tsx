import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  DollarSign,
  Loader2,
  Send,
  Sparkles,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  CostCategoryBudget,
  FleetVehicle,
  FreightRoute,
  HubNode,
  MaintenanceOrder,
} from '../../types/routeiq';

// -----------------------------------------------------------------------------
// MODULE 13: COST MANAGEMENT
// -----------------------------------------------------------------------------
interface CostManagementViewProps {
  budgets: CostCategoryBudget[];
  routes: FreightRoute[];
}

export const CostManagementView: React.FC<CostManagementViewProps> = ({
  budgets,
  routes,
}) => {
  const [targetMpgGain, setTargetMpgGain] = useState(0.5);
  const [monthlyMiles] = useState(252000);

  const totalBudget = budgets.reduce((s, b) => s + b.monthlyBudgetUsd, 0);
  const totalActual = budgets.reduce((s, b) => s + b.actualSpendUsd, 0);
  const totalVariance = totalActual - totalBudget;
  const avgCostPerMile = budgets.reduce((s, b) => s + b.costPerMileUsd, 0);

  const currentGallons = monthlyMiles / 7.2;
  const improvedGallons = monthlyMiles / (7.2 + targetMpgGain);
  const projectedMonthlySavings = Math.round((currentGallons - improvedGallons) * 3.85);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-5">
        <div className="rq-kpi-blue rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Monthly Operating Budget
            </span>
            <div className="p-1.5 rounded-md bg-blue-500/15">
              <Wallet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            ${totalBudget.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            5 active fleet cost centers
          </p>
        </div>

        <div className="rq-kpi-emerald rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Actual Month Spend
            </span>
            <div className="p-1.5 rounded-md bg-emerald-500/15">
              <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            ${totalActual.toLocaleString()}
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
            ${Math.abs(totalVariance).toLocaleString()} under budget
          </p>
        </div>

        <div className="rq-kpi-purple rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Blended Cost / Mile
            </span>
            <div className="p-1.5 rounded-md bg-purple-500/15">
              <TrendingDown className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            ${avgCostPerMile.toFixed(2)}/mi
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All-in operational baseline
          </p>
        </div>

        <div className="rq-kpi-amber rounded-xl p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Active Route Fuel &amp; Tolls
            </span>
            <div className="p-1.5 rounded-md bg-amber-500/15">
              <Calculator className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
            $
            {routes
              .reduce((s, r) => s + r.fuelCostUsd + r.tollCostUsd, 0)
              .toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across {routes.length} active corridor runs
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 items-start">
        <div className="col-span-8 rq-card rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Cost Center Budget vs. Actual Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monthly allocation, spend progress, and per-mile unit economics
            </p>
          </div>

          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/70 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Cost Category</th>
                <th className="py-3 px-4 text-right">Budget</th>
                <th className="py-3 px-4 text-right">Actual</th>
                <th className="py-3 px-4">Consumption</th>
                <th className="py-3 px-4 text-right">Cost / Mi</th>
                <th className="py-3 px-4 text-right">Variance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/60 text-sm">
              {budgets.map((b) => {
                const pct = Math.min(
                  100,
                  Math.round((b.actualSpendUsd / b.monthlyBudgetUsd) * 100)
                );
                const isOver = b.variancePct > 0;
                return (
                  <tr
                    key={b.category}
                    className="hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                      {b.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      ${b.monthlyBudgetUsd.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      ${b.actualSpendUsd.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 w-32">
                        <div className="flex-1 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              isOver ? 'bg-rose-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      ${b.costPerMileUsd.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold">
                      <span
                        className={
                          isOver
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {b.variancePct > 0 ? `+${b.variancePct}%` : `${b.variancePct}%`}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="col-span-4 rq-card rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Efficiency Savings Simulator
            </h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Model monthly diesel cost impact from route optimization and idle reduction across{' '}
            {monthlyMiles.toLocaleString()} monthly fleet miles.
          </p>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Target Fleet MPG Improvement
              </span>
              <span className="font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400">
                +{targetMpgGain.toFixed(1)} MPG
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.5}
              step={0.1}
              value={targetMpgGain}
              onChange={(e) => setTargetMpgGain(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <span className="text-xs text-emerald-800 dark:text-emerald-300 block">
              Projected Monthly Fuel Savings
            </span>
            <span className="font-mono tabular-nums text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 block">
              ${projectedMonthlySavings.toLocaleString()} / mo
            </span>
            <span className="font-mono tabular-nums text-xs text-emerald-700 dark:text-emerald-400 mt-1 block">
              ${(projectedMonthlySavings * 12).toLocaleString()} annualized impact
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// MODULE 14: AI INTELLIGENCE ASSISTANT
// -----------------------------------------------------------------------------
interface AiIntelligenceViewProps {
  routes: FreightRoute[];
  vehicles: FleetVehicle[];
  hubs: HubNode[];
  maintenanceOrders: MaintenanceOrder[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  content: string;
  timestamp: string;
}

const SUGGESTED_PROMPTS = [
  'Which active routes are delayed right now and what mitigation actions should dispatch take?',
  'Identify hubs operating near capacity limits and recommend inbound load balancing.',
  'Summarize urgent maintenance risks across active tractors and refrigerated units.',
  'Where can we reduce fuel cost per mile across our Midwest and West corridors?',
];

export const AiIntelligenceView: React.FC<AiIntelligenceViewProps> = ({
  routes,
  vehicles,
  hubs,
  maintenanceOrders,
}) => {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'intro',
      role: 'assistant',
      content:
        'RouteIQ Fleet Intelligence is connected to your live corridor, vehicle, hub, and maintenance telemetry. Ask a question or choose an operational briefing prompt to analyze current risks and optimization opportunities.',
      timestamp: 'Ready',
    },
  ]);

  const sendPrompt = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setPrompt('');
    setIsLoading(true);

    try {
      const fleetContext = {
        routes: routes.map((r) => ({
          id: r.id,
          corridor: r.corridor,
          status: r.status,
          vehicleId: r.vehicleId,
          driverName: r.driverName,
          distanceMiles: r.distanceMiles,
          fuelCostUsd: r.fuelCostUsd,
          mpg: r.mpg,
          delayReason: r.delayReason,
        })),
        vehicles: vehicles.map((v) => ({
          id: v.id,
          status: v.status,
          type: v.vehicleType,
          nextServiceMiles: v.nextServiceMiles,
          idleTimePct: v.idleTimePct,
          avgMpgOrMpge: v.avgMpgOrMpge,
        })),
        hubs: hubs.map((h) => ({
          code: h.code,
          city: h.city,
          utilizationPct: h.utilizationPct,
          activeDocks: h.activeDocks,
          dockDoors: h.dockDoors,
        })),
        maintenanceOrders: maintenanceOrders.filter((m) => m.priority !== 'Completed'),
      };

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed, fleetContext }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };

      if (!res.ok || data.error) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'error',
            content: data.error || `Request failed (${res.status}).`,
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: data.reply ?? 'No analysis returned.',
            timestamp: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
        ]);
      }
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          content:
            err instanceof Error
              ? err.message
              : 'Network error reaching RouteIQ AI endpoint.',
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const delayedCount = routes.filter((r) => r.status === 'Delayed').length;
  const highUtilHubs = hubs.filter((h) => h.utilizationPct >= 88);
  const criticalMaint = maintenanceOrders.filter((m) => m.priority === 'Critical');

  return (
    <div className="grid grid-cols-12 gap-6 items-start">
      {/* Left 4-col Live Context & Quick Briefings */}
      <div className="col-span-4 space-y-5">
        <div className="rq-card rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-500/15 border border-purple-500/25">
              <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Connected Fleet Context
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real-time telemetry passed to every query
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg rq-card-elevated">
              <span className="text-slate-500 dark:text-slate-400 block">
                Delayed Routes
              </span>
              <span className="font-mono tabular-nums text-base font-bold text-rose-600 dark:text-rose-400">
                {delayedCount}
              </span>
            </div>
            <div className="p-3 rounded-lg rq-card-elevated">
              <span className="text-slate-500 dark:text-slate-400 block">
                High-Load Hubs
              </span>
              <span className="font-mono tabular-nums text-base font-bold text-amber-600 dark:text-amber-400">
                {highUtilHubs.length}
              </span>
            </div>
            <div className="p-3 rounded-lg rq-card-elevated">
              <span className="text-slate-500 dark:text-slate-400 block">
                Critical Maintenance
              </span>
              <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {criticalMaint.length}
              </span>
            </div>
            <div className="p-3 rounded-lg rq-card-elevated">
              <span className="text-slate-500 dark:text-slate-400 block">
                Tracked Units
              </span>
              <span className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                {vehicles.length}
              </span>
            </div>
          </div>
        </div>

        <div className="rq-card rounded-xl p-5">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            One-Click Operational Briefings
          </h4>
          <div className="space-y-2">
            {SUGGESTED_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading}
                onClick={() => sendPrompt(q)}
                className="w-full text-left p-3 rounded-lg rq-card-elevated hover:border-blue-500/50 text-xs text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right 8-col Interactive Assistant Workspace */}
      <div className="col-span-8 rq-card rounded-xl flex flex-col h-[620px]">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                RouteIQ Operations Intelligence Console
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ask about route delays, fuel anomalies, dock bottlenecks, or PM scheduling
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white'
                    : msg.role === 'error'
                      ? 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200'
                      : 'rq-card-elevated text-slate-800 dark:text-slate-100'
                }`}
              >
                {msg.role === 'error' && (
                  <div className="flex items-center gap-1.5 font-semibold text-xs mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Assistant Service Notice</span>
                  </div>
                )}
                {msg.content}
                <span
                  className={`block text-[10px] mt-1.5 font-mono ${
                    msg.role === 'user'
                      ? 'text-blue-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {msg.timestamp}
                </span>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="rq-card-elevated rounded-xl px-4 py-3 flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                <span>Analyzing live fleet telemetry...</span>
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(prompt);
          }}
          className="p-4 border-t border-slate-200 dark:border-slate-700/70 flex items-center gap-3"
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask RouteIQ AI about corridor delays, fuel optimization, or dock capacity..."
            className="flex-1 h-10 px-4 text-sm rq-input rounded-lg placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={isLoading || !prompt.trim()}
            className="h-10 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span>Analyze</span>
          </button>
        </form>
      </div>
    </div>
  );
};
