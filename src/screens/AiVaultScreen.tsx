import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Cloud, LogIn, LogOut, Save, Download, Trash2, Send, Bot, User, Globe, ShieldCheck } from 'lucide-react';
import { useCharacter } from '../context/CharacterContext';
import { auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged, User as FirebaseUser } from '../utils/firebase';
import { collection, doc, setDoc, getDocs, deleteDoc, serverTimestamp } from 'firebase/firestore';

interface ChatMsg {
  id: string;
  sender: 'user' | 'oracle';
  text: string;
  groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
  timestamp?: any;
}

interface CloudSaveItem {
  id: string;
  name: string;
  heroClass: string;
  level: number;
  updatedAt: any;
  dataJson: string;
}

export const AiVaultScreen: React.FC = () => {
  const { character, showMessage, getNoctonicJson, importNoctonicJson } = useCharacter();
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Cloud Vault state
  const [cloudSaves, setCloudSaves] = useState<CloudSaveItem[]>([]);
  const [vaultLoading, setVaultLoading] = useState(false);
  const [saveLabel, setSaveLabel] = useState('');

  // AI Chat state
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      sender: 'oracle',
      text: 'Greetings, champion! I am the Oracle of Sanctuary, powered by Gemini with Google Search Grounding. Ask me anything about Diablo 1, Hellfire, Middle Earth Mod, VKDMod item affixes, spell builds, or save editing strategies!',
    },
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        fetchCloudSaves(currentUser.uid);
      } else {
        setCloudSaves([]);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  const handleGoogleLogin = async () => {
    try {
      setAuthLoading(true);
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
      showMessage(`Successfully signed in as ${result.user.displayName || result.user.email}`);
      fetchCloudSaves(result.user.uid);
    } catch (err: any) {
      console.error('Auth error:', err);
      showMessage(`Authentication failed: ${err.message}`);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setCloudSaves([]);
      showMessage('Signed out from Cloud Vault');
    } catch (err: any) {
      showMessage(`Sign out error: ${err.message}`);
    }
  };

  const fetchCloudSaves = async (uid: string) => {
    try {
      setVaultLoading(true);
      const colRef = collection(db, 'users', uid, 'saved_characters');
      const snap = await getDocs(colRef);
      const list: CloudSaveItem[] = [];
      snap.forEach((d) => {
        const dat = d.data();
        list.push({
          id: d.id,
          name: dat.name,
          heroClass: dat.heroClass,
          level: dat.level,
          updatedAt: dat.updatedAt,
          dataJson: dat.dataJson,
        });
      });
      setCloudSaves(list);
    } catch (err: any) {
      console.error('Fetch cloud saves error:', err);
    } finally {
      setVaultLoading(false);
    }
  };

  const handleSaveToCloud = async () => {
    if (!user) return;
    try {
      setVaultLoading(true);
      const charId = `save_${Date.now()}`;
      const jsonStr = getNoctonicJson();
      const docRef = doc(db, 'users', user.uid, 'saved_characters', charId);
      await setDoc(docRef, {
        id: charId,
        userId: user.uid,
        name: character.name || 'Hero',
        heroClass: character.heroClass,
        level: character.level,
        dataJson: jsonStr,
        updatedAt: serverTimestamp(),
      });
      showMessage(`Character "${character.name}" saved to Cloud Vault securely!`);
      fetchCloudSaves(user.uid);
    } catch (err: any) {
      console.error('Cloud save error:', err);
      showMessage(`Failed to save to cloud: ${err.message}`);
    } finally {
      setVaultLoading(false);
    }
  };

  const handleLoadFromCloud = (item: CloudSaveItem) => {
    try {
      const ok = importNoctonicJson(item.dataJson);
      if (ok) {
        showMessage(`Successfully loaded "${item.name}" from Cloud Vault!`);
      } else {
        showMessage('Failed to parse cloud save payload.');
      }
    } catch (err: any) {
      showMessage(`Load error: ${err.message}`);
    }
  };

  const handleDeleteCloudSave = async (id: string) => {
    if (!user) return;
    try {
      setVaultLoading(true);
      const docRef = doc(db, 'users', user.uid, 'saved_characters', id);
      await deleteDoc(docRef);
      showMessage('Cloud save deleted.');
      fetchCloudSaves(user.uid);
    } catch (err: any) {
      showMessage(`Delete error: ${err.message}`);
    } finally {
      setVaultLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputMessage.trim();
    if (!text || isGenerating) return;

    const userMsg: ChatMsg = {
      id: `msg_${Date.now()}`,
      sender: 'user',
      text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsGenerating(true);

    try {
      const historyPayload = messages.map((m) => ({
        role: m.sender === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }],
      }));

      const res = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: historyPayload }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reach Oracle AI');
      }

      const oracleMsg: ChatMsg = {
        id: `msg_${Date.now() + 1}`,
        sender: 'oracle',
        text: data.reply,
        groundingChunks: data.groundingChunks,
      };

      setMessages((prev) => [...prev, oracleMsg]);
    } catch (err: any) {
      console.error('Chat error:', err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'oracle',
          text: `[Oracle Error]: ${err.message || 'Unable to fetch response from Gemini.'}`,
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Column: Cloud Save Vault & Firebase Auth (5 Cols) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-xl bg-[#161210] border border-[#17427C] p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-5 h-5 text-[#5AA1FF]" />
              <h2 className="font-display text-base font-bold text-[#5AA1FF]">
                Cloud Save Vault & Auth
              </h2>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#17427C]/30 text-[#5AA1FF] border border-[#17427C]/50">
              Firebase Firestore
            </span>
          </div>

          {!user ? (
            <div className="p-5 rounded-lg bg-[#0C0908] border border-[#3B2F2A] text-center space-y-4">
              <ShieldCheck className="w-10 h-10 text-[#5AA1FF] mx-auto opacity-80" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#E8E0D5]">Secure Cloud Backup</p>
                <p className="text-xs text-[#A59B93]">
                  Sign in with Google to store your Diablo & Middle Earth character saves securely in the cloud across all your devices.
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-white text-gray-900 hover:bg-gray-100 transition-colors shadow"
              >
                <LogIn className="w-4 h-4 text-blue-600" />
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#0C0908] border border-[#3B2F2A] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt="Avatar" className="w-9 h-9 rounded-full border border-[#5AA1FF]" />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[#17427C] text-white flex items-center justify-center font-bold">
                      {user.email?.[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#E8E0D5] truncate">{user.displayName || 'Sanctuary Hero'}</p>
                    <p className="text-[11px] text-[#A59B93] truncate">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="p-2 rounded-lg bg-[#221B18] hover:bg-[#3B2F2A] text-[#A59B93] hover:text-white transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={vaultLoading}
                  onClick={handleSaveToCloud}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold bg-[#17427C] hover:bg-[#2D7BDE] text-white transition-colors shadow"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Current Character ({character.name}) to Cloud</span>
                </button>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between text-xs text-[#A59B93]">
                  <span>Your Cloud Vault Saves</span>
                  <span className="tabular-nums font-bold text-[#E8E0D5]">{cloudSaves.length} saves</span>
                </div>

                <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                  {vaultLoading && cloudSaves.length === 0 ? (
                    <p className="text-xs text-[#A59B93] text-center py-4">Loading cloud vault...</p>
                  ) : cloudSaves.length === 0 ? (
                    <p className="text-xs text-[#A59B93] text-center py-6 border border-dashed border-[#3B2F2A] rounded-lg">
                      No character saves stored in cloud yet.
                    </p>
                  ) : (
                    cloudSaves.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 rounded-lg bg-[#0C0908] border border-[#3B2F2A] hover:border-[#17427C] flex items-center justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#E8E0D5] truncate">{item.name}</p>
                          <p className="text-[10px] text-[#A59B93]">
                            {item.heroClass} · Lv {item.level}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleLoadFromCloud(item)}
                            title="Load into Editor"
                            className="p-1.5 rounded bg-[#17427C]/30 hover:bg-[#17427C] text-[#5AA1FF] hover:text-white transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCloudSave(item.id)}
                            title="Delete Cloud Save"
                            className="p-1.5 rounded bg-red-950/30 hover:bg-red-900/50 text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Oracle of Sanctuary AI Chat with Search Grounding (7 Cols) */}
      <div className="lg:col-span-7 flex flex-col h-[650px] rounded-xl bg-[#161210] border border-[#17427C] overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-4 bg-[#120F0D] border-b border-[#17427C] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#5AA1FF]" />
            <div>
              <h2 className="font-display text-sm font-bold text-[#5AA1FF]">
                Oracle of Sanctuary AI Advisor
              </h2>
              <p className="text-[11px] text-[#A59B93]">
                Gemini 4 Hydrogen with Google Search Grounding
              </p>
            </div>
          </div>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#17427C]/20 text-[#5AA1FF] border border-[#17427C]/40">
            <Globe className="w-3 h-3" /> Grounded Search Active
          </span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 max-w-[85%] ${
                m.sender === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                  m.sender === 'user' ? 'bg-[#17427C] text-white' : 'bg-[#221B18] text-[#5AA1FF] border border-[#17427C]'
                }`}
              >
                {m.sender === 'user' ? <User className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
              </div>

              <div
                className={`rounded-xl p-3.5 text-xs leading-relaxed space-y-2 ${
                  m.sender === 'user'
                    ? 'bg-[#17427C] text-white rounded-tr-none'
                    : 'bg-[#120F0D] border border-[#3B2F2A] text-[#E8E0D5] rounded-tl-none'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>

                {m.groundingChunks && m.groundingChunks.length > 0 && (
                  <div className="pt-2 border-t border-[#3B2F2A] space-y-1">
                    <p className="text-[10px] font-bold text-[#5AA1FF] flex items-center gap-1">
                      <Globe className="w-3 h-3" /> Search Sources:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {m.groundingChunks.map((chunk, cIdx) =>
                        chunk.web?.uri ? (
                          <a
                            key={cIdx}
                            href={chunk.web.uri}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-0.5 rounded bg-[#0C0908] text-[#5AA1FF] hover:underline text-[10px] border border-[#3B2F2A] truncate max-w-[200px]"
                          >
                            {chunk.web.title || chunk.web.uri}
                          </a>
                        ) : null
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {isGenerating && (
            <div className="flex gap-3 mr-auto max-w-[85%]">
              <div className="w-7 h-7 rounded-full bg-[#221B18] text-[#5AA1FF] border border-[#17427C] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 animate-spin" />
              </div>
              <div className="rounded-xl rounded-tl-none p-3.5 bg-[#120F0D] border border-[#3B2F2A] text-xs text-[#A59B93] italic">
                Oracle is consulting the ancient archives of Sanctuary...
              </div>
            </div>
          )}
          <div ref={chatBottomRef} />
        </div>

        {/* Input Bar */}
        <form onSubmit={handleSendMessage} className="p-3 bg-[#120F0D] border-t border-[#17427C] flex items-center gap-2">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            disabled={isGenerating}
            placeholder="Ask about Diablo builds, item IDs, or Middle Earth Mod lore..."
            className="flex-1 rounded-lg bg-[#0C0908] border border-[#3B2F2A] px-3.5 py-2.5 text-xs text-[#E8E0D5] placeholder:text-[#A59B93]/60 focus:outline-none focus:border-[#2D7BDE]"
          />
          <button
            type="submit"
            disabled={isGenerating || !inputMessage.trim()}
            aria-label="Send message"
            className="p-2.5 rounded-lg bg-[#17427C] hover:bg-[#2D7BDE] disabled:opacity-50 text-white transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
