/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  Zap, 
  History, 
  Scissors, 
  Settings, 
  Trash2, 
  Copy, 
  Trash, 
  AlertTriangle,
  RotateCcw,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  TextCursor,
  Hash,
  Monitor,
  Video,
  Languages,
  Archive,
  Eye,
  Type,
  Code
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- MOCK CHROME API FOR PREVIEW ---
const isExtension = typeof chrome !== 'undefined' && chrome.tabs;

const mockChrome = {
  tabs: {
    query: async () => [
      { id: 1, title: 'GitHub - React', url: 'https://github.com/facebook/react' },
      { id: 2, title: 'Tailwind CSS Docs', url: 'https://tailwindcss.com/docs' },
      { id: 3, title: 'AI Studio Home', url: 'https://aistudio.google.com' },
    ],
    remove: async () => {},
    create: async ({ url }: { url: string }) => { console.log('Mock: Opening', url); },
    sendMessage: async (id: number, msg: any) => {
      console.log('Mock: Sent message to tab', id, msg);
      if (msg.action === 'getSelection') return { selection: "Sample highlighted text for testing." };
      return { success: true };
    }
  },
  windows: {
    update: async (id: number, config: any) => { console.log('Mock: Resizing window', id, config); }
  },
  storage: {
    local: {
      get: async (keys: string[]) => {
        const stored = localStorage.getItem('toolkit_data');
        const data = stored ? JSON.parse(stored) : {};
        return keys.reduce((acc, key) => ({ ...acc, [key]: data[key] }), {});
      },
      set: async (data: any) => {
        const stored = localStorage.getItem('toolkit_data');
        const current = stored ? JSON.parse(stored) : {};
        localStorage.setItem('toolkit_data', JSON.stringify({ ...current, ...data }));
      }
    }
  },
  browsingData: {
    removeCache: async () => new Promise(resolve => setTimeout(resolve, 800))
  }
};

const api = isExtension ? chrome : mockChrome;

// --- TYPES ---
interface TabSession {
  id: string;
  timestamp: number;
  tabs: { title: string; url: string }[];
}

interface Snippet {
  id: string;
  text: string;
  timestamp: number;
}

type AppTab = 'dashboard' | 'writing' | 'dev' | 'media' | 'sessions' | 'canned';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [history, setHistory] = useState<TabSession[]>([]);
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [newSnippet, setNewSnippet] = useState('');
  const [status, setStatus] = useState<'ready' | 'working' | 'done'>('ready');
  
  // Text Tool State
  const [activeText, setActiveText] = useState('');
  const [wordCount, setWordCount] = useState({ words: 0, chars: 0 });

  useEffect(() => {
    loadData();
    grabInitialText();
  }, []);

  const loadData = async () => {
    const data = await api.storage.local.get(['history', 'snippets']);
    setHistory(data.history || []);
    setSnippets(data.snippets || []);
  };

  const saveData = async (newHistory: TabSession[], newSnippets: Snippet[]) => {
    await api.storage.local.set({ history: newHistory, snippets: newSnippets });
  };

  const grabInitialText = async () => {
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        const response = await api.tabs.sendMessage(tab.id, { action: 'getSelection' });
        if (response?.selection) {
          updateText(response.selection);
        }
      }
    } catch (e) {
      console.warn("Could not grab text selection", e);
    }
  };

  const updateText = (text: string) => {
    setActiveText(text);
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    setWordCount({ words, chars: text.length });
  };

  const handlePanic = async () => {
    setStatus('working');
    try {
      const allTabs = await api.tabs.query({ currentWindow: true });
      const formattedTabs = allTabs.map(t => ({ title: t.title || 'Untitled', url: t.url || '' }));
      
      const newSession: TabSession = {
        id: Math.random().toString(36).substring(7),
        timestamp: Date.now(),
        tabs: formattedTabs
      };

      const updatedHistory = [newSession, ...history];
      setHistory(updatedHistory);
      await saveData(updatedHistory, snippets);

      const clipboardText = formattedTabs.map(t => `${t.title} - ${t.url}`).join('\n');
      await navigator.clipboard.writeText(clipboardText);

      if (isExtension) {
        const tabIds = allTabs.map(t => t.id).filter(id => id !== undefined) as number[];
        await api.tabs.create({ url: 'chrome://newtab' });
        await api.tabs.remove(tabIds);
      }

      setStatus('done');
      setTimeout(() => setStatus('ready'), 2000);
    } catch (e) {
      console.error(e);
      setStatus('ready');
    }
  };

  // --- FEATURE ACTIONS ---
  const convertCase = (type: 'upper' | 'lower' | 'title' | 'camel') => {
    let result = activeText;
    if (type === 'upper') result = activeText.toUpperCase();
    if (type === 'lower') result = activeText.toLowerCase();
    if (type === 'title') result = activeText.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
    if (type === 'camel') result = activeText.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => index === 0 ? word.toLowerCase() : word.toUpperCase()).replace(/\s+/g, '');
    updateText(result);
  };

  const runContentAction = async (action: string) => {
    try {
      const [tab] = await api.tabs.query({ active: true, currentWindow: true });
      if (tab?.id) {
        await api.tabs.sendMessage(tab.id, { action });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const resizeWindow = async (width: number, height: number) => {
    try {
      // @ts-ignore
      await api.windows.update(chrome.windows.WINDOW_ID_CURRENT, { width, height });
    } catch (e) {
      console.error(e);
    }
  };

  const waybackMachine = async () => {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (tab?.url) {
      const url = `https://web.archive.org/web/*/${tab.url}`;
      await api.tabs.create({ url });
    }
  };

  const translateText = async () => {
    if (!activeText) return;
    const url = `https://translate.google.com/?sl=auto&tl=en&text=${encodeURIComponent(activeText)}&op=translate`;
    await api.tabs.create({ url });
  };

  const openColorPicker = async () => {
    if (typeof (window as any).EyeDropper !== 'undefined') {
      const eyeDropper = new (window as any).EyeDropper();
      try {
        const result = await eyeDropper.open();
        await navigator.clipboard.writeText(result.sRGBHex);
        setStatus('done');
        setTimeout(() => setStatus('ready'), 1500);
      } catch (e) {
        console.error(e);
      }
    } else {
      alert("EyeDropper API not supported in this browser.");
    }
  };

  return (
    <div className="w-full h-screen bg-bg-deep flex items-center justify-center p-4">
      <div className="w-full max-w-[900px] aspect-[4/3] bg-container rounded-2xl shadow-2xl border border-border-main flex overflow-hidden relative">
        
        {/* Sidebar */}
        <div className="w-64 bg-sidebar border-r border-border-main flex flex-col">
          <div className="p-6">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-8 h-8 bg-accent rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-sm font-bold tracking-tight uppercase">Toolkit</h1>
            </div>
            
            <nav className="space-y-1">
              <NavButton active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} icon={<Zap size={18} />} label="Dashboard" />
              <NavButton active={activeTab === 'writing'} onClick={() => setActiveTab('writing')} icon={<Type size={18} />} label="Writing Tools" />
              <NavButton active={activeTab === 'dev'} onClick={() => setActiveTab('dev')} icon={<Code size={18} />} label="Dev & Design" />
              <NavButton active={activeTab === 'media'} onClick={() => setActiveTab('media')} icon={<Monitor size={18} />} label="Media & Web" />
              <NavButton active={activeTab === 'canned'} onClick={() => setActiveTab('canned')} icon={<Scissors size={18} />} label="Canned Res." />
              <NavButton active={activeTab === 'sessions'} onClick={() => setActiveTab('sessions')} icon={<History size={18} />} label="Sessions" />
            </nav>
          </div>

          <div className="mt-auto p-6">
            <div className="p-4 bg-zinc-800/40 rounded-xl">
              <p className="text-[10px] text-text-dim uppercase tracking-widest mb-1">Toolkit Pro</p>
              <p className="text-xs font-semibold">Active Session</p>
            </div>
          </div>
        </div>

        {/* Main Area */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-20 border-b border-border-main flex items-center justify-between px-8 bg-container/50">
            <h2 className="text-lg font-medium text-white">{activeTab.replace(/^\w/, c => c.toUpperCase())}</h2>
            <div className="flex items-center gap-4">
               <span className={`text-xs flex items-center gap-1.5 font-medium px-3 py-1 rounded-full transition-colors ${
                status === 'ready' ? 'text-green-500 bg-green-500/10' :
                status === 'working' ? 'text-amber-500 bg-amber-500/10' :
                'text-blue-500 bg-blue-500/10'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${status === 'working' ? 'animate-pulse bg-amber-500' : status === 'ready' ? 'bg-green-500' : 'bg-blue-500'}`}></span>
                {status === 'ready' ? 'Ready' : status === 'working' ? 'Processing' : 'Done'}
              </span>
            </div>
          </header>

          <main className="flex-1 p-8 overflow-y-auto custom-scrollbar">
            <AnimatePresence mode="wait">
              {activeTab === 'dashboard' && (
                <motion.div key="dash" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="p-8 bg-gradient-to-br from-[#1C1C21] to-[#121214] border border-border-main rounded-2xl flex items-center justify-between group">
                    <div>
                      <h3 className="text-2xl font-bold text-white mb-1">Panic Button</h3>
                      <p className="text-text-dim text-sm max-w-sm">Close all tabs and save your session instantly.</p>
                    </div>
                    <button onClick={handlePanic} disabled={status === 'working'} className="px-8 py-5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold shadow-lg shadow-red-900/20 transition-all active:scale-95">
                      ACTIVATE PANIC
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <DashboardCard icon={<History />} title="Recent Session" val={history[0] ? `${history[0].tabs.length} Tabs` : 'None'} />
                    <DashboardCard icon={<Scissors />} title="Saved Snippets" val={`${snippets.length} Items`} />
                  </div>
                </motion.div>
              )}

              {activeTab === 'writing' && (
                <motion.div key="write" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div className="bg-sidebar/50 border border-border-main rounded-2xl p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold flex items-center gap-2"><TextCursor size={16}/> Text Utilities</h3>
                      <div className="text-[10px] text-text-dim uppercase tracking-wider space-x-3">
                        <span>Words: {wordCount.words}</span>
                        <span>Chars: {wordCount.chars}</span>
                      </div>
                    </div>
                    <textarea 
                      value={activeText}
                      onChange={(e) => updateText(e.target.value)}
                      placeholder="Type or paste text here (or grab from page)..."
                      className="w-full bg-zinc-900 border border-border-main rounded-xl p-4 text-sm focus:outline-none focus:border-accent min-h-[150px] mb-4"
                    />
                    <div className="flex flex-wrap gap-2">
                       <button onClick={() => convertCase('upper')} className="px-3 py-1.5 bg-zinc-800 rounded-lg text-xs hover:bg-zinc-700">UPPERCASE</button>
                       <button onClick={() => convertCase('lower')} className="px-3 py-1.5 bg-zinc-800 rounded-lg text-xs hover:bg-zinc-700">lowercase</button>
                       <button onClick={() => convertCase('title')} className="px-3 py-1.5 bg-zinc-800 rounded-lg text-xs hover:bg-zinc-700">Title Case</button>
                       <button onClick={() => convertCase('camel')} className="px-3 py-1.5 bg-zinc-800 rounded-lg text-xs hover:bg-zinc-700">camelCase</button>
                       <button onClick={translateText} className="px-3 py-1.5 bg-accent/20 text-accent rounded-lg text-xs flex items-center gap-1.5 hover:bg-accent/30"><Languages size={12}/> Translate</button>
                       <button onClick={() => { navigator.clipboard.writeText(activeText); setStatus('done'); setTimeout(()=>setStatus('ready'),1000); }} className="px-3 py-1.5 bg-zinc-800 rounded-lg text-xs flex items-center gap-1.5 ml-auto hover:bg-zinc-700"><Copy size={12}/> Copy Result</button>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'dev' && (
                <motion.div key="dev" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-2 gap-4">
                  <ToolCard icon={<Eye />} title="Color Picker" desc="Exact HEX/RGB Eyedropper" action={openColorPicker} />
                  <ToolCard icon={<Archive />} title="Outliner" desc="Toggle CSS Layout Debugger" action={() => runContentAction('toggleOutline')} />
                  
                  <div className="col-span-2 bg-sidebar border border-border-main rounded-2xl p-6">
                    <h3 className="font-bold mb-4 flex items-center gap-2"><Monitor size={16}/> Window Resizer</h3>
                    <div className="grid grid-cols-3 gap-3">
                      <button onClick={() => resizeWindow(390, 844)} className="p-3 bg-zinc-900 border border-border-main rounded-xl text-xs hover:bg-accent/10 transition-colors">iPhone (390x844)</button>
                      <button onClick={() => resizeWindow(1024, 1366)} className="p-3 bg-zinc-900 border border-border-main rounded-xl text-xs hover:bg-accent/10 transition-colors">iPad Pro (1024x1366)</button>
                      <button onClick={() => resizeWindow(1920, 1080)} className="p-3 bg-zinc-900 border border-border-main rounded-xl text-xs hover:bg-accent/10 transition-colors">HD 1080p</button>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'media' && (
                <motion.div key="media" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-2 gap-4">
                  <ToolCard icon={<Video />} title="Force PiP" desc="Floating Video Window" action={() => runContentAction('forcePiP')} />
                  <ToolCard icon={<BookOpen />} title="Bionic Reading" desc="Speed Read Injector" action={() => runContentAction('bionicReading')} />
                  <ToolCard icon={<Archive />} title="Wayback" desc="Search Internet Archive" action={waybackMachine} />
                  <ToolCard icon={<RotateCcw />} title="Clear Cache" desc="Wipe last 24 hours" action={async () => {
                    await api.browsingData.removeCache({ since: Date.now() - (1000*60*60*24) });
                    setStatus('done'); setTimeout(() => setStatus('ready'), 2000);
                  }} />
                </motion.div>
              )}

              {activeTab === 'canned' && (
                <motion.div key="canned" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  <div className="bg-sidebar border border-border-main rounded-2xl p-6 mb-6">
                    <h3 className="font-bold mb-4">Add Canned Response</h3>
                    <input 
                      type="text"
                      value={newSnippet}
                      onChange={(e) => setNewSnippet(e.target.value)}
                      placeholder="Email template, link, or snippet..."
                      className="w-full bg-zinc-900 border border-border-main rounded-xl px-4 py-3 text-sm mb-3 focus:border-accent"
                    />
                    <button onClick={async () => {
                      if (!newSnippet) return;
                      const s = { id: Math.random().toString(36).substr(7), text: newSnippet, timestamp: Date.now() };
                      const updated = [s, ...snippets];
                      setSnippets(updated);
                      setNewSnippet('');
                      await saveData(history, updated);
                    }} className="w-full bg-accent py-2.5 rounded-xl font-bold">SAVE TO TOOLKIT</button>
                  </div>
                  
                  {snippets.map(s => (
                    <div key={s.id} className="bg-sidebar/30 border border-border-main rounded-xl p-4 flex items-center justify-between">
                      <span className="text-sm truncate pr-4">{s.text}</span>
                      <div className="flex gap-2 shrink-0">
                        <button onClick={() => navigator.clipboard.writeText(s.text)} className="p-2 hover:bg-zinc-800 rounded-lg text-text-dim hover:text-white"><Copy size={16} /></button>
                        <button onClick={async () => {
                          const updated = snippets.filter(snip => snip.id !== s.id);
                          setSnippets(updated);
                          await saveData(history, updated);
                        }} className="p-2 hover:bg-red-500/10 rounded-lg text-text-dim hover:text-red-500"><Trash2 size={16} /></button>
                      </div>
                    </div>
                  ))}
                </motion.div>
              )}

              {activeTab === 'sessions' && (
                <motion.div key="sessions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  {history.map(session => (
                    <div key={session.id} className="bg-sidebar/50 border border-border-main rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-white">{new Date(session.timestamp).toLocaleString()}</span>
                        <div className="flex gap-2">
                          <button onClick={() => navigator.clipboard.writeText(session.tabs.map(t => `${t.title}: ${t.url}`).join('\n'))} className="p-1.5 hover:bg-zinc-800 rounded-lg text-text-dim hover:text-white"><Copy size={14} /></button>
                          <button onClick={async () => {
                            const updated = history.filter(h => h.id !== session.id);
                            setHistory(updated);
                            await saveData(updated, snippets);
                          }} className="p-1.5 hover:bg-red-500/10 rounded-lg text-text-dim hover:text-red-500"><Trash2 size={14} /></button>
                        </div>
                      </div>
                      <p className="text-[10px] text-text-dim uppercase mb-2">{session.tabs.length} Tabs Captured</p>
                      <div className="space-y-1">
                        {session.tabs.slice(0, 3).map((t, idx) => (
                          <div key={idx} className="text-[11px] text-text-dim truncate">• {t.title}</div>
                        ))}
                      </div>
                    </div>
                  ))}
                  {history.length === 0 && <p className="text-center text-text-dim py-10 opacity-50 italic">No session history found.</p>}
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          <footer className="h-12 border-t border-border-main px-8 bg-container/30 flex items-center justify-between text-[11px] text-text-dim">
            <div className="flex gap-6 uppercase font-mono tracking-wider">
               <span>TOOLKIT MK-II</span>
               <span>DATA SYNC: OK</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse"></span>
              Live Browser Link
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: any) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all ${active ? 'bg-accent/10 text-accent font-semibold' : 'text-text-dim hover:text-white hover:bg-zinc-800/30'}`}>
      {icon}
      <span className="text-sm">{label}</span>
    </button>
  );
}

function ToolCard({ icon, title, desc, action }: any) {
  return (
    <button onClick={action} className="p-5 bg-sidebar/50 border border-border-main rounded-2xl text-left hover:border-accent transition-all group active:scale-95">
      <div className="w-10 h-10 rounded-xl bg-zinc-900 border border-border-main flex items-center justify-center text-accent mb-4 group-hover:bg-accent group-hover:text-white transition-colors">
        {icon}
      </div>
      <h3 className="font-bold text-white text-sm mb-1">{title}</h3>
      <p className="text-[10px] text-text-dim uppercase tracking-wider">{desc}</p>
    </button>
  );
}

function DashboardCard({ icon, title, val }: any) {
  return (
    <div className="p-6 bg-sidebar/30 border border-border-main rounded-2xl">
      <div className="flex items-center gap-3 text-text-dim mb-3">
        {icon}
        <span className="text-xs font-bold uppercase tracking-wider">{title}</span>
      </div>
      <p className="text-xl font-bold text-white">{val}</p>
    </div>
  );
}
