
import React, { useState, useEffect, useCallback } from 'react';
import { 
  Moon, Shield, Eye, HeartPulse, Crosshair, User, Users, Gavel, 
  RotateCcw, History, Sun, Skull, Info, Mic2, Check, 
  AlertCircle, Dices, ChevronRight, Sparkles
} from 'lucide-react';
import { ROLES, PHASES } from './constants';
import { Player, NightActions, ActionHistory, RoleType } from './types';
import { generateNarration } from './services/aiService';

// UI Components
const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <div className={`bg-white/80 backdrop-blur-xl rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/60 ${className}`}>
    {children}
  </div>
);

const Button: React.FC<{ 
  onClick?: () => void; 
  disabled?: boolean; 
  variant?: 'primary' | 'secondary' | 'danger' | 'outline' | 'ai'; 
  className?: string; 
  children: React.ReactNode 
}> = ({ onClick, disabled, variant = 'primary', className = "", children }) => {
  const baseStyle = "w-full py-4 rounded-2xl font-bold text-lg tracking-wide transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-2";
  const variants = {
    primary: "bg-zinc-900 text-white hover:bg-black disabled:bg-zinc-200 disabled:text-zinc-400 shadow-xl shadow-zinc-200/50",
    secondary: "bg-white text-zinc-900 hover:bg-zinc-50 border border-zinc-200 disabled:opacity-50 shadow-sm",
    danger: "bg-red-500 text-white hover:bg-red-600 shadow-xl shadow-red-200/50",
    outline: "border-2 border-zinc-200 text-zinc-500 hover:bg-zinc-50",
    ai: "bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:opacity-90 shadow-xl shadow-indigo-200"
  };
  return (
    <button onClick={onClick} disabled={disabled} className={`${baseStyle} ${variants[variant]} ${className}`}>
      {children}
    </button>
  );
};

const HistoryPanel: React.FC<{ title: string; data: any[] }> = ({ title, data }) => {
  if (!data || data.length === 0) return null;
  return (
    <div className="mt-6 p-4 bg-white/40 rounded-2xl border border-white/50 animate-in fade-in slide-in-from-bottom-2 backdrop-blur-sm">
      <div className="flex items-center gap-2 mb-3 text-zinc-400 text-xs font-bold uppercase tracking-wider">
        <History size={14} />
        <span>{title} 历史记录</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {data.map((h, i) => (
          <div key={i} className="px-3 py-1.5 bg-white/80 rounded-lg text-sm font-semibold shadow-sm border border-zinc-100 text-zinc-600 flex items-center gap-1">
             <span className="text-zinc-400 text-xs mr-1">D{h.day}</span>
             {h.target ? <span className="text-zinc-900">{h.target}号</span> : <span className="text-zinc-400 italic">空</span>}
          </div>
        ))}
      </div>
    </div>
  );
};

const App = () => {
  // State
  const [gamePhase, setGamePhase] = useState<string>(PHASES.COVER);
  const [playerCount, setPlayerCount] = useState<number>(12);
  const [players, setPlayers] = useState<Player[]>([]);
  const [dayCount, setDayCount] = useState<number>(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [historyStack, setHistoryStack] = useState<any[]>([]);
  const [showWolfConfirm, setShowWolfConfirm] = useState<boolean>(false);
  const [aiNarration, setAiNarration] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState<boolean>(false);

  // Actions
  const [nightActions, setNightActions] = useState<NightActions>({
    guardedId: null,
    wolfTargetId: null,
    witchSave: false,
    witchPoisonId: null,
    seerCheckId: null
  });
  
  const [actionHistory, setActionHistory] = useState<ActionHistory>({
    GUARD: [], SEER: [], WOLF: [], WITCH_SAVE: [], WITCH_POISON: []
  });

  const [dayVoteTargetId, setDayVoteTargetId] = useState<number | null>(null);
  const [witchInventory, setWitchInventory] = useState({ antidote: true, poison: true });
  const [lastGuardedId, setLastGuardedId] = useState<number | null>(null);
  const [winner, setWinner] = useState<string | null>(null);
  const [speechDirection, setSpeechDirection] = useState<string | null>(null);
  const [pendingDeaths, setPendingDeaths] = useState<Player[]>([]); 
  const [currentDeathProcessing, setCurrentDeathProcessing] = useState<Player | null>(null);
  const [isProcessingMorningDeaths, setIsProcessingMorningDeaths] = useState<boolean>(false);

  // Initialize
  useEffect(() => {
    setPlayers(Array.from({ length: playerCount }, (_, i) => ({
      id: i + 1,
      roleName: '空',
      alive: true,
      idiotLives: 2, 
      isIdiotRevealed: false,
      deathReason: null,
      deathDay: null
    })));
  }, [playerCount]);

  const randomizeRoles = () => {
    let roles = ['预言家', '女巫']; 
    let wolfCount = Math.floor(playerCount / 3);
    if (playerCount >= 9) roles.push('猎人');
    if (playerCount >= 11) roles.push('守卫');
    if (playerCount >= 13) roles.push('白痴');
    let villagerCount = playerCount - wolfCount - roles.length;
    let finalRoles = [...Array(wolfCount).fill('狼人'), ...Array(villagerCount).fill('平民'), ...roles];

    for (let i = finalRoles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [finalRoles[i], finalRoles[j]] = [finalRoles[j], finalRoles[i]];
    }
    setPlayers(prev => prev.map((p, i) => ({ ...p, roleName: finalRoles[i] || '平民' })));
  };

  const updateRole = (id: number, newRoleName: string) => {
    if (newRoleName === '空') {
       setPlayers(prev => prev.map(p => p.id === id ? { ...p, roleName: newRoleName } : p));
       return;
    }
    const wolfLimit = Math.floor(playerCount / 3);
    const limits: Record<string, number> = { '狼人': wolfLimit, '预言家': 1, '女巫': 1, '猎人': 1, '守卫': 1, '白痴': 1 };
    const currentCount = players.filter(p => p.roleName === newRoleName && p.id !== id).length;
    if (newRoleName !== '平民' && currentCount >= (limits[newRoleName] || 0)) {
      alert(`⚠️ 角色上限提醒\n当前人数下 [${newRoleName}] 最多配置 ${limits[newRoleName]} 人`);
      return;
    }
    setPlayers(prev => prev.map(p => p.id === id ? { ...p, roleName: newRoleName } : p));
  };

  const saveSnapshot = useCallback(() => {
    setHistoryStack(prev => [...prev, JSON.parse(JSON.stringify({
      players, gamePhase, dayCount, logs, nightActions, dayVoteTargetId,
      witchInventory, lastGuardedId, winner, speechDirection, actionHistory,
      pendingDeaths, currentDeathProcessing, isProcessingMorningDeaths
    }))]);
  }, [players, gamePhase, dayCount, logs, nightActions, dayVoteTargetId, witchInventory, lastGuardedId, winner, speechDirection, actionHistory, pendingDeaths, currentDeathProcessing, isProcessingMorningDeaths]);

  const handleUndo = () => {
    if (historyStack.length === 0) return;
    const s = historyStack[historyStack.length - 1];
    setPlayers(s.players);
    setGamePhase(s.gamePhase);
    setDayCount(s.dayCount);
    setLogs(s.logs);
    setNightActions(s.nightActions);
    setDayVoteTargetId(s.dayVoteTargetId);
    setWitchInventory(s.witchInventory);
    setLastGuardedId(s.lastGuardedId);
    setWinner(s.winner);
    setSpeechDirection(s.speechDirection);
    setActionHistory(s.actionHistory);
    setPendingDeaths(s.pendingDeaths);
    setCurrentDeathProcessing(s.currentDeathProcessing);
    setIsProcessingMorningDeaths(s.isProcessingMorningDeaths);
    setHistoryStack(prev => prev.slice(0, -1));
  };

  const addLog = (msg: string) => setLogs(prev => [`第 ${dayCount} 天 | ${msg}`, ...prev]);

  const validateSetup = () => {
    const emptyPlayers = players.filter(p => p.roleName === '空');
    if (emptyPlayers.length > 0) {
        alert(`还有 ${emptyPlayers.length} 个位置未配置角色！`);
        return false;
    }
    return true;
  };

  const checkWinCondition = (currentPlayers: Player[]) => {
    const alive = currentPlayers.filter(p => p.alive);
    const wolves = alive.filter(p => p.roleName === '狼人').length;
    const gods = alive.filter(p => {
      const role = Object.values(ROLES).find(r => r.name === p.roleName);
      return role?.type === RoleType.GOD;
    }).length;
    const villagers = alive.filter(p => p.roleName === '平民').length;
    if (wolves === 0) return '好人阵营';
    if (gods === 0 || villagers === 0) return '狼人阵营';
    return null;
  };

  // 统一死亡结算序列
  const triggerDeathSequence = (victim: Player) => {
    const win = checkWinCondition(players);
    if (win) {
      setWinner(win);
      setGamePhase(PHASES.GAME_OVER);
      return;
    }

    setCurrentDeathProcessing(victim);
    if (victim.roleName === '猎人' && victim.deathReason !== '女巫毒药') {
      setGamePhase(PHASES.DAY_HUNTER);
    } else {
      setGamePhase(PHASES.DAY_LAST_WORDS);
    }
  };

  const processNextDeath = () => {
    const win = checkWinCondition(players);
    if (win) {
      setWinner(win);
      setGamePhase(PHASES.GAME_OVER);
      return;
    }

    if (pendingDeaths.length === 0) {
      setCurrentDeathProcessing(null); // 重要：处理完毕后清除，防止幽灵环节
      if (isProcessingMorningDeaths) {
        setIsProcessingMorningDeaths(false);
        setSpeechDirection(Math.random() > 0.5 ? '死者左手边' : '死者右手边');
        setGamePhase(PHASES.DAY_VOTE);
      } else {
        setGamePhase(PHASES.NIGHT_TRANSITION);
      }
      return;
    }

    const next = pendingDeaths[0];
    setPendingDeaths(prev => prev.slice(1));
    triggerDeathSequence(next);
  };

  const resolveNight = () => {
    let deaths: {id: number, cause: string}[] = [];
    let wolfKillId = nightActions.wolfTargetId;
    const guardAlive = players.find(p => p.roleName === '守卫')?.alive;
    const witchAlive = players.find(p => p.roleName === '女巫')?.alive;
    const actualGuardedId = guardAlive ? nightActions.guardedId : null;
    const isGuarded = actualGuardedId === wolfKillId && wolfKillId !== null;

    if (witchAlive && nightActions.witchSave) {
      setWitchInventory(prev => ({ ...prev, antidote: false }));
      if (isGuarded) {
        deaths.push({ id: wolfKillId!, cause: '同守同救' });
      } else {
        wolfKillId = null; 
      }
    } else if (isGuarded) {
      wolfKillId = null;
    }

    if (wolfKillId) deaths.push({ id: wolfKillId, cause: '狼刀' });

    if (witchAlive && nightActions.witchPoisonId) {
      setWitchInventory(prev => ({ ...prev, poison: false }));
      deaths.push({ id: nightActions.witchPoisonId, cause: '女巫毒药' });
    }

    const updatedPlayers = [...players];
    const deathList: Player[] = [];

    deaths.forEach(d => {
      const pIndex = updatedPlayers.findIndex(x => x.id === d.id);
      if (pIndex === -1) return;
      const p = updatedPlayers[pIndex];
      
      if (p.alive) {
        let actualDeath = true;
        if (p.roleName === '白痴' && d.cause !== '女巫毒药') {
          p.idiotLives -= 1;
          if (p.idiotLives > 0) {
            actualDeath = false;
            p.isIdiotRevealed = true;
            addLog(`${p.id}号(白痴) 挡刀存活`);
          }
        }

        if (actualDeath) {
          p.alive = false;
          p.deathReason = d.cause;
          p.deathDay = dayCount;
          deathList.push({...p});
          addLog(`${p.id}号 死亡 (${d.cause})`);
        }
      }
    });

    setPlayers(updatedPlayers);
    setPendingDeaths(deathList);
    setLastGuardedId(actualGuardedId);
    setGamePhase(PHASES.DAY_ANNOUNCE);
    setAiNarration(null);
  };

  const handleAiNarration = async () => {
    setIsAiLoading(true);
    try {
      const deathDescriptions = pendingDeaths.map(p => `${p.id}号玩家`);
      const narration = await generateNarration(deathDescriptions, dayCount);
      setAiNarration(narration);
    } catch (error) {
      console.error("AI Narration error:", error);
      setAiNarration("太阳照常升起，但空气中弥漫着不安的味道。");
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleNextPhase = () => {
    if (gamePhase === PHASES.SETUP && !validateSetup()) return;
    if (gamePhase === PHASES.NIGHT_WOLF && !nightActions.wolfTargetId) {
      setShowWolfConfirm(true);
      return;
    }
    saveSnapshot();
    
    switch(gamePhase) {
      case PHASES.SETUP: 
        setGamePhase(PHASES.NIGHT_TRANSITION); break;
      case PHASES.NIGHT_TRANSITION: 
        setDayCount(d => d + 1);
        setNightActions({ guardedId: null, wolfTargetId: null, witchSave: false, witchPoisonId: null, seerCheckId: null });
        setGamePhase(PHASES.NIGHT_GUARD); break;
      case PHASES.NIGHT_GUARD:
        setActionHistory(h => ({...h, GUARD: [...h.GUARD, {day: dayCount, target: nightActions.guardedId}]}));
        setGamePhase(PHASES.NIGHT_SEER); break;
      case PHASES.NIGHT_SEER:
        setActionHistory(h => ({...h, SEER: [...h.SEER, {day: dayCount, target: nightActions.seerCheckId}]}));
        setGamePhase(PHASES.NIGHT_WOLF); break;
      case PHASES.NIGHT_WOLF:
        setActionHistory(h => ({...h, WOLF: [...h.WOLF, {day: dayCount, target: nightActions.wolfTargetId}]}));
        setGamePhase(PHASES.NIGHT_WITCH); break;
      case PHASES.NIGHT_WITCH:
        setActionHistory(h => ({
          ...h, 
          WITCH_SAVE: [...h.WITCH_SAVE, {day: dayCount, target: nightActions.witchSave ? nightActions.wolfTargetId : null}],
          WITCH_POISON: [...h.WITCH_POISON, {day: dayCount, target: nightActions.witchPoisonId}]
        }));
        resolveNight(); break;
      case PHASES.DAY_ANNOUNCE:
        if (pendingDeaths.length > 0) {
          setIsProcessingMorningDeaths(true);
          processNextDeath();
        } else {
          setSpeechDirection(Math.random() > 0.5 ? '死者左手边' : '死者右手边');
          setGamePhase(PHASES.DAY_VOTE);
        } break;
      case PHASES.DAY_VOTE:
        setGamePhase(PHASES.NIGHT_TRANSITION); break;
      default: break;
    }
  };

  // Helper for UI
  const PlayerGrid = ({ selectable, onSelect, selectedId, filter = (p: Player) => true }: any) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-4 mb-6">
      {players.map(p => {
        const isSelected = selectedId === p.id;
        const isDisabled = !p.alive || !filter(p);
        const roleKey = Object.keys(ROLES).find(k => ROLES[k].name === p.roleName) || 'EMPTY';
        const roleDef = ROLES[roleKey];
        const Icon = roleDef.icon;
        
        return (
          <div key={p.id} className="relative group">
            {gamePhase === PHASES.SETUP && (
               <select 
                  value={p.roleName} 
                  onChange={e => updateRole(p.id, e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
               >
                  {Object.values(ROLES).map(r => <option key={r.name} value={r.name}>{r.name}</option>)}
               </select>
            )}

            <button
              disabled={!selectable || (isDisabled && gamePhase !== PHASES.SETUP)}
              onClick={() => onSelect(p.id)}
              className={`
                relative w-full aspect-[3/4] rounded-[1.8rem] flex flex-col items-center justify-center p-2 transition-all duration-300 overflow-hidden backdrop-blur-sm
                ${!p.alive 
                   ? 'bg-zinc-100 opacity-60 grayscale cursor-not-allowed' 
                   : `bg-gradient-to-br ${roleDef.gradient} border hover:shadow-xl hover:-translate-y-1 ${isSelected ? `border-zinc-900 ring-4 ring-zinc-100 scale-105 z-10 ${roleDef.shadow}` : 'border-white/50 shadow-sm'}`
                }
              `}
            >
              <div className="absolute top-3 left-4 text-xl font-black text-zinc-900/80 font-sans z-10">{p.id}</div>
              {gamePhase === PHASES.SETUP && <ChevronRight size={14} className="absolute top-4 right-4 text-zinc-300" />}
              <div className={`relative z-0 p-3 rounded-full bg-white/40 backdrop-blur-sm shadow-inner mb-2 ${p.alive && isSelected ? 'scale-110' : ''} transition-transform`}>
                 <Icon className={`w-8 h-8 ${roleDef.text}`} strokeWidth={2} />
              </div>
              <span className={`text-xs font-bold tracking-widest ${roleDef.text} uppercase z-10`}>{p.roleName}</span>
              {!p.alive && (
                <div className="absolute inset-0 bg-zinc-200/50 flex items-center justify-center z-20 backdrop-blur-[1px]">
                   <div className="bg-zinc-800 text-white text-xs font-black px-3 py-1 rounded-full -rotate-12 shadow-lg border-2 border-white">OUT</div>
                </div>
              )}
              {p.isIdiotRevealed && p.alive && (
                <div className="absolute bottom-0 inset-x-0 bg-yellow-400/90 text-yellow-900 text-[10px] font-bold py-1 text-center backdrop-blur-sm z-20">已翻牌</div>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );

  const Header = () => (
    <header className="px-6 py-4 flex justify-between items-center bg-white/60 backdrop-blur-xl sticky top-0 z-40 border-b border-zinc-200/50">
      <div className="flex items-center gap-3">
        <div className="bg-zinc-900 text-white p-2.5 rounded-xl shadow-lg shadow-zinc-200">
          <Gavel size={18} strokeWidth={2.5} />
        </div>
        <span className="font-bold text-xl text-zinc-900 tracking-tight">法官助手</span>
      </div>
      <div className="flex items-center gap-3">
        {historyStack.length > 0 && (
          <button onClick={handleUndo} className="p-2.5 rounded-full bg-white/50 hover:bg-white text-zinc-600 transition-colors border border-zinc-200/50 shadow-sm active:scale-95">
            <RotateCcw size={18} />
          </button>
        )}
        {gamePhase !== PHASES.SETUP && gamePhase !== PHASES.COVER && (
          <span className="px-4 py-1.5 bg-zinc-900 rounded-full text-xs font-bold text-white shadow-md shadow-zinc-200">
            第 {dayCount} 天
          </span>
        )}
      </div>
    </header>
  );

  if (gamePhase === PHASES.COVER) return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col items-center justify-center p-8 relative overflow-hidden">
      <div className="absolute inset-0 z-0 opacity-[0.03] pointer-events-none overflow-hidden flex items-center justify-center">
         <Moon size={600} className="text-zinc-900" />
      </div>
      <div className="relative z-10 text-center space-y-10 animate-in fade-in slide-in-from-bottom-8 duration-1000">
        <div className="inline-flex p-10 bg-white rounded-[3rem] shadow-[0_30px_60px_rgba(0,0,0,0.05)] mb-6 ring-1 ring-zinc-100">
          <Moon size={80} className="text-zinc-900" strokeWidth={1} />
        </div>
        <div>
           <h1 className="text-6xl font-black text-zinc-900 tracking-tight mb-2">狼人杀</h1>
           <p className="text-2xl text-zinc-400 font-medium tracking-wide">AI 加持 · 尊享法官体验</p>
        </div>
        <Button onClick={() => setGamePhase(PHASES.SETUP)} className="!w-56 !rounded-full mx-auto !py-5 text-xl shadow-2xl shadow-zinc-300">
          开始游戏
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F2F2F7] text-zinc-900 font-sans max-w-lg mx-auto flex flex-col shadow-2xl overflow-hidden relative selection:bg-zinc-200">
      <Header />
      <main className="flex-1 p-6 overflow-y-auto pb-32 scroll-smooth relative z-10 no-scrollbar">
        {gamePhase === PHASES.SETUP && (
          <div className="space-y-8 animate-in fade-in duration-500">
            <Card className="p-6">
              <div className="flex justify-between items-center mb-6">
                <span className="text-zinc-400 font-bold text-sm uppercase tracking-wider">玩家人数</span>
                <span className="text-3xl font-black">{playerCount}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {[9,10,11,12,13,14,15].map(n => (
                  <button key={n} onClick={()=>setPlayerCount(n)} className={`w-11 h-11 rounded-full text-sm font-bold transition-all duration-300 ${playerCount===n ? 'bg-zinc-900 text-white scale-110 shadow-xl' : 'bg-white text-zinc-400 hover:bg-zinc-100'}`}>
                    {n}
                  </button>
                ))}
              </div>
            </Card>
            <div className="space-y-4">
               <div className="flex justify-between items-end px-2">
                 <h3 className="text-lg font-bold text-zinc-400">身份配置</h3>
                 <button onClick={randomizeRoles} className="text-sm font-bold text-blue-600 flex items-center gap-1 hover:opacity-80 transition-opacity bg-blue-50 px-3 py-1.5 rounded-lg"><Dices size={16}/> 一键随机</button>
               </div>
               <PlayerGrid selectable={true} onSelect={()=>{}} />
            </div>
            <Button onClick={handleNextPhase}>确认配置并开始</Button>
          </div>
        )}

        {gamePhase === PHASES.NIGHT_TRANSITION && (
          <div className="h-full flex flex-col items-center justify-center text-center animate-in zoom-in duration-700">
            <div className="w-40 h-40 bg-zinc-900 rounded-full flex items-center justify-center mb-10 shadow-2xl shadow-zinc-400 ring-8 ring-white/50">
              <Moon size={64} className="text-white" strokeWidth={1.5} />
            </div>
            <h2 className="text-5xl font-black mb-4 tracking-tight text-zinc-900">第 {dayCount + 1} 夜</h2>
            <p className="text-xl text-zinc-400 font-medium mb-16">全员请闭眼</p>
            <Button onClick={handleNextPhase} className="!w-48 !rounded-full !py-4 shadow-xl">天黑请闭眼</Button>
          </div>
        )}

        {gamePhase.startsWith('NIGHT_') && gamePhase !== PHASES.NIGHT_TRANSITION && (
          <div className="animate-in slide-in-from-right-8 duration-500">
            <Card className="p-6 mb-8 flex items-start gap-5 bg-white/90 border-zinc-100/50">
              <div className={`p-4 rounded-3xl shadow-sm bg-gradient-to-br ${
                gamePhase.includes('WOLF') ? ROLES.WEREWOLF.gradient :
                gamePhase.includes('GUARD') ? ROLES.GUARD.gradient :
                gamePhase.includes('SEER') ? ROLES.SEER.gradient : ROLES.WITCH.gradient
              } ${
                gamePhase.includes('WOLF') ? ROLES.WEREWOLF.text :
                gamePhase.includes('GUARD') ? ROLES.GUARD.text :
                gamePhase.includes('SEER') ? ROLES.SEER.text : ROLES.WITCH.text
              }`}>
                {gamePhase.includes('WOLF') && <Moon size={32}/>}
                {gamePhase.includes('GUARD') && <Shield size={32}/>}
                {gamePhase.includes('SEER') && <Eye size={32}/>}
                {gamePhase.includes('WITCH') && <HeartPulse size={32}/>}
              </div>
              <div>
                <h3 className="font-bold text-2xl mb-2 text-zinc-900">
                  {gamePhase === PHASES.NIGHT_GUARD && "守卫环节"}
                  {gamePhase === PHASES.NIGHT_SEER && "预言家环节"}
                  {gamePhase === PHASES.NIGHT_WOLF && "狼人环节"}
                  {gamePhase === PHASES.NIGHT_WITCH && "女巫环节"}
                </h3>
                <p className="text-base text-zinc-500 font-medium leading-relaxed">
                   {gamePhase === PHASES.NIGHT_GUARD && "请选择今晚要守护的玩家。"}
                   {gamePhase === PHASES.NIGHT_SEER && "请选择要查验身份的玩家。"}
                   {gamePhase === PHASES.NIGHT_WOLF && "请寻找目标进行击杀。"}
                   {gamePhase === PHASES.NIGHT_WITCH && (nightActions.wolfTargetId ? `${nightActions.wolfTargetId}号 倒牌了。使用解药吗？` : "平安夜。使用毒药吗？")}
                </p>
              </div>
            </Card>
            {gamePhase === PHASES.NIGHT_GUARD && (
               <><PlayerGrid selectable={true} onSelect={(id: number) => setNightActions(n => ({...n, guardedId: n.guardedId === id ? null : id}))} selectedId={nightActions.guardedId} filter={(p: Player) => p.id !== lastGuardedId} /><HistoryPanel title="守卫" data={actionHistory.GUARD} /></>
            )}
            {gamePhase === PHASES.NIGHT_SEER && (
              <><PlayerGrid selectable={true} onSelect={(id: number) => setNightActions(n => ({...n, seerCheckId: id}))} selectedId={nightActions.seerCheckId} />{nightActions.seerCheckId && (<div className="mt-6 text-center animate-in fade-in slide-in-from-bottom-4"><div className="inline-flex items-center gap-4 px-8 py-4 bg-white rounded-full shadow-xl border border-zinc-50"><span className="font-bold text-xl text-zinc-900">{nightActions.seerCheckId}号 是</span>{players.find(p=>p.id===nightActions.seerCheckId)?.roleName === '狼人' ? <span className="text-red-500 font-black text-xl flex items-center gap-2"><Moon size={20} fill="currentColor"/> 狼人</span> : <span className="text-emerald-500 font-black text-xl flex items-center gap-2"><Check size={20}/> 好人</span>}</div></div>)}<HistoryPanel title="预言家" data={actionHistory.SEER} /></>
            )}
            {gamePhase === PHASES.NIGHT_WOLF && (
              <><PlayerGrid selectable={true} onSelect={(id: number) => setNightActions(n => ({...n, wolfTargetId: id}))} selectedId={nightActions.wolfTargetId} /><HistoryPanel title="狼人" data={actionHistory.WOLF} /></>
            )}
            {gamePhase === PHASES.NIGHT_WITCH && (
              <div className="space-y-6">
                 {nightActions.wolfTargetId && (<div className="text-center p-6 bg-red-50 rounded-3xl border border-red-100 shadow-inner"><span className="text-red-400 text-xs font-bold uppercase tracking-wider block mb-2">昨晚死亡</span><div className="text-4xl font-black text-red-500">{nightActions.wolfTargetId} 号</div></div>)}
                 <div className="grid grid-cols-2 gap-4">
                    <button disabled={!witchInventory.antidote} onClick={() => setNightActions(n => ({...n, witchSave: !n.witchSave}))} className={`p-6 rounded-3xl font-bold text-lg transition-all border-2 flex flex-col items-center justify-center gap-2 ${nightActions.witchSave ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg' : 'bg-white border-zinc-100 text-zinc-400'}`}><HeartPulse size={24} />使用解药</button>
                    <button disabled={!witchInventory.poison} onClick={() => setNightActions(n => ({...n, witchPoisonId: nightActions.witchPoisonId ? null : -1}))} className={`p-6 rounded-3xl font-bold text-lg transition-all border-2 flex flex-col items-center justify-center gap-2 ${nightActions.witchPoisonId !== null ? 'bg-purple-500 border-purple-500 text-white shadow-lg' : 'bg-white border-zinc-100 text-zinc-400'}`}><Skull size={24} />使用毒药</button>
                 </div>
                 {nightActions.witchPoisonId !== null && (
                   <div className="animate-in slide-in-from-bottom-4"><p className="text-center text-xs text-zinc-400 mb-4 uppercase font-bold tracking-wider">选择毒杀目标</p><PlayerGrid selectable={true} onSelect={(id: number) => setNightActions(n => ({...n, witchPoisonId: id}))} selectedId={nightActions.witchPoisonId} filter={(p: Player) => p.id !== nightActions.wolfTargetId} /></div>
                 )}
              </div>
            )}
          </div>
        )}

        {showWolfConfirm && (
           <div className="absolute inset-0 z-50 flex items-end justify-center bg-zinc-900/30 backdrop-blur-sm animate-in fade-in">
              <div className="w-full max-w-lg bg-white rounded-t-[2.5rem] p-8 space-y-6 animate-in slide-in-from-bottom duration-300 shadow-2xl">
                 <div className="text-center"><div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-4"><AlertCircle size={32} className="text-zinc-400" /></div><h3 className="text-2xl font-bold mb-2 text-zinc-900">确认空刀？</h3><p className="text-zinc-500 font-medium">狼人未选择任何目标，这将导致平安夜。</p></div>
                 <div className="space-y-3"><Button onClick={() => { setShowWolfConfirm(false); handleNextPhase(); }} variant="primary">确认平安夜</Button><Button onClick={() => setShowWolfConfirm(false)} variant="secondary">取消</Button></div>
              </div>
           </div>
        )}

        {gamePhase === PHASES.DAY_ANNOUNCE && (
           <div className="text-center py-10 space-y-10 animate-in zoom-in duration-500">
              <Sun size={80} className="mx-auto text-yellow-500 drop-shadow-lg" />
              <h2 className="text-5xl font-black text-zinc-900">天亮了</h2>
              <div className="space-y-4">
                 {pendingDeaths.length > 0 ? pendingDeaths.map((p,i) => (
                    <div key={i} className="text-xl font-bold text-red-600 bg-red-50 py-4 px-8 rounded-full shadow-sm inline-block border border-red-100 mx-2">{p.id}号 死亡</div>
                 )) : <div className="text-2xl font-bold text-emerald-600 bg-emerald-50 py-4 px-10 rounded-full shadow-sm inline-block border border-emerald-100">昨晚平安夜</div>}
              </div>
              
              {aiNarration ? (
                <Card className="p-6 text-zinc-600 italic leading-relaxed text-lg border-indigo-100 bg-indigo-50/30 animate-in fade-in">
                  “{aiNarration}”
                </Card>
              ) : (
                <Button variant="ai" onClick={handleAiNarration} disabled={isAiLoading}>
                  {isAiLoading ? "AI 正在编织故事..." : <><Sparkles size={20}/> 生成 AI 晨间故事</>}
                </Button>
              )}
              
              <Button onClick={handleNextPhase}>{pendingDeaths.length > 0 ? "开始结算" : "进入投票"}</Button>
           </div>
        )}

        {(gamePhase === PHASES.DAY_VOTE || gamePhase === PHASES.DAY_HUNTER) && (
           <div className="animate-in slide-in-from-right-8">
              <div className="flex justify-between items-center mb-8"><h3 className="text-2xl font-bold text-zinc-900">{gamePhase === PHASES.DAY_HUNTER ? "猎人开枪" : "放逐投票"}</h3>{speechDirection && <span className="text-xs font-bold text-blue-600 bg-blue-50 px-4 py-2 rounded-full border border-blue-100">{speechDirection}</span>}</div>
              {gamePhase === PHASES.DAY_HUNTER && <div className="mb-8 p-6 bg-orange-50 rounded-3xl border border-orange-100 text-orange-700 font-bold text-center">猎人 #{currentDeathProcessing?.id} 死亡。请选择要带走的目标。</div>}
              <PlayerGrid selectable={true} onSelect={(id: number) => setDayVoteTargetId(id === dayVoteTargetId ? null : id)} selectedId={dayVoteTargetId} filter={(p: Player) => gamePhase === PHASES.DAY_HUNTER ? p.id !== currentDeathProcessing?.id : true} />
              <div className="flex gap-4 mt-10">
                 <Button variant="secondary" onClick={() => { 
                    saveSnapshot(); 
                    if (gamePhase === PHASES.DAY_HUNTER) {
                       setGamePhase(PHASES.DAY_LAST_WORDS);
                    } else {
                       handleNextPhase();
                    }
                 }}>放弃/弃票</Button>
                 <Button disabled={!dayVoteTargetId} onClick={() => {
                    saveSnapshot();
                    const victim = players.find(x => x.id === dayVoteTargetId)!;
                    
                    // 白痴逻辑判定
                    if (victim.roleName === '白痴') {
                       victim.idiotLives -= 1;
                       if (victim.idiotLives > 0) {
                          victim.isIdiotRevealed = true;
                          addLog(`${dayVoteTargetId}号 (白痴) 免除放逐`);
                          setDayVoteTargetId(null);
                          if (gamePhase === PHASES.DAY_HUNTER) {
                            setGamePhase(PHASES.DAY_LAST_WORDS);
                          } else {
                            setGamePhase(PHASES.NIGHT_TRANSITION);
                          }
                          return;
                       }
                    }

                    const newVictim = {
                      ...victim,
                      alive: false,
                      deathReason: gamePhase === PHASES.DAY_HUNTER ? "猎人开枪" : "投票放逐",
                      deathDay: dayCount
                    };
                    
                    setPlayers(prev => prev.map(p => p.id === newVictim.id ? newVictim : p));
                    addLog(`${dayVoteTargetId}号 被 ${newVictim.deathReason}`);

                    // 重要：如果是猎人射击，将被带者入队前端
                    if (gamePhase === PHASES.DAY_HUNTER) {
                       setPendingDeaths(prev => [newVictim, ...prev]);
                       setDayVoteTargetId(null);
                       setGamePhase(PHASES.DAY_LAST_WORDS); // 跳转到猎人遗言
                    } else {
                       // 投票放逐直接触发死亡序列展示遗言
                       setDayVoteTargetId(null);
                       triggerDeathSequence(newVictim);
                    }
                 }} variant="danger">确认目标</Button>
              </div>
           </div>
        )}

        {gamePhase === PHASES.DAY_LAST_WORDS && currentDeathProcessing && (
           <div className="text-center py-10 animate-in fade-in">
              <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center mx-auto mb-8"><Mic2 size={40} className="text-zinc-400" /></div>
              <h2 className="text-4xl font-bold mb-4 text-zinc-900">遗言环节</h2>
              <p className="text-xl text-zinc-500 font-medium mb-10">玩家 #{currentDeathProcessing.id}</p>
              
              {/* 核心判定逻辑：
                  1. 首夜（Day 1）死于狼刀或同守同救
                  2. 任何时候死于投票放逐
                  3. 任何时候死于猎人开枪
              */}
              {(
                (currentDeathProcessing.deathDay === 1 && (currentDeathProcessing.deathReason === "狼刀" || currentDeathProcessing.deathReason === "同守同救")) ||
                (currentDeathProcessing.deathReason === "投票放逐") ||
                (currentDeathProcessing.deathReason === "猎人开枪")
              ) ? (
                <div className="bg-emerald-50 text-emerald-600 text-xl font-bold py-4 px-10 rounded-full inline-block mb-12 border border-emerald-100">请发表遗言</div>
              ) : (
                <div className="bg-red-50 text-red-500 text-xl font-bold py-4 px-10 rounded-full inline-block mb-12 border border-red-100">由于在非首夜被暗杀，没有遗言</div>
              )}
              
              <Button onClick={() => { 
                saveSnapshot(); 
                processNextDeath(); 
              }}>结束遗言</Button>
           </div>
        )}

        {gamePhase === PHASES.GAME_OVER && (
           <div className="text-center py-12 animate-in zoom-in duration-700">
              <Gavel size={80} className="mx-auto text-zinc-900 mb-8" />
              <h1 className="text-6xl font-black mb-10 text-zinc-900">游戏结束</h1>
              <div className={`text-3xl font-black py-8 px-12 rounded-[2.5rem] mb-12 ${winner?.includes('狼人') ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'}`}>{winner} 获胜</div>
              <Button onClick={() => window.location.reload()} variant="outline" className="!w-48 !rounded-full mx-auto">再来一局</Button>
           </div>
        )}
      </main>

      {gamePhase !== PHASES.COVER && gamePhase !== PHASES.GAME_OVER && (
        <div className="bg-white/80 backdrop-blur-xl border-t border-zinc-100 p-4 fixed bottom-0 w-full max-w-lg z-40 pb-8">
           {gamePhase.startsWith('NIGHT') ? <Button onClick={handleNextPhase}>确认 / 下一步</Button> : <div className="flex items-center gap-3 text-xs text-zinc-400 font-mono bg-zinc-50 px-4 py-3 rounded-xl border border-zinc-100"><Info size={14} className="shrink-0"/><span className="truncate">{logs[0] || "等待游戏开始..."}</span></div>}
        </div>
      )}
    </div>
  );
};

export default App;
