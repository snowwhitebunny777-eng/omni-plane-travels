import { Clock, MapPin, Cloud, Heart, Zap, Home } from 'lucide-react';
import { useState } from 'react';
import type { GameState } from '../../../schema/variables';
import type { WorldSystemData, ProgressionConfig, SurvivalRecipe, SurvivalModuleSchema, BusinessModuleSchema } from '../../../modules/schema';
import type { ResourceChangeLog } from '../gameScreen/hooks/useSurvivalSettlement';
import { BaseStatsCard, SixDimCard, ProgressionCard, SurvivalCard, BusinessCard } from './modules';
import { findWorldDef } from '../../../data/worldLoader';
import { normalizeAssetStatus } from './businessOverlay/utils';
import { CustomModulePanel } from './CustomModulePanel';
import { formatWorldClock } from '../../../time/worldClock';
import { toDisplayText } from '../../../utils/displayText';
import { RoomSystem } from './room/RoomSystem'; // ← 新增导入

interface Props {
  gameState: GameState;
  worldId?: string;
  onSurvivalGenerateRecipe?: (request: string) => Promise<void>;
  onSurvivalCraft?: (recipe: SurvivalRecipe) => void;
  onSurvivalDeleteRecipe?: (recipeId: string) => void;
  isGeneratingRecipe?: boolean;
  runtimeRecipes?: SurvivalRecipe[];
  onOpenBusinessOverlay?: () => void;
  onOpenSurvivalOverlay?: () => void;
  survivalChangeLog?: ResourceChangeLog[];
  businessData?: BusinessModuleSchema;
  onCustomModuleButton?: (moduleId: string, event: string) => void;
}

function StatusRow({ icon, text, muted }: { icon: React.ReactNode; text: string; muted?: boolean }) {
  return (
    <span style={{ display: 'flex', alignItems: 'flex-start', gap: '6px', minWidth: 0, color: muted ? 'var(--text-muted)' : undefined }}>
      <span style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
      <span style={{ minWidth: 0, lineHeight: 1.35, overflowWrap: 'anywhere' }}>{text}</span>
    </span>
  );
}

function GaugeBar({ label, value, max, color, icon }: { label: string; value: number; max: number; color: string; icon: React.ReactNode }) {
  const safeValue = typeof value === 'number' && !isNaN(value) ? value : 0;
  const safeMax = typeof max === 'number' && !isNaN(max) && max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (safeValue / safeMax) * 100));
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '2px 0' }}>
      <span style={{ display: 'flex', alignItems: 'center', color: 'var(--text-muted)' }}>{icon}</span>
      <span style={{ width: '32px', fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>{label}</span>
      <div style={{ flex: 1, height: '8px', background: 'var(--bg-tertiary)', borderRadius: '4px', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: '3px', transition: 'width 0.3s' }} />
      </div>
      <span style={{ width: '50px', fontSize: 'var(--font-size-xs)', textAlign: 'right', color: 'var(--text-secondary)' }}>{safeValue}/{safeMax}</span>
    </div>
  );
}

export default function RightPanel({ gameState, worldId, onSurvivalGenerateRecipe, onSurvivalCraft, onSurvivalDeleteRecipe, isGeneratingRecipe, runtimeRecipes, onOpenBusinessOverlay, onOpenSurvivalOverlay, survivalChangeLog, businessData, onCustomModuleButton }: Props) {
  const [showRoom, setShowRoom] = useState(false); // ← 新增状态
  const world = gameState.世界;
  const player = gameState.玩家;
  const displayWorldTime = world.时间系统.时钟
    ? formatWorldClock(world.时间系统.时钟)
    : world.时间系统.当前时间;

  const hasStatModule = 'dim1' in (player.生存状态 || {});
  const worldDef = worldId ? findWorldDef(worldId) : null;
  const progMod = worldDef?.modules?.find(m => m.moduleId === 'progression' && m.enabled);
  const progressionConfig = progMod?.moduleConfig as ProgressionConfig | undefined;

  const keyMap: Record<string, string> = {
    stat: '数值属性', progression: '成长体系', survival: '生存资源',
    business: '经营资产', dice: '骰子检定', talent: '天赋体系',
  };
  const worldSystem: WorldSystemData = {};
  const moduleNames: Record<string, string> = {};
  if (worldDef?.modules) {
    for (const mod of worldDef.modules) {
      if (!mod.enabled) continue;
      const key = keyMap[mod.moduleId];
      if (key && (mod.moduleConfig || mod.data)) {
        if (mod.moduleId === 'survival' && runtimeRecipes?.length) {
          const survData = (mod.moduleConfig || mod.data) as SurvivalModuleSchema;
          const staticRecipes = Array.isArray(survData.recipes) ? survData.recipes : [];
          (worldSystem as any)[key] = { ...survData, recipes: [...staticRecipes, ...runtimeRecipes] };
        } else if (mod.moduleId === 'business') {
          const bizConfig = (mod.moduleConfig || mod.data) as BusinessModuleSchema;
          const runtimeBiz = player.经营资产;
          if (runtimeBiz) {
            (worldSystem as any)[key] = {
              ...bizConfig,
              funds: runtimeBiz.资金,
              assets: (runtimeBiz.资产列表 ?? []).map(a => ({
                id: a.id || `asset-${Math.random().toString(36).slice(2, 8)}`,
                name: a.名称 || a.类型 || a.id || '未命名资产',
                type: a.类型 || '',
                level: a.等级 ?? 1,
                maxLevel: a.最高等级 ?? 3,
                description: a.描述 || '',
                status: normalizeAssetStatus(a.状态),
                income: { base: a.基础收益 ?? 5, perLevel: a.每级收益 ?? 3, cycle: bizConfig.cycleName || '天' },
                maintenance: a.维护费 ?? 2,
              })),
              transactionLog: (runtimeBiz.交易日志 || []).map((t, i) => ({
                cycle: i + 1, type: t.类型, description: t.描述, amount: t.金额,
              })),
            };
          } else {
            (worldSystem as any)[key] = bizConfig;
          }
        } else {
          (worldSystem as any)[key] = (mod.moduleConfig || mod.data);
        }
        if (mod.name) moduleNames[key] = mod.name;
      }
    }
  }

  const statMod = worldDef?.modules?.find(m => m.moduleId === 'stat' && m.enabled);
  const statModuleData = statMod?.moduleConfig as any;
  const statConfig = statModuleData ? {
    attrA: { name: statModuleData.attrA?.name || '生命' },
    attrB: { name: statModuleData.attrB?.name || '能量' },
    dim1: { name: statModuleData.dim1?.name || '属性1' },
    dim2: { name: statModuleData.dim2?.name || '属性2' },
    dim3: { name: statModuleData.dim3?.name || '属性3' },
    dim4: { name: statModuleData.dim4?.name || '属性4' },
    dim5: { name: statModuleData.dim5?.name || '属性5' },
    dim6: { name: statModuleData.dim6?.name || '属性6' },
  } : undefined;

  return (
    <div className="game-journey__status-panel" style={{
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      padding: '1rem',
      overflowY: 'auto',
      height: '100%',
    }}>
      <CustomModulePanel gameState={gameState} worldId={worldId} onButton={onCustomModuleButton} />

      {/* ===== 🆕 房间系统入口按钮 ===== */}
      <button
        onClick={() => setShowRoom(true)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 16px',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-md)',
          cursor: 'pointer',
          width: '100%',
          fontSize: 'var(--font-size-md)',
          transition: 'all 0.15s',
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.background = 'var(--bg-tertiary)'; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-secondary)'; }}
      >
        <Home size={18} color="var(--accent)" />
        <span>🏠 我的房间</span>
        <span style={{ marginLeft: 'auto', fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>点击打开 →</span>
      </button>

      {/* 世界状态 */}
      <div className="surface-card game-journey__status-card" style={{ padding: '1rem' }}>
        <h4 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          世界状态
        </h4>
        <div style={{ fontSize: 'var(--font-size-sm)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {(!displayWorldTime && !world.空间定位.当前位置) ? (
            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: 'var(--font-size-sm)' }}>
              等待世界展开...
            </span>
          ) : (
            <>
              {displayWorldTime && <StatusRow icon={<Clock size={13} />} text={displayWorldTime} />}
              {toDisplayText(world.空间定位.当前位置) && <StatusRow icon={<MapPin size={13} />} text={toDisplayText(world.空间定位.当前位置)} />}
              {toDisplayText(world.时间系统.当前天气) && <StatusRow icon={<Cloud size={13} />} text={toDisplayText(world.时间系统.当前天气)} />}
            </>
          )}
        </div>
      </div>

      {/* 当前目标 */}
      {toDisplayText(player.当前目标) && (
        <div className="surface-card game-journey__status-card" style={{ padding: '1rem' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            当前目标
          </h4>
          <div style={{ fontSize: 'var(--font-size-md)', color: 'var(--accent)' }}>
            {toDisplayText(player.当前目标)}
          </div>
        </div>
      )}

      {/* 生存状态 */}
      {!hasStatModule && (
        <div className="surface-card game-journey__status-card" style={{ padding: '1rem' }}>
          <h4 style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-muted)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            生存状态
          </h4>
          <GaugeBar icon={<Heart size={11} color="var(--danger)" />} label="血量" value={player.生存状态?.血量 ?? 100} max={100} color="var(--danger)" />
          <GaugeBar icon={<Zap size={11} color="var(--warning)" />} label="体力" value={player.生存状态?.体力值 ?? 100} max={100} color="var(--warning)" />
        </div>
      )}

      {hasStatModule && (() => {
        const cfg = statConfig;
        const ss = player.生存状态;
        const getVal = (key: string, fallback: number) => typeof ss[key] === 'number' ? ss[key] as number : fallback;
        const statModData = statMod?.moduleConfig as any;
        const specialFromConfig = Array.isArray(statModData?.special) ? statModData.special : [];
        const special = specialFromConfig.map((sp: any) => ({
          id: sp.id, name: sp.name || sp.id,
          value: getVal(sp.id, 0),
          range: sp.range || [0, 100],
          description: sp.description || '',
        }));
        const mergedData = {
          attrA: { name: cfg?.attrA?.name || '生命', current: ss.血量, max: 100 },
          attrB: { name: cfg?.attrB?.name || '能量', current: ss.体力值, max: 100 },
          dim1: { name: cfg?.dim1?.name || '属性1', value: getVal('dim1', 50), range: [0, 100] as [number, number] },
          dim2: { name: cfg?.dim2?.name || '属性2', value: getVal('dim2', 50), range: [0, 100] as [number, number] },
          dim3: { name: cfg?.dim3?.name || '属性3', value: getVal('dim3', 50), range: [0, 100] as [number, number] },
          dim4: { name: cfg?.dim4?.name || '属性4', value: getVal('dim4', 50), range: [0, 100] as [number, number] },
          dim5: { name: cfg?.dim5?.name || '属性5', value: getVal('dim5', 50), range: [0, 100] as [number, number] },
          dim6: { name: cfg?.dim6?.name || '属性6', value: getVal('dim6', 50), range: [0, 100] as [number, number] },
          special,
        };
        return (
          <>
            <BaseStatsCard data={mergedData as any} title={moduleNames?.['数值属性']} />
            <SixDimCard data={mergedData as any} title={moduleNames?.['数值属性'] ? moduleNames['数值属性'] + ' · 六维' : undefined} />
          </>
        );
      })()}

      {progressionConfig && (
        <ProgressionCard
          config={progressionConfig}
          state={{ currentTierIndex: player.当前段位索引 ?? 0, currentXP: player.当前经验值 ?? 0 }}
          title={worldDef?.modules?.find(m => m.moduleId === 'progression')?.name || '成长体系'}
          statNames={statConfig ? {
            attrA: statConfig.attrA.name,
            attrB: statConfig.attrB.name,
            dim1: statConfig.dim1.name,
            dim2: statConfig.dim2.name,
            dim3: statConfig.dim3.name,
            dim4: statConfig.dim4.name,
            dim5: statConfig.dim5.name,
            dim6: statConfig.dim6.name,
          } : undefined}
        />
      )}

      {worldSystem.生存资源 && (() => {
        const runtimeResources = player.生存资源;
        const mergedData = { ...worldSystem.生存资源 };
        if (runtimeResources && mergedData.resources) {
          mergedData.resources = mergedData.resources.map(res => {
            const runtime = runtimeResources[res.id];
            if (runtime) return { ...res, amount: runtime.数量 ?? res.amount, max: runtime.最大值 ?? res.max };
            return res;
          });
        }
        return (
          <SurvivalCard
            data={mergedData}
            title={moduleNames?.['生存资源']}
            runtimeResources={runtimeResources as any}
            onGenerateRecipe={onSurvivalGenerateRecipe}
            onCraft={onSurvivalCraft}
            onDeleteRecipe={onSurvivalDeleteRecipe}
            isGeneratingRecipe={isGeneratingRecipe}
            onOpenOverlay={onOpenSurvivalOverlay}
            recentChanges={survivalChangeLog}
          />
        );
      })()}

      {(businessData || worldSystem.经营资产) && (
        <BusinessCard
          data={(businessData || worldSystem.经营资产) as BusinessModuleSchema}
          title={moduleNames?.['经营资产']}
          onOpenOverlay={onOpenBusinessOverlay ?? (() => {})}
        />
      )}

      {/* ===== 🆕 房间系统弹窗 ===== */}
      {showRoom && <RoomSystem onClose={() => setShowRoom(false)} />}
    </div>
  );
}