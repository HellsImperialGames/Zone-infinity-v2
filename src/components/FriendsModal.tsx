import { useEffect, useState } from 'react';
import { Check, Send, UserPlus, Users, X, Trash2 } from 'lucide-react';

const FRIENDS_STORAGE_KEY = 'zone_infinity_friends_v1';

interface FriendEntry {
  username: string;
  addedAt: number;
}

function loadFriends(): FriendEntry[] {
  try {
    const raw = window.localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((f) => f && typeof f.username === 'string' && f.username.trim().length > 0)
      .slice(0, 24);
  } catch {
    return [];
  }
}

function saveFriends(list: FriendEntry[]): void {
  try {
    window.localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function FriendsModal({
  currentUsername,
  isOnline,
  roomCode,
  onClose,
}: {
  currentUsername: string;
  isOnline: boolean;
  roomCode?: string;
  onClose: () => void;
}) {
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriends());
  const [input, setInput] = useState('');
  const [pulsingName, setPulsingName] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState<string | null>(null);

  useEffect(() => {
    saveFriends(friends);
  }, [friends]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = input.trim().slice(0, 20);
    if (!cleaned) return;
    if (friends.some((f) => f.username.toLowerCase() === cleaned.toLowerCase())) {
      setInput('');
      return;
    }
    setFriends((prev) => [{ username: cleaned, addedAt: Date.now() }, ...prev]);
    setInput('');
  };

  const handleInvite = (name: string) => {
    setPulsingName(name);
    setCopiedInvite(name);
    const message = roomCode
      ? `Join my Zone Infinity room with code: ${roomCode}`
      : `Let's play Zone Infinity DUO RIFT!`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(message).catch(() => {});
    }
    window.setTimeout(() => setPulsingName((prev) => (prev === name ? null : prev)), 560);
    window.setTimeout(() => setCopiedInvite((prev) => (prev === name ? null : prev)), 1800);
  };

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="friends-drawer-enter pixel-panel border-l-2 border-emerald-400/60 w-full max-w-[min(28rem,100vw)] h-full flex flex-col overflow-hidden safe-top safe-bottom">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-emerald-400/25 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <Users className="w-5 h-5 text-emerald-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-base sm:text-lg text-white truncate">
                FRIENDS
              </h2>
              <p className="text-xs text-emerald-200/80 truncate">
                {roomCode ? `Invite to Room ${roomCode}` : 'Add squad mates for Duo Rift'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close friends list"
            className="pixel-btn min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 border-slate-500/60 text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4 flex-1 modal-scroll">
          {/* Your Online Status */}
          <div className="p-3.5 bg-emerald-950/40 border border-emerald-400/50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-3.5 h-3.5 shrink-0">
                {isOnline && (
                  <span className="online-ping-ring absolute inset-0 rounded-full bg-emerald-400" />
                )}
                <span
                  className={`relative block w-3.5 h-3.5 rounded-full ${
                    isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="font-pixel text-xs text-white truncate">
                  {currentUsername || 'Ranger'}
                </div>
                <div className="text-[11px] text-emerald-200/85">
                  {isOnline ? 'Online · Ready for Co-Op' : 'Offline Mode'}
                </div>
              </div>
            </div>
            <span className="font-pixel text-[9px] px-2 py-1 bg-slate-950/80 border border-emerald-400/50 text-emerald-300">
              YOU
            </span>
          </div>

          {/* Add Friend Form */}
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ranger username..."
              maxLength={20}
              className="flex-1 min-h-[46px] px-3.5 bg-slate-950 border-2 border-slate-600 focus:border-emerald-300 focus:outline-none text-sm text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={!input.trim()}
              className="pixel-btn min-h-[46px] px-4 flex items-center gap-1.5 bg-emerald-400 border-white text-slate-950 font-pixel text-[11px] cursor-pointer disabled:opacity-45"
            >
              <UserPlus className="w-4 h-4" />
              <span>ADD</span>
            </button>
          </form>

          {/* Saved Squad List */}
          <div className="flex flex-col gap-2.5">
            <div className="font-pixel text-[10px] tracking-wider text-slate-300">
              SAVED SQUAD ({friends.length})
            </div>

            {friends.length === 0 ? (
              <div className="p-5 bg-slate-900/65 border border-dashed border-slate-700 text-center text-xs text-slate-400 leading-relaxed">
                Add your co-op partners&apos; Ranger usernames above to send fast room code invites.
              </div>
            ) : (
              friends.map((friend) => (
                <div
                  key={friend.username}
                  className="relative overflow-hidden p-3.5 bg-slate-900/85 border border-slate-700 flex items-center justify-between gap-3"
                >
                  {pulsingName === friend.username && (
                    <span
                      aria-hidden="true"
                      className="energy-pulse-fly absolute right-14 top-1/2 -translate-y-1/2 w-10 h-2.5 rounded-full bg-gradient-to-l from-cyan-300 via-emerald-300 to-transparent shadow-[0_0_16px_rgba(52,211,153,0.9)]"
                    />
                  )}

                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-3 h-3 shrink-0">
                      <span className="online-ping-ring absolute inset-0 rounded-full bg-emerald-400/75" />
                      <span className="relative block w-3 h-3 rounded-full bg-emerald-400" />
                    </div>
                    <div className="font-pixel text-xs text-white truncate">
                      {friend.username}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInvite(friend.username)}
                      className={`pixel-btn min-h-[38px] px-3 flex items-center gap-1.5 font-pixel text-[10px] cursor-pointer ${
                        copiedInvite === friend.username
                          ? 'bg-emerald-400 border-white text-slate-950'
                          : 'bg-cyan-400 border-sky-100 text-slate-950'
                      }`}
                    >
                      {copiedInvite === friend.username ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>SENT!</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5" />
                          <span>INVITE</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFriends((prev) => prev.filter((f) => f.username !== friend.username))
                      }
                      aria-label={`Remove ${friend.username}`}
                      className="pixel-btn min-w-[36px] min-h-[38px] flex items-center justify-center bg-slate-800 border-slate-600 text-slate-300 hover:text-rose-300 cursor-pointer"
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
    </div>
  );
}
