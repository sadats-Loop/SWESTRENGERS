
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  Code2,
  Flag,
  Gamepad2,
  Lock,
  MessageCircle,
  MoreVertical,
  Moon,
  Send,
  Sparkles,
  Sun,
  Timer,
  Users,
  Wifi,
  X,
  RotateCcw,
  Trophy,
  Camera,
} from "lucide-react";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL;
const MAX_RECONNECT_ATTEMPTS = 8;
const MAX_RECONNECT_DELAY = 4000;
const RECONNECT_BASE_DELAY = 500;
const CONNECTION_TIMEOUT_MS = 8000;
const TYPING_IDLE_DELAY = 1300;
const PARTNER_TYPING_TIMEOUT = 2200;

const REACTIONS = ["😂", "❤️", "🔥", "👍", "😮", "😭"];

const ICEBREAKERS = [
  "What's the most interesting project you've built recently?",
  "Which programming language would you choose for the rest of your life?",
  "What's one tech skill you're currently trying to improve?",
  "Tabs or spaces? Defend your answer.",
  "What's the funniest bug you've ever encountered?",
  "If you could build any app with unlimited time, what would it be?",
  "What's your favourite thing about university life?",
  "Which developer tool could you never give up?",
  "What's one thing you wish you had learned earlier?",
  "What's your unpopular opinion about programming?",
];

const WOULD_YOU_RATHER = [
  {
    prompt: "Would you rather debug someone else's code or rewrite it from scratch?",
    options: ["Debug their code", "Rewrite everything"],
  },
  {
    prompt: "Would you rather work with no internet or no coffee for a week?",
    options: ["No internet", "No coffee"],
  },
  {
    prompt: "Would you rather become a frontend expert or backend expert?",
    options: ["Frontend", "Backend"],
  },
  {
    prompt: "Would you rather have perfect documentation or perfect variable names?",
    options: ["Perfect documentation", "Perfect names"],
  },
];

const LANGUAGE_QUESTIONS = [
  {
    prompt: "Guess the language: It runs in the browser and uses the event loop.",
    options: ["JavaScript", "C", "Java", "Rust"],
  },
  {
    prompt: "Guess the language: It is famous for memory safety without a garbage collector.",
    options: ["Python", "Rust", "PHP", "Ruby"],
  },
  {
    prompt: "Guess the language: It is widely used for data science and scripting.",
    options: ["Python", "C++", "Swift", "Kotlin"],
  },
];

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remaining
  ).padStart(2, "0")}`;
}

function formatMessageTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function BrandLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/[0.09] text-cyan-400">
        <Code2 size={21} strokeWidth={2.2} />
      </div>
      <div className="flex items-baseline gap-1.5 whitespace-nowrap">
        <span className="text-[19px] font-extrabold tracking-[-1.1px] text-white">
          SWE
        </span>
        <span className="text-[13px] font-bold tracking-[1.1px] text-cyan-400">
          STRANGERS
        </span>
      </div>
    </div>
  );
}

function CampusMark({ size = "normal" }) {
  const dimensions =
    size === "small" ? "h-9 w-9" : "h-11 w-11";

  return (
    <div
      className={`${dimensions} relative overflow-hidden rounded-full border border-cyan-400/40 bg-[#10242a] shadow-[0_0_22px_rgba(34,211,238,0.12)]`}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/campus.jpeg')" }}
      />
      <div className="absolute inset-0 bg-cyan-950/35" />
      <div className="absolute inset-0 flex items-center justify-center">
        <Code2
          size={size === "small" ? 17 : 21}
          className="text-white drop-shadow"
        />
      </div>
    </div>
  );
}

function TicTacToeBoard({
  game,
  onMove,
  onRematch,
  onClose,
}) {
  if (!game) return null;

  const finished =
    game.status === "won" ||
    game.status === "draw" ||
    Boolean(game.winner);

  const myTurn =
    game.status === "playing" &&
    game.turn === game.yourSymbol;

  let statusText = "Waiting for the game...";

  if (game.status === "playing") {
    statusText = myTurn
      ? "Your turn! Pick a box."
      : "Stranger's turn...";
  } else if (game.status === "draw") {
    statusText = "It's a draw! Nobody wins.";
  } else if (game.winner) {
    statusText =
      game.winner === game.yourSymbol
        ? "You won! Congratulations!"
        : "Stranger won this round!";
  } else if (game.status === "finished") {
    statusText = "Game finished.";
  }

  return (
<section className="mb-4 shrink-0 w-full min-w-0 overflow-hidden rounded-3xl border border-cyan-400/25 bg-gradient-to-br from-[#10252d] via-[#11191E] to-[#17172b] p-4 text-white shadow-[0_15px_45px_rgba(0,0,0,0.3)] animate-[messageIn_0.3s_ease-out]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Gamepad2 size={21} />
          </div>
          <div>
            <h3 className="text-sm font-extrabold tracking-tight">
              Tic-Tac-Toe
            </h3>
            <p className="text-[9px] text-slate-400">
              Live 1v1 battle · SWE STRANGERS
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close game panel"
          className="rounded-lg p-2 text-slate-500 transition hover:bg-white/10 hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div
          className={`rounded-2xl border p-3 transition ${
            myTurn
              ? "border-cyan-400/50 bg-cyan-400/10"
              : "border-white/10 bg-white/[0.035]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              You
            </span>
            <span className="text-lg font-black text-cyan-300">
              {game.yourSymbol || "?"}
            </span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {myTurn ? "Your move" : "Your side"}
          </p>
        </div>

        <div
          className={`rounded-2xl border p-3 transition ${
            !myTurn && game.status === "playing"
              ? "border-violet-400/50 bg-violet-400/10"
              : "border-white/10 bg-white/[0.035]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Stranger
            </span>
            <span className="text-lg font-black text-violet-300">
              {game.yourSymbol === "X" ? "O" : "X"}
            </span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            {!myTurn && game.status === "playing"
              ? "Their move"
              : "Opponent"}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
        <div className="mb-3 flex items-center justify-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              finished
                ? "bg-amber-400"
                : myTurn
                  ? "animate-pulse bg-green-400"
                  : "animate-pulse bg-violet-400"
            }`}
          />
          <p
            className={`text-center text-[11px] font-bold ${
              finished
                ? "text-amber-300"
                : myTurn
                  ? "text-green-300"
                  : "text-violet-300"
            }`}
          >
            {statusText}
          </p>
        </div>

        <div className="mx-auto grid w-full max-w-[270px] grid-cols-3 gap-2">
          {(Array.isArray(game.board) ? game.board : Array(9).fill(null)).map(
            (cell, index) => {
              const disabled =
                !myTurn ||
                Boolean(cell) ||
                game.status !== "playing";

              return (
                <button
                  key={index}
                  type="button"
                  disabled={disabled}
                  onClick={() => onMove(index)}
                  aria-label={`Tic-Tac-Toe square ${index + 1}${
                    cell ? `, ${cell}` : ""
                  }`}
                  className={`group relative aspect-square overflow-hidden rounded-2xl border text-4xl font-black transition-all duration-150 ${
                    cell === "X"
                      ? "border-cyan-400/40 bg-cyan-400/[0.13] text-cyan-300"
                      : cell === "O"
                        ? "border-violet-400/40 bg-violet-400/[0.13] text-violet-300"
                        : disabled
                          ? "border-white/[0.07] bg-white/[0.035] text-white/10"
                          : "border-white/10 bg-white/[0.055] text-white/10 hover:border-cyan-400/50 hover:bg-cyan-400/10 active:scale-95"
                  } disabled:cursor-not-allowed`}
                >
                  {cell ? (
                    <span className="inline-block animate-[markIn_0.2s_ease-out]">
                      {cell}
                    </span>
                  ) : (
                    <span className="opacity-0 transition group-hover:opacity-40">
                      {game.yourSymbol}
                    </span>
                  )}
                </button>
              );
            }
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="text-[9px] leading-4 text-slate-500">
          {finished
            ? "Want another round? Both players need to request a rematch."
            : "Take turns tapping an empty square."}
        </div>

        {finished && (
          <div className="flex shrink-0 items-center gap-1.5 text-amber-300">
            <Trophy size={15} />
            <span className="text-[10px] font-bold">Round over</span>
          </div>
        )}
      </div>

      {finished && (
        <button
          type="button"
          onClick={onRematch}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-3 text-[11px] font-extrabold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
        >
          <RotateCcw size={14} />
          Request rematch
        </button>
      )}

      {game.rematchState === "waiting" && (
        <p className="mt-2 text-center text-[10px] text-amber-300">
          Rematch requested. Waiting for the stranger...
        </p>
      )}

      {game.rematchState === "requested" && (
        <p className="mt-2 text-center text-[10px] text-cyan-300">
          Stranger requested a rematch. Tap the button to play again.
        </p>
      )}
    </section>
  );
}

const rules = [
  {
    icon: "🤝",
    title: "সম্মান বজায় রাখো",
    text: "কাউকে অপমান, হয়রানি, হুমকি বা বিরক্ত করা যাবে না।",
  },
  {
    icon: "🧹",
    title: "পরিষ্কার আড্ডা",
    text: "অশালীন, আপত্তিকর বা অনাকাঙ্ক্ষিত কনটেন্ট শেয়ার কোরো না।",
  },
  {
    icon: "🔐",
    title: "নিজের তথ্য গোপন রাখো",
    text: "ফোন নম্বর, পাসওয়ার্ড, বাসার ঠিকানা বা ব্যক্তিগত তথ্য শেয়ার কোরো না।",
  },
  {
    icon: "💻",
    title: "টেক নিয়ে আড্ডা দাও",
    text: "Programming, projects, campus life, career—সব নিয়েই কথা বলতে পারো।",
  },
  {
    icon: "🚩",
    title: "সমস্যা হলে Report করো",
    text: "কেউ নিয়ম ভাঙলে রিপোর্ট করো অথবা কথোপকথন ছেড়ে চলে যাও।",
  },
  {
    icon: "🛡️",
    title: "সতর্ক থেকো",
    text: "অনলাইনে পরিচিত কাউকে বাস্তবে একা দেখা করতে যেও না।",
  },
];

const funnyWarnings = [
  "কেউ নিজেকে Google-এর CEO বললে আগে তার GitHub দেখে নিও! 😂",
  "এখানে CV জমা নেওয়া হয় না। এটা কোনো job interview না! 😭",
  "“ভাই, আমার code-টা একটু fix করে দাও”—এই বাক্যে আড্ডা শুরু হতে পারে!",
  "কেউ Ghost করলে ভয় পেয়ো না। Next Stranger বাটন তো আছেই! 👻",
  "তোমার bug-এর জন্য Stranger দায়ী নয়। Stack Overflow-ও না! 🥲",
];

export default function ChatClient() {
  const socketRef = useRef(null);
  const presenceSocketRef = useRef(null);
  const visitorIdRef = useRef(null);
  const mountedRef = useRef(false);
  const screenRef = useRef("home");
  const draftRef = useRef(null);
  const connectionAttemptRef = useRef(false);
  const reconnectTimerRef = useRef(null);
  const connectionStableTimerRef = useRef(null);
  const connectionTimeoutRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectEnabledRef = useRef(false);
  const intentionalDisconnectRef = useRef(false);
  const resumeTokenRef = useRef(null);
  const wasMatchedBeforeDisconnectRef = useRef(false);
  const matchedRef = useRef(false);
  const conversationIdRef = useRef(null);
  const typingStopTimerRef = useRef(null);
  const partnerTypingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const messagesContainerRef = useRef(null);
  const seenMessageIdsRef = useRef(new Set());

  // Message reaction gesture refs.
  const longPressTimerRef = useRef(null);
  const longPressTriggeredRef = useRef(false);

  const [screen, setScreen] = useState("home");
  const [connection, setConnection] = useState("disconnected");
  const [status, setStatus] = useState("Click start to find a stranger.");

  const [matched, setMatched] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [visibilityVersion, setVisibilityVersion] = useState(0);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [onlineCount, setOnlineCount] = useState(0);
  const [department, setDepartment] = useState("swe");

  const [agreed, setAgreed] = useState(false);
  const [announcementVisible, setAnnouncementVisible] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [usersPanelOpen, setUsersPanelOpen] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [lightMode, setLightMode] = useState(false);

  const [conversationSeconds, setConversationSeconds] = useState(0);
  const [conversationStartedAt, setConversationStartedAt] = useState(null);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [icebreakersOpen, setIcebreakersOpen] = useState(false);

  // Shared Tic-Tac-Toe state received from the Worker.
  const [ticTacToe, setTicTacToe] = useState(null);
  const [ticTacToePending, setTicTacToePending] = useState(false);

  // Long-press reaction picker.
  const [activeReactionMessageId, setActiveReactionMessageId] =
    useState(null);

  const [randomWarning] = useState(
    () => funnyWarnings[Math.floor(Math.random() * funnyWarnings.length)]
  );

  const changeScreen = useCallback((nextScreen) => {
    screenRef.current = nextScreen;
    setScreen(nextScreen);
  }, []);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    matchedRef.current = matched;
  }, [matched]);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      intentionalDisconnectRef.current = true;
      reconnectEnabledRef.current = false;

      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (connectionStableTimerRef.current) clearTimeout(connectionStableTimerRef.current);
      if (connectionTimeoutRef.current) clearTimeout(connectionTimeoutRef.current);
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      if (partnerTypingTimerRef.current) clearTimeout(partnerTypingTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);

      const socket = socketRef.current;
      socketRef.current = null;
      if (socket && socket.readyState < WebSocket.CLOSING) {
        socket.close(1000, "Page closed");
      }
    };
  }, []);

  // Keep native scrolling in charge. We only schedule a tiny, coalesced
  // bottom-position update when the reader is already near the latest message.
  const isNearBottomRef = useRef(true);
  const scrollFrameRef = useRef(null);

  const scheduleLatestMessageScroll = useCallback(() => {
    if (scrollFrameRef.current !== null) {
      cancelAnimationFrame(scrollFrameRef.current);
    }

    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const container = messagesContainerRef.current;

      if (!container || screenRef.current !== "chat" || !isNearBottomRef.current) {
        return;
      }

      // Assigning scrollTop avoids creating a queue of smooth-scroll animations
      // when several WebSocket events arrive close together.
      container.scrollTop = container.scrollHeight;
    });
  }, []);

  useEffect(() => {
    if (screen !== "chat") return;
    scheduleLatestMessageScroll();

    return () => {
      if (scrollFrameRef.current !== null) {
        cancelAnimationFrame(scrollFrameRef.current);
        scrollFrameRef.current = null;
      }
    };
  }, [messages, ticTacToe, partnerTyping, screen, scheduleLatestMessageScroll]);

  // Catch late layout changes (for example, a game card expanding) without
  // polling or forcing the visitor away from an older message.
  useEffect(() => {
    const container = messagesContainerRef.current;
    const content = container?.querySelector(".messenger-message-list");
    if (!container || !content || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      if (isNearBottomRef.current) scheduleLatestMessageScroll();
    });

    observer.observe(content);
    return () => observer.disconnect();
  }, [screen, scheduleLatestMessageScroll]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      setVisibilityVersion((value) => value + 1);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (!matched || !conversationStartedAt) return;

    const updateTimer = () => {
      setConversationSeconds(
        Math.floor((Date.now() - conversationStartedAt) / 1000)
      );
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [matched, conversationStartedAt]);

  useEffect(() => {
    try {
      setIsBookmarked(
        localStorage.getItem("swe-strangers-bookmarked") === "true"
      );
      setLightMode(
        localStorage.getItem("swe-strangers-theme") === "light"
      );
    } catch {
      // Local storage may be unavailable.
    }
  }, []);

  const clearReactionTimer = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const toggleBookmark = () => {
    setIsBookmarked((current) => {
      const next = !current;

      try {
        localStorage.setItem("swe-strangers-bookmarked", String(next));
      } catch {}

      return next;
    });
  };

  const toggleTheme = () => {
    setLightMode((current) => {
      const next = !current;

      try {
        localStorage.setItem(
          "swe-strangers-theme",
          next ? "light" : "dark"
        );
      } catch {}

      return next;
    });
  };

  const addSystemMessage = useCallback((text) => {
    setMessages((current) => [
      ...current,
      {
        id: createId(),
        type: "system",
        text,
      },
    ]);
  }, []);

  const sendPacket = useCallback((event, data = {}) => {
    const socket = socketRef.current;

    if (
      !socket ||
      socket.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    try {
      socket.send(JSON.stringify({ event, data }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const stopTyping = useCallback(() => {
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }

    if (isTypingRef.current) {
      sendPacket("chat:typing", { typing: false, conversationId: conversationIdRef.current });
      isTypingRef.current = false;
    }
  }, [sendPacket]);

  const handleDraftChange = useCallback((value) => {
    setDraft(value);

    if (!value.trim() || !matched) {
      stopTyping();
      return;
    }

    if (!isTypingRef.current) {
      if (sendPacket("chat:typing", { typing: true, conversationId: conversationIdRef.current })) {
        isTypingRef.current = true;
      }
    }

    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }

    typingStopTimerRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        sendPacket("chat:typing", { typing: false, conversationId: conversationIdRef.current });
        isTypingRef.current = false;
      }
      typingStopTimerRef.current = null;
    }, TYPING_IDLE_DELAY);
  }, [matched, sendPacket, stopTyping]);

  useEffect(() => {
    const root = messagesContainerRef.current;
    if (
      !root ||
      !matched ||
      screen !== "chat" ||
      connection !== "connected" ||
      document.visibilityState !== "visible"
    ) {
      return;
    }

    const targets = root.querySelectorAll("[data-incoming-message-id]");
    if (!targets.length) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.35) continue;
        if (
          document.visibilityState !== "visible" ||
          screenRef.current !== "chat" ||
          !matchedRef.current
        ) {
          continue;
        }

        const messageId = entry.target.getAttribute("data-incoming-message-id");
        if (!messageId || seenMessageIdsRef.current.has(messageId)) continue;

        if (sendPacket("chat:seen", { messageId, conversationId: conversationIdRef.current })) {
          seenMessageIdsRef.current.add(messageId);
          observer.unobserve(entry.target);
        }
      }
    }, { root, threshold: [0.35] });

    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [messages, matched, screen, connection, visibilityVersion, sendPacket]);

  const updateMessageReaction = useCallback((messageId, emoji) => {
    setMessages((current) =>
      current.map((message) => {
        if (message.id !== messageId) return message;

        const reactions = { ...(message.reactions || {}) };
        reactions[emoji] = (reactions[emoji] || 0) + 1;

        return { ...message, reactions };
      })
    );
  }, []);

  const reactToMessage = useCallback(
    (messageId, emoji) => {
      if (!matched || !REACTIONS.includes(emoji)) return;

      if (
        sendPacket("chat:reaction", {
          messageId,
          emoji,
        })
      ) {
        updateMessageReaction(messageId, emoji);
      }

      setActiveReactionMessageId(null);
    },
    [matched, sendPacket, updateMessageReaction]
  );

  const handleReactionPointerDown = (messageId) => {
    if (!matched) return;

    clearReactionTimer();
    longPressTriggeredRef.current = false;

    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      setActiveReactionMessageId(messageId);
    }, 450);
  };

  const handleReactionPointerUp = (messageId) => {
    clearReactionTimer();

    // A normal tap gives the message a heart.
    // A long press opens the emoji picker instead.
    if (!longPressTriggeredRef.current) {
      reactToMessage(messageId, "❤️");
    }
  };

  const handleReactionPointerCancel = () => {
    clearReactionTimer();
    longPressTriggeredRef.current = false;
  };

  // Tic-Tac-Toe actions.
  const startTicTacToe = useCallback(() => {
    if (!matched || ticTacToe || ticTacToePending) return;

    const sent = sendPacket("game:tictactoe:start", {});

    if (sent) {
      setTicTacToePending(true);
      setGamesOpen(false);
      addSystemMessage(
        "Tic-Tac-Toe is starting. Your stranger will see the same board!"
      );
    } else {
      addSystemMessage(
        "Could not start Tic-Tac-Toe. Please check your connection."
      );
    }
  }, [
    matched,
    ticTacToe,
    ticTacToePending,
    sendPacket,
    addSystemMessage,
  ]);

  const makeTicTacToeMove = useCallback(
    (index) => {
      if (!matched || !ticTacToe) return;
      if (ticTacToe.status !== "playing") return;
      if (ticTacToe.turn !== ticTacToe.yourSymbol) return;
      if (!Number.isInteger(index) || index < 0 || index > 8) return;
      if (ticTacToe.board?.[index]) return;

      // Do not update the board locally.
      // The Worker validates the move and broadcasts the official board
      // to both strangers.
      const sent = sendPacket("game:tictactoe:move", {
        gameId: ticTacToe.gameId,
        index,
      });

      if (!sent) {
        addSystemMessage(
          "Your Tic-Tac-Toe move could not be sent. Check your connection."
        );
      }
    },
    [matched, ticTacToe, sendPacket, addSystemMessage]
  );

  const requestTicTacToeRematch = useCallback(() => {
    if (!matched || !ticTacToe || !ticTacToe.gameId) return;

    if (ticTacToe.rematchState === "waiting") return;

    const sent = sendPacket("game:tictactoe:rematch", {
      gameId: ticTacToe.gameId,
    });

    if (sent) {
      setTicTacToe((current) =>
        current
          ? { ...current, rematchState: "waiting" }
          : current
      );
    } else {
      addSystemMessage(
        "Could not request a rematch. Please try again."
      );
    }
  }, [matched, ticTacToe, sendPacket, addSystemMessage]);

  const closeTicTacToe = () => {
    // Hides the board locally. It does not cancel the shared game.
    // The board can be opened again from the game controls if needed.
    setTicTacToeVisible(false);
  };

  const [ticTacToeVisible, setTicTacToeVisible] = useState(true);

  // One anonymous presence connection per page.
  useEffect(() => {
    if (!WS_URL) return;

    const visitorId = createId();
    visitorIdRef.current = visitorId;

    let socket;

    try {
      const url = new URL(WS_URL);
      url.searchParams.set("mode", "presence");
      url.searchParams.set("visitorId", visitorId);

      socket = new WebSocket(url.toString());
      presenceSocketRef.current = socket;

      socket.addEventListener("message", (event) => {
        try {
          const packet = JSON.parse(event.data);

          if (packet.event === "presence:count") {
            const count = Number(packet.data?.count);

            if (Number.isFinite(count) && mountedRef.current) {
              setOnlineCount(Math.max(0, count));
            }
          }
        } catch {
          // Ignore invalid packets.
        }
      });
    } catch {
      // Presence is optional.
    }

    return () => {
      if (presenceSocketRef.current === socket) {
        presenceSocketRef.current = null;
      }

      if (socket && socket.readyState < WebSocket.CLOSING) {
        socket.close(1000, "Page closed");
      }
    };
  }, []);

  const startChat = useCallback((options = {}) => {
    const reconnect = options.reconnect === true;

    if (!WS_URL) {
      setStatus("Missing NEXT_PUBLIC_WS_URL environment variable.");
      return;
    }

    const existingSocket = socketRef.current;
    if (
      existingSocket &&
      (existingSocket.readyState === WebSocket.OPEN ||
        existingSocket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (connectionAttemptRef.current) return;
    connectionAttemptRef.current = true;

    if (!reconnect) {
      intentionalDisconnectRef.current = false;
      reconnectEnabledRef.current = true;
      reconnectAttemptRef.current = 0;
      resumeTokenRef.current = null;
      wasMatchedBeforeDisconnectRef.current = false;
      conversationIdRef.current = null;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (connectionStableTimerRef.current) {
        clearTimeout(connectionStableTimerRef.current);
        connectionStableTimerRef.current = null;
      }
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }

      seenMessageIdsRef.current.clear();
      setMessages([]);
      setMatched(false);
      matchedRef.current = false;
      setDraft("");
      setMenuOpen(false);
      setGamesOpen(false);
      setIcebreakersOpen(false);
      setConversationStartedAt(null);
      setConversationSeconds(0);
      setTicTacToe(null);
      setTicTacToePending(false);
      setTicTacToeVisible(true);
      setPartnerTyping(false);
      setStatus("Connecting to SWE STRANGERS...");
    } else {
      setStatus("Reconnecting to your conversation...");
    }

    const visitorId = visitorIdRef.current || createId();
    visitorIdRef.current = visitorId;
    if (!resumeTokenRef.current) {
      // Generated locally with crypto.randomUUID and kept only in memory.
      resumeTokenRef.current = createId();
    }

    let url;
    try {
      url = new URL(WS_URL);
      url.searchParams.set("mode", "chat");
      url.searchParams.set("visitorId", visitorId);
      url.searchParams.set("department", department);
      if (resumeTokenRef.current) {
        url.searchParams.set("resumeToken", resumeTokenRef.current);
      }
    } catch {
      connectionAttemptRef.current = false;
      setConnection("disconnected");
      setStatus("Invalid WebSocket URL.");
      return;
    }

    setConnection(reconnect ? "reconnecting" : "connecting");

    const scheduleReconnect = () => {
      if (
        !reconnectEnabledRef.current ||
        intentionalDisconnectRef.current ||
        screenRef.current !== "chat"
      ) {
        return;
      }

      if (reconnectAttemptRef.current >= MAX_RECONNECT_ATTEMPTS) {
        setConnection("disconnected");
        setStatus("Unable to reconnect. Please try again.");
        addSystemMessage("We couldn't restore the connection. Please leave and start a new chat.");
        return;
      }

      reconnectAttemptRef.current += 1;
      const delay = Math.min(
        RECONNECT_BASE_DELAY * 2 ** (reconnectAttemptRef.current - 1),
        MAX_RECONNECT_DELAY
      );

      setConnection("reconnecting");
      setStatus("Connection lost. Reconnecting...");

      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (connectionStableTimerRef.current) clearTimeout(connectionStableTimerRef.current);
      if (connectionTimeoutRef.current) clearTimeout(connectionTimeoutRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;
        startChat({ reconnect: true });
      }, delay);
    };

    let socket;
    try {
      socket = new WebSocket(url.toString());
    } catch {
      connectionAttemptRef.current = false;
      socketRef.current = null;
      scheduleReconnect();
      return;
    }

    socketRef.current = socket;
    connectionTimeoutRef.current = setTimeout(() => {
      connectionTimeoutRef.current = null;
      if (socketRef.current === socket && socket.readyState === WebSocket.CONNECTING) {
        try {
          socket.close(4000, "Connection attempt timed out");
        } catch {}
      }
    }, CONNECTION_TIMEOUT_MS);

    socket.addEventListener("open", () => {
      if (socketRef.current !== socket) return;
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }

      connectionAttemptRef.current = false;
      if (connectionStableTimerRef.current) clearTimeout(connectionStableTimerRef.current);
      connectionStableTimerRef.current = setTimeout(() => {
        reconnectAttemptRef.current = 0;
        connectionStableTimerRef.current = null;
      }, 5000);
      setConnection("connected");
      setStatus(reconnect ? "Connection restored. Restoring your chat..." : "Finding a new stranger...");
    });

    socket.addEventListener("message", (event) => {
      if (socketRef.current !== socket) return;

      let incoming;
      try {
        incoming = JSON.parse(event.data);
      } catch {
        return;
      }

      const data = incoming.data || {};

      switch (incoming.event) {
        case "session:ready":
          if (typeof data.resumeToken === "string") {
            resumeTokenRef.current = data.resumeToken;
          }
          break;

        case "queue:waiting":
          stopTyping();
          setMessages((current) => current.map((message) =>
            message.type === "outgoing" && message.status === "sending"
              ? { ...message, status: "failed" }
              : message
          ));
          conversationIdRef.current = null;
          setMatched(false);
          matchedRef.current = false;
          setPartnerTyping(false);
          wasMatchedBeforeDisconnectRef.current = false;
          seenMessageIdsRef.current.clear();
          setConversationStartedAt(null);
          setConversationSeconds(0);
          setTicTacToe(null);
          setTicTacToePending(false);
          setStatus("Waiting for a stranger...");
          break;

        case "match:found":
          conversationIdRef.current = typeof data.conversationId === "string" ? data.conversationId : createId();
          setMatched(true);
          matchedRef.current = true;
          setPartnerTyping(false);
          wasMatchedBeforeDisconnectRef.current = false;
          seenMessageIdsRef.current.clear();
          setConversationStartedAt(Date.now());
          setConversationSeconds(0);
          setStatus("You're connected. Say hello!");
          setGamesOpen(false);
          setIcebreakersOpen(false);
          setTicTacToe(null);
          setTicTacToePending(false);
          setTicTacToeVisible(true);
          addSystemMessage("You're now connected with a new stranger. Start the conversation!");
          break;

        case "match:resumed":
          if (typeof data.conversationId === "string") {
            conversationIdRef.current = data.conversationId;
          }
          if (typeof data.resumeToken === "string") {
            resumeTokenRef.current = data.resumeToken;
          }
          setMatched(true);
          matchedRef.current = true;
          setPartnerTyping(false);
          setConnection("connected");
          setStatus("You're reconnected. Continue your conversation!");
          setMessages((current) => current.map((message) =>
            message.type === "outgoing" &&
            message.conversationId === conversationIdRef.current &&
            message.status === "sending"
              ? { ...message, status: "failed" }
              : message
          ));
          if (data.partnerReconnected) {
            addSystemMessage("Your stranger has reconnected. You can continue chatting!");
          } else {
            addSystemMessage("Your previous conversation has been restored.");
          }
          wasMatchedBeforeDisconnectRef.current = false;
          break;

        case "match:partner-away":
          if (data.conversationId && data.conversationId !== conversationIdRef.current) break;
          stopTyping();
          wasMatchedBeforeDisconnectRef.current = true;
          setMatched(false);
          matchedRef.current = false;
          setPartnerTyping(false);
          setStatus("Stranger connection lost. Waiting for reconnection...");
          addSystemMessage("Your stranger temporarily lost connection. Waiting for them to reconnect...");
          break;

        case "chat:message": {
          if (typeof data.text !== "string") break;
          if (data.conversationId && data.conversationId !== conversationIdRef.current) break;
          const messageId = typeof data.messageId === "string" ? data.messageId : createId();
          setMessages((current) => {
            if (current.some((message) => message.id === messageId)) return current;
            return [
              ...current,
              {
                id: messageId,
                type: "incoming",
                conversationId: data.conversationId || conversationIdRef.current,
                text: data.text,
                at: data.at || Date.now(),
                reactions: {},
              },
            ];
          });
          break;
        }

        case "chat:message:status":
          if (
            typeof data.messageId === "string" &&
            ["sent", "seen"].includes(data.status)
          ) {
            setMessages((current) => current.map((message) => {
              if (message.id !== data.messageId || message.type !== "outgoing" || (data.conversationId && message.conversationId !== data.conversationId)) return message;
              if (message.status === "seen" && data.status === "sent") return message;
              return { ...message, status: data.status };
            }));
          }
          break;

        case "chat:typing":
          if (data.conversationId && data.conversationId !== conversationIdRef.current) break;
          setPartnerTyping(data.typing === true);
          if (partnerTypingTimerRef.current) clearTimeout(partnerTypingTimerRef.current);
          if (data.typing === true) {
            partnerTypingTimerRef.current = setTimeout(() => {
              setPartnerTyping(false);
              partnerTypingTimerRef.current = null;
            }, PARTNER_TYPING_TIMEOUT);
          } else {
            partnerTypingTimerRef.current = null;
          }
          break;

        case "chat:reaction":
          if (data.conversationId && data.conversationId !== conversationIdRef.current) break;
          if (typeof data.messageId === "string" && REACTIONS.includes(data.emoji)) {
            updateMessageReaction(data.messageId, data.emoji);
          }
          break;

        // The same authoritative game state is sent to both players.
        case "game:tictactoe": {
          setTicTacToePending(false);
          if (data.action === "rematch-waiting") {
            setTicTacToe((current) => current ? { ...current, rematchState: "waiting" } : current);
            break;
          }
          if (data.action === "rematch-requested") {
            setTicTacToe((current) => current ? { ...current, rematchState: "requested" } : current);
            break;
          }
          if (
            typeof data.gameId !== "string" ||
            !Array.isArray(data.board) ||
            data.board.length !== 9 ||
            !["X", "O"].includes(data.yourSymbol)
          ) break;

          setTicTacToe({
            gameId: data.gameId,
            board: data.board,
            turn: data.turn,
            status: data.status,
            winner: data.winner || null,
            yourSymbol: data.yourSymbol,
            rematchState: null,
          });
          setTicTacToeVisible(true);
          setGamesOpen(false);
          break;
        }

        case "game:invite":
          setMessages((current) => [
            ...current,
            {
              id: createId(),
              type: "game",
              direction: "incoming",
              gameId: data.gameId,
              game: data.game,
              prompt: data.prompt,
              options: Array.isArray(data.options) ? data.options : [],
              reactions: {},
            },
          ]);
          addSystemMessage("Your stranger invited you to play a quick game!");
          break;

        case "game:answer":
          setMessages((current) => current.map((message) =>
            message.type === "game" && message.gameId === data.gameId
              ? { ...message, strangerAnswer: data.answer }
              : message
          ));
          break;

        case "match:ended":
          stopTyping();
          if (data.conversationId && conversationIdRef.current && data.conversationId !== conversationIdRef.current) break;
          conversationIdRef.current = null;
          setMatched(false);
          matchedRef.current = false;
          setPartnerTyping(false);
          wasMatchedBeforeDisconnectRef.current = false;
          seenMessageIdsRef.current.clear();
          setConversationStartedAt(null);
          setConversationSeconds(0);
          setGamesOpen(false);
          setIcebreakersOpen(false);
          setTicTacToe(null);
          setTicTacToePending(false);
          setStatus(
            data.reason === "stranger_disconnected"
              ? "The stranger disconnected. Finding someone else..."
              : data.reason === "reconnect_timeout"
                ? "The reconnection window expired. Finding someone else..."
                : "Conversation ended. Finding someone else..."
          );
          addSystemMessage(
            data.reason === "stranger_disconnected"
              ? "The stranger disconnected. Looking for someone new..."
              : data.reason === "reconnect_timeout"
                ? "Your stranger couldn't reconnect in time. Looking for someone new..."
                : "The conversation has ended. Finding a new stranger..."
          );
          break;

        case "report:received":
          addSystemMessage("Your report has been acknowledged. Thank you for helping keep the community safe.");
          break;

        case "error":
          setTicTacToePending(false);
          if (typeof data.messageId === "string") {
            setMessages((current) => current.map((message) =>
              message.id === data.messageId && message.type === "outgoing"
                ? { ...message, status: "failed" }
                : message
            ));
          }
          addSystemMessage(data.message || "Something went wrong. Please try again.");
          break;

        default:
          break;
      }
    });

    socket.addEventListener("close", () => {
      if (socketRef.current !== socket) return;

      socketRef.current = null;
      connectionAttemptRef.current = false;
      if (connectionTimeoutRef.current) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
      if (connectionStableTimerRef.current) {
        clearTimeout(connectionStableTimerRef.current);
        connectionStableTimerRef.current = null;
      }
      wasMatchedBeforeDisconnectRef.current =
        matchedRef.current || wasMatchedBeforeDisconnectRef.current;
      matchedRef.current = false;
      setMatched(false);
      setPartnerTyping(false);
      if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
      isTypingRef.current = false;
      if (partnerTypingTimerRef.current) clearTimeout(partnerTypingTimerRef.current);
      partnerTypingTimerRef.current = null;

      if (
        !reconnectEnabledRef.current ||
        intentionalDisconnectRef.current ||
        screenRef.current !== "chat"
      ) {
        setConnection("disconnected");
        return;
      }

      scheduleReconnect();
    });

    socket.addEventListener("error", () => {
      if (socketRef.current !== socket) return;
      setStatus("Connection interrupted. Trying to reconnect...");
    });
  }, [department, addSystemMessage, updateMessageReaction, stopTyping]);

  const retryConnection = useCallback(() => {
    if (connectionAttemptRef.current) return;
    reconnectAttemptRef.current = 0;
    reconnectEnabledRef.current = true;
    intentionalDisconnectRef.current = false;
    startChat({ reconnect: true });
  }, [startChat]);

  useEffect(() => {
    const attemptReconnect = () => {
      if (
        !reconnectEnabledRef.current ||
        intentionalDisconnectRef.current ||
        screenRef.current !== "chat" ||
        connectionAttemptRef.current
      ) {
        return;
      }

      const socket = socketRef.current;
      if (
        socket &&
        (socket.readyState === WebSocket.OPEN ||
          socket.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      startChat({ reconnect: true });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") attemptReconnect();
    };

    window.addEventListener("online", attemptReconnect);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("online", attemptReconnect);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [startChat]);

  const sendMessage = useCallback(
    (event) => {
      event.preventDefault();
      const text = draft.trim();
      if (!text || text.length > 1200 || !matched) return;

      const messageId = createId();
      if (sendPacket("chat:message", { messageId, text, conversationId: conversationIdRef.current })) {
        stopTyping();
        setMessages((current) => [
          ...current,
          {
            id: messageId,
            type: "outgoing",
            conversationId: conversationIdRef.current,
            text,
            at: Date.now(),
            status: "sending",
            reactions: {},
          },
        ]);
        setDraft("");
        draftRef.current?.focus();
      } else {
        addSystemMessage("Not connected. Your message could not be sent.");
      }
    },
    [draft, matched, sendPacket, addSystemMessage, stopTyping]
  );

  const nextStranger = useCallback(() => {
    if (connection !== "connected") return;

    if (sendPacket("match:next")) {
      stopTyping();
      seenMessageIdsRef.current.clear();
      setPartnerTyping(false);
      wasMatchedBeforeDisconnectRef.current = false;
      setMatched(false);
      matchedRef.current = false;
      setConversationStartedAt(null);
      setConversationSeconds(0);
      setStatus("Finding your next stranger...");
      setMenuOpen(false);
      setGamesOpen(false);
      setIcebreakersOpen(false);
      setDraft("");
      setTicTacToe(null);
      setTicTacToePending(false);

      addSystemMessage("Looking for a new stranger. Hang tight!");
    }
  }, [connection, sendPacket, addSystemMessage, stopTyping]);

  const reportStranger = useCallback(() => {
    if (!matched) return;

    const reason = window.prompt(
      "Why would you like to report this stranger?"
    );

    if (reason?.trim()) {
      if (
        sendPacket("user:report", {
          reason: reason.trim().slice(0, 500),
        })
      ) {
        addSystemMessage(
          "Your report has been submitted for acknowledgement."
        );
      } else {
        addSystemMessage(
          "Your report could not be sent. Please try again."
        );
      }
    }

    setMenuOpen(false);
  }, [matched, sendPacket, addSystemMessage]);

  const disconnect = useCallback(() => {
    stopTyping();
    intentionalDisconnectRef.current = true;
    reconnectEnabledRef.current = false;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    reconnectAttemptRef.current = 0;
    if (connectionStableTimerRef.current) {
      clearTimeout(connectionStableTimerRef.current);
      connectionStableTimerRef.current = null;
    }
    if (connectionTimeoutRef.current) {
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }
    resumeTokenRef.current = null;
    conversationIdRef.current = null;
    visitorIdRef.current = createId();
    const socket = socketRef.current;
    socketRef.current = null;
    connectionAttemptRef.current = false;

    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(
          JSON.stringify({ event: "user:leave", data: {} })
        );
      } catch {}
    }

    if (socket && socket.readyState < WebSocket.CLOSING) {
      socket.close(1000, "Visitor left");
    }

    setMessages([]);
    setDraft("");
    setMatched(false);
    matchedRef.current = false;
    setPartnerTyping(false);
    if (partnerTypingTimerRef.current) {
      clearTimeout(partnerTypingTimerRef.current);
      partnerTypingTimerRef.current = null;
    }
    seenMessageIdsRef.current.clear();
    setMenuOpen(false);
    setGamesOpen(false);
    setIcebreakersOpen(false);
    setConversationStartedAt(null);
    setConversationSeconds(0);
    setConnection("disconnected");
    setTicTacToe(null);
    setTicTacToePending(false);
    setActiveReactionMessageId(null);
    setStatus("You left the chat.");
    changeScreen("home");
  }, [changeScreen, stopTyping]);

  const enterGuidelines = () => {
    setAgreed(false);
    changeScreen("rules");
  };

  const beginConversation = () => {
    if (!agreed) return;

    screenRef.current = "chat";
    changeScreen("chat");
    startChat();
  };

  const useIcebreaker = () => {
    const prompt =
      ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)];

    setDraft(prompt);
    setIcebreakersOpen(false);

    requestAnimationFrame(() => draftRef.current?.focus());
  };

  const inviteGame = (game) => {
    if (!matched) return;

    const gameId = createId();
    let payload;

    if (game === "would-you-rather") {
      const item =
        WOULD_YOU_RATHER[
          Math.floor(Math.random() * WOULD_YOU_RATHER.length)
        ];

      payload = {
        gameId,
        game,
        prompt: item.prompt,
        options: item.options,
      };
    } else if (game === "guess-language") {
      const item =
        LANGUAGE_QUESTIONS[
          Math.floor(Math.random() * LANGUAGE_QUESTIONS.length)
        ];

      payload = {
        gameId,
        game,
        prompt: item.prompt,
        options: item.options,
      };
    } else {
      payload = {
        gameId,
        game,
        prompt:
          "Two Truths and a Lie: share three statements about yourself. Two should be true and one should be false!",
        options: [],
      };
    }

    if (!sendPacket("game:invite", payload)) {
      addSystemMessage("The game invitation could not be sent.");
      return;
    }

    setMessages((current) => [
      ...current,
      {
        id: createId(),
        type: "game",
        direction: "outgoing",
        ...payload,
        reactions: {},
      },
    ]);

    setGamesOpen(false);
  };

  const answerGame = (gameMessage, answer) => {
    if (!matched || !gameMessage?.gameId) return;

    let finalAnswer = answer;

    if (gameMessage.game === "two-truths") {
      finalAnswer = window.prompt(
        "Enter your three statements. Remember: two truths and one lie."
      );

      if (!finalAnswer?.trim()) return;
      finalAnswer = finalAnswer.trim();
    }

    if (
      sendPacket("game:answer", {
        gameId: gameMessage.gameId,
        answer: finalAnswer,
      })
    ) {
      setMessages((current) =>
        current.map((message) =>
          message.type === "game" &&
          message.gameId === gameMessage.gameId
            ? { ...message, yourAnswer: finalAnswer }
            : message
        )
      );
    }
  };

  const theme = lightMode
    ? {
        page: "bg-[#F3F7F9] text-slate-900",
        container: "bg-[#F3F7F9]",
        header: "border-slate-200 bg-white",
        card: "border-slate-200 bg-white",
        text: "text-slate-900",
        muted: "text-slate-500",
        input: "border-slate-200 bg-slate-50 text-slate-900",
        footer: "border-slate-200 bg-white",
      }
    : {
        page: "bg-[#090E11] text-slate-100",
        container: "bg-[#090E11]/90",
        header: "border-white/[0.07] bg-[#090E11]",
        card: "border-slate-700/70 bg-[#11191E]",
        text: "text-white",
        muted: "text-slate-400",
        input: "border-white/10 bg-[#11191E] text-white",
        footer: "border-white/[0.07] bg-[#090E11]/95",
      };

  const connectionLabel =
    connection === "connected"
      ? "Connected"
      : connection === "connecting"
        ? "Connecting..."
        : connection === "reconnecting"
          ? "Reconnecting..."
          : "Disconnected";

  const connectionColor =
    connection === "connected"
      ? "bg-green-400"
      : connection === "connecting" || connection === "reconnecting"
        ? "bg-amber-400"
        : "bg-rose-400";

  return (
    <main
      className={`min-h-screen overflow-x-hidden transition-colors duration-300 ${theme.page}`}
      style={{
        backgroundImage: lightMode
          ? "radial-gradient(rgba(15,23,42,0.07) 0.8px, transparent 0.8px)"
          : "radial-gradient(rgba(148,163,184,0.13) 0.8px, transparent 0.8px)",
        backgroundSize: "14px 14px",
      }}
    >
      <div
        className={`swestrangers-shell mx-auto flex min-h-screen w-full max-w-6xl flex-col border-x border-black/[0.025] shadow-[0_0_90px_rgba(0,0,0,0.15)] transition-colors duration-300 ${theme.container}`}
      >
        {screen === "home" && (
          <>
            <header className={`sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur-xl sm:px-6 sm:py-4 ${theme.header}`}>
              <BrandLogo />

              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <div className="flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/[0.09] px-2.5 py-2 sm:px-3">
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-70" />
                    <span className="relative h-2 w-2 rounded-full bg-green-400" />
                  </span>
                  <span className="whitespace-nowrap text-[10px] font-bold tabular-nums text-emerald-400 sm:text-xs">
                    {onlineCount.toLocaleString()} online
                  </span>
                </div>

                <div className="relative">
                  <button
                    type="button"
                    aria-label="Online visitors"
                    aria-expanded={usersPanelOpen}
                    onClick={() => setUsersPanelOpen((value) => !value)}
                    className={`rounded-xl p-2.5 transition hover:bg-cyan-400/10 hover:text-cyan-400 ${usersPanelOpen ? "bg-cyan-400/10 text-cyan-400" : theme.muted}`}
                  >
                    <Users size={17} />
                  </button>

                  {usersPanelOpen && (
                    <div className="absolute right-0 top-12 z-50 w-[min(13rem,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-[#11191E] p-4 text-white shadow-2xl">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold">Community presence</p>
                        <button
                          type="button"
                          onClick={() => setUsersPanelOpen(false)}
                          aria-label="Close online visitors panel"
                          className="text-slate-400 hover:text-white"
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-400">
                          <Users size={19} />
                        </div>
                        <div>
                          <p className="text-xl font-bold tabular-nums text-emerald-400">
                            {onlineCount.toLocaleString()}
                          </p>
                          <p className="text-[10px] text-slate-400">Visitors online now</p>
                        </div>
                      </div>
                      <p className="mt-3 text-[10px] leading-5 text-slate-500">
                        Live count from the community presence connection.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  aria-label={isBookmarked ? "Remove bookmark" : "Bookmark website"}
                  aria-pressed={isBookmarked}
                  onClick={toggleBookmark}
                  className={`rounded-xl p-2.5 transition hover:bg-cyan-400/10 hover:text-cyan-400 ${isBookmarked ? "text-cyan-400" : theme.muted}`}
                >
                  <Bookmark size={17} fill={isBookmarked ? "currentColor" : "none"} />
                </button>

                <button
                  type="button"
                  aria-label="Toggle theme"
                  onClick={toggleTheme}
                  className={`rounded-xl p-2.5 transition hover:bg-cyan-400/10 hover:text-cyan-400 ${theme.muted}`}
                >
                  {lightMode ? <Moon size={17} /> : <Sun size={17} />}
                </button>
              </div>
            </header>

            <div className="relative flex flex-1 flex-col overflow-hidden px-3 pb-6 pt-4 sm:px-6 sm:pb-8 sm:pt-6">
              <div className="pointer-events-none absolute left-1/2 top-20 h-64 w-64 -translate-x-1/2 rounded-full bg-cyan-400/[0.07] blur-3xl" />
              <div className="pointer-events-none absolute -right-24 top-1/3 h-64 w-64 rounded-full bg-violet-500/[0.06] blur-3xl" />

              {announcementVisible && (
                <div className="relative mx-auto mb-4 flex w-full max-w-3xl items-center gap-2.5 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.07] px-3.5 py-3 shadow-sm sm:mb-6 sm:px-4">
                  <span className="shrink-0 rounded-full bg-cyan-400 px-2.5 py-1 text-[9px] font-extrabold tracking-wide text-slate-950">NEW</span>
                  <p className="min-w-0 flex-1 text-[11px] leading-5 text-slate-700 dark:text-slate-200 sm:text-xs">
                    Meet fellow software engineers & developers on campus & worldwide!
                  </p>
                  <button
                    type="button"
                    onClick={() => setAnnouncementVisible(false)}
                    aria-label="Dismiss announcement"
                    className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <X size={15} />
                  </button>
                </div>
              )}

              <section className={`relative z-10 my-auto mx-auto w-full max-w-3xl overflow-hidden rounded-[28px] border p-4 shadow-[0_24px_80px_rgba(0,0,0,0.18)] transition-colors sm:rounded-[32px] sm:p-7 md:p-9 ${theme.card}`}>
                <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-cyan-400/[0.08]" />
                <div className="pointer-events-none absolute -right-8 -top-12 h-40 w-40 rounded-full bg-cyan-400/[0.06] blur-2xl" />

                <div className="relative">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between sm:gap-8">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <CampusMark />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[2px] text-cyan-500">SWE STRANGERS</p>
                          <p className={`mt-0.5 text-[10px] ${theme.muted}`}>A little campus connection starts here</p>
                        </div>
                      </div>

                      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1.5">
                        <Sparkles size={12} className="text-cyan-400" />
                        <span className="text-[9px] font-bold uppercase tracking-[1.5px] text-cyan-500 sm:text-[10px]">
                          A community without introductions
                        </span>
                      </div>

                      <h1 className={`mt-4 max-w-xl text-[clamp(2rem,6vw,3.5rem)] font-black leading-[1.04] tracking-[-0.055em] ${theme.text}`}>
                        Talk to one random <span className="bg-gradient-to-r from-cyan-400 to-sky-500 bg-clip-text text-transparent">SWE stranger.</span>
                      </h1>

                      <p className={`mt-4 max-w-lg text-xs leading-6 sm:text-sm sm:leading-7 ${theme.muted}`}>
                        Text only. No signup. No awkward LinkedIn introductions.
                        Just two strangers, one shared space, and a conversation that could go anywhere.
                      </p>
                    </div>

                    <div className="hidden shrink-0 sm:flex sm:h-24 sm:w-24 sm:items-center sm:justify-center sm:rounded-[26px] sm:border sm:border-cyan-400/15 sm:bg-cyan-400/[0.06]">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-400">
                        <MessageCircle size={30} strokeWidth={1.6} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/15 bg-emerald-500/[0.055] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-2.5 w-2.5 shrink-0">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-70" />
                        <span className="relative h-2.5 w-2.5 rounded-full bg-green-400" />
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-500 sm:text-xs">Community is active right now</span>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-emerald-500 sm:text-sm">
                      {onlineCount.toLocaleString()} <span className="font-medium">online</span>
                    </span>
                  </div>

                  <div className="mt-7 sm:mt-8">
                    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <p className={`text-sm font-extrabold ${theme.text}`}>Choose your circle</p>
                        <p className={`mt-1 text-[10px] ${theme.muted}`}>Who would you like to meet?</p>
                      </div>
                      <span className="rounded-full bg-cyan-400/[0.08] px-2.5 py-1 text-[9px] font-semibold text-cyan-500">MATCH PREFERENCE</span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[
                        {
                          id: "swe",
                          title: "SWE Department",
                          description: "Meet fellow Software Engineering students.",
                          icon: <Code2 size={20} />,
                        },
                        {
                          id: "other",
                          title: "Other Departments",
                          description: "Connect with students from other departments.",
                          icon: <Users size={20} />,
                        },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDepartment(item.id)}
                          aria-pressed={department === item.id}
                          className={`group relative flex min-h-[116px] min-w-0 items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 sm:min-h-[132px] sm:p-5 ${
                            department === item.id
                              ? "border-cyan-400/70 bg-cyan-400/[0.09] shadow-[0_0_0_1px_rgba(34,211,238,0.12),0_12px_30px_rgba(34,211,238,0.06)]"
                              : lightMode
                                ? "border-slate-200 bg-slate-50/80 hover:border-cyan-400/50 hover:bg-cyan-50/50"
                                : "border-white/10 bg-white/[0.025] hover:border-cyan-400/40 hover:bg-cyan-400/[0.04]"
                          }`}
                        >
                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${department === item.id ? "bg-cyan-400 text-slate-950" : "bg-cyan-400/10 text-cyan-500 group-hover:bg-cyan-400/15"}`}>
                            {item.icon}
                          </div>
                          <div className="min-w-0 flex-1 pr-5">
                            <span className={`block text-xs font-extrabold leading-5 sm:text-sm ${department === item.id ? "text-cyan-500" : theme.text}`}>
                              {item.title}
                            </span>
                            <span className={`mt-1.5 block text-[10px] leading-5 sm:text-[11px] ${theme.muted}`}>
                              {item.description}
                            </span>
                          </div>
                          <span className={`absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border transition ${department === item.id ? "border-cyan-400 bg-cyan-400 text-slate-950" : "border-slate-500/30 text-transparent"}`}>
                            <Check size={12} strokeWidth={3} />
                          </span>
                        </button>
                      ))}
                    </div>
                    <p className={`mt-3 flex items-start gap-2 text-[10px] leading-5 ${theme.muted}`}>
                      <Lock size={12} className="mt-0.5 shrink-0 text-cyan-500" />
                      তোমার নির্বাচিত বিভাগের গ্রুপ থেকেই Stranger খোঁজা হবে।
                    </p>
                  </div>

                  <div className="mt-6 border-t border-slate-500/15 pt-5 sm:mt-7 sm:pt-6">
                    <button
                      type="button"
                      onClick={enterGuidelines}
                      className="group flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-[0_10px_30px_rgba(34,211,238,0.2)] transition duration-200 hover:-translate-y-0.5 hover:from-cyan-300 hover:to-sky-300 hover:shadow-[0_14px_36px_rgba(34,211,238,0.28)] active:translate-y-0 sm:text-base"
                    >
                      চলো, আড্ডা শুরু করি!
                      <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                    </button>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
                      {[
                        "No signup, no profile",
                        "Temporary conversations",
                        "No public identity",
                      ].map((item) => (
                        <span key={item} className={`inline-flex items-center gap-1.5 text-[9px] sm:text-[10px] ${theme.muted}`}>
                          <Check size={12} className="shrink-0 text-cyan-500" />
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  <p className={`mt-5 text-center text-[10px] leading-5 ${theme.muted}`}>
                    No awkward introductions. No profile hunting. Your next conversation might be better than your last group project. 😭
                  </p>
                </div>
              </section>

              <footer className={`relative z-10 mx-auto flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-3 gap-y-2 pt-5 text-[10px] ${theme.muted}`}>
                <button
                  type="button"
                  onClick={() => changeScreen("developer")}
                  className="font-semibold text-cyan-500 transition hover:text-cyan-300"
                >
                  Meet the Developer
                </button>
                <span aria-hidden="true">·</span>
                <a href="/terms" className="transition hover:text-cyan-400">Terms</a>
                <span aria-hidden="true">·</span>
                <a href="/privacy" className="transition hover:text-cyan-400">Privacy</a>
              </footer>
            </div>
          </>
        )}

        {screen === "developer" && (
          <>
            <header className={`flex h-[65px] shrink-0 items-center gap-3 border-b px-4 ${theme.header}`}>
              <button
                type="button"
                onClick={() => changeScreen("home")}
                aria-label="Back to home"
                className={`rounded-full p-2 transition hover:bg-cyan-400/10 hover:text-cyan-400 ${theme.muted}`}
              >
                <ChevronLeft size={21} />
              </button>
              <div>
                <h1 className={`text-sm font-bold ${theme.text}`}>Meet the Developer</h1>
                <p className={`text-[9px] ${theme.muted}`}>The human behind the bugs. I mean, the build.</p>
              </div>
            </header>

            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
              <section className="relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#102b35] via-[#14212c] to-[#211b3b] p-5 text-white shadow-[0_18px_55px_rgba(0,0,0,0.25)]">
                <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-cyan-400/10 blur-2xl" />
                <div className="relative">
                  <div className="mb-4 flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-3xl border-2 border-cyan-300/40 bg-gradient-to-br from-cyan-400/20 to-violet-500/20 shadow-[0_8px_30px_rgba(34,211,238,0.18)]">
                      <span className="absolute inset-0 flex items-center justify-center text-3xl font-black text-cyan-100" aria-hidden="true">SA</span>
                      <img
                        src="/sadat.PNG"
                        alt="Sadat Shafin"
                        loading="lazy"
                        decoding="async"
                        className="relative h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.remove();
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[2px] text-cyan-300">The one who shipped it</p>
                      <h2 className="mt-1 text-2xl font-black tracking-tight">Sadat Shafin</h2>
                      <p className="mt-1 text-[10px] text-slate-300">Department of Software Engineering</p>
                      <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                        <span className="rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1 text-[10px] font-bold text-cyan-200">SWE Department</span>
                        <span className="rounded-full border border-violet-300/25 bg-violet-300/10 px-2.5 py-1 text-[10px] font-bold text-violet-200">Batch 44</span>
                      </div>
                    </div>
                  </div>
                <div className="inline-flex self-center items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-[10px] font-semibold text-emerald-200">
  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
  Probably fixing something right now
</div>
                  <p className="mt-4 text-sm leading-7 text-slate-200">
                    I build web things, learn by breaking web things, and occasionally convince those web things to work again.
                    SWE STRANGERS started as an idea to make meeting fellow tech people a little less awkward.
                  </p>
                </div>
              </section>

              <section className={`rounded-2xl border p-4 ${theme.card}`}>
                <div className="mb-3 flex items-center gap-2">
                  <Sparkles size={16} className="text-cyan-500" />
                  <h3 className={`text-xs font-extrabold ${theme.text}`}>Developer.exe — quick profile</h3>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ["Department", "Software Engineering"],
                    ["Batch", "44"],
                    ["Current role", "Student by day"],
                    ["Other role", "Bug negotiator"],
                    ["Favourite tools", "Ctrl + Z & prayers"],
                    ["Debugging style", "Senior Googler"],
                  ].map(([label, value]) => (
                    <div key={label} className={`rounded-xl border p-3 ${lightMode ? "border-slate-200 bg-slate-50" : "border-white/10 bg-white/[0.035]"}`}>
                      <p className={`text-[9px] ${theme.muted}`}>{label}</p>
                      <p className={`mt-1 text-[11px] font-bold ${theme.text}`}>{value}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className={`overflow-hidden rounded-2xl border p-4 ${theme.card}`}>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#833AB4] via-[#E1306C] to-[#FCAF45] text-white shadow-lg shadow-pink-500/15">
                    <Camera size={23} strokeWidth={2.1} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className={`text-xs font-extrabold ${theme.text}`}>Let's connect on Instagram</h3>
                    <p className={`mt-1 text-[10px] leading-5 ${theme.muted}`}>Follow for project updates, random ideas, and occasional debugging stories.</p>
                    <p className="mt-1 text-[10px] font-semibold text-pink-500">@_iamsadatshafin_</p>
                  </div>
                </div>
                <a
                  href="https://www.instagram.com/_iamsadatshafin_/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open Sadat Ahmmed's Instagram profile in a new tab"
                  className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#FCAF45] px-4 py-3 text-xs font-extrabold text-white shadow-lg shadow-pink-500/10 transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent active:scale-[0.99]"
                >
                  <Camera size={17} />
                  Follow on Instagram
                  <ArrowRight size={14} />
                </a>
              </section>

              <section className={`rounded-2xl border p-4 ${theme.card}`}>
                <h3 className={`text-xs font-extrabold ${theme.text}`}>Things I enjoy building</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Next.js", "React", "JavaScript", "Tailwind CSS", "AI-powered ideas", "Tiny details that take 3 hours"].map((skill) => (
                    <span key={skill} className="rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-1.5 text-[10px] font-semibold text-cyan-500">
                      {skill}
                    </span>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-4">
                <div className="flex items-center gap-2 text-amber-500">
                  <Sparkles size={16} />
                  <h3 className="text-xs font-extrabold">A message from the developer</h3>
                </div>
                <p className={`mt-2 text-xs leading-6 ${theme.text}`}>
                  If you enjoy SWE STRANGERS, that's awesome. If something breaks, it is definitely a feature.
                  Just kidding — feedback is welcome. This project is built with curiosity, caffeine-level enthusiasm,
                  and an unreasonable number of browser tabs.
                </p>
                <p className="mt-3 text-right text-[10px] font-bold text-cyan-500">— Sadat, probably Googling the error at 2 AM</p>
              </section>

              <div className="rounded-2xl border border-dashed border-slate-500/30 px-4 py-3 text-center">
                <p className={`text-[10px] leading-5 ${theme.muted}`}>
                  Thanks for stopping by. Now go meet someone interesting — I should get back to pretending the code wrote itself. 😭
                </p>
              </div>

              <button
                type="button"
                onClick={() => changeScreen("home")}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-cyan-400 px-4 text-xs font-extrabold text-slate-950 transition hover:bg-cyan-300 active:scale-[0.98]"
              >
                Back to SWE STRANGERS
                <ArrowRight size={15} />
              </button>
            </div>
          </>
        )}

        {screen === "rules" && (
          <>
            <header className={`flex h-[65px] shrink-0 items-center gap-3 border-b px-4 ${theme.header}`}>
              <button
                type="button"
                onClick={() => changeScreen("home")}
                aria-label="Back to home"
                className="text-slate-400 transition hover:text-cyan-400"
              >
                <ChevronLeft size={21} />
              </button>
              <div>
                <h1 className={`text-sm font-semibold ${theme.text}`}>আড্ডা শুরুর আগে...</h1>
                <p className={`text-[9px] ${theme.muted}`}>একটু পড়ে নাও, তারপর শুরু করা যাক!</p>
              </div>
            </header>

            <div className="flex flex-1 flex-col gap-3 px-3 py-3">
              <section className={`rounded-2xl border p-3 ${theme.card}`}>
                <div className="mb-3 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-400/10 text-cyan-500">
                    <MessageCircle size={17} />
                  </div>
                  <div>
                    <h2 className={`text-xs font-bold ${theme.text}`}>আমাদের ছোট্ট কিছু নিয়ম</h2>
                    <p className={`text-[9px] ${theme.muted}`}>ভালো আড্ডার জন্য এগুলো মেনে চলো।</p>
                  </div>
                </div>

                {rules.map((rule, index) => (
                  <div
                    key={rule.title}
                    className={`flex gap-3 py-3 ${index !== rules.length - 1 ? "border-b border-slate-500/10" : ""}`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-400/[0.08] text-base">
                      {rule.icon}
                    </span>
                    <div className="min-w-0">
                      <p className={`text-[11px] font-bold ${theme.text}`}>{rule.title}</p>
                      <p className={`mt-1 text-[10px] leading-[1.65] ${theme.muted}`}>{rule.text}</p>
                    </div>
                  </div>
                ))}
              </section>

              <section className="overflow-hidden rounded-2xl border border-amber-400/20 bg-amber-400/[0.055]">
                <div className="flex items-center gap-2 border-b border-amber-400/15 px-3 py-3">
                  <span className="text-lg">⚠️</span>
                  <div>
                    <h2 className="text-xs font-bold text-amber-500">জরুরি সতর্কবার্তা!</h2>
                    <p className="text-[9px] text-amber-600/80">সিরিয়াস বিষয়, তবে একটু মজা করতেই পারো!</p>
                  </div>
                </div>
                <div className="space-y-3 p-3">
                  {funnyWarnings.map((warning, index) => (
                    <div key={index} className="flex gap-2">
                      <span className="mt-0.5 text-[10px] text-amber-500">✦</span>
                      <p className="text-[10px] leading-[1.7] text-slate-300">{warning}</p>
                    </div>
                  ))}
                </div>
                <div className="border-t border-amber-400/15 px-3 py-2.5">
                  <p className="text-[10px] font-medium text-amber-500">{randomWarning}</p>
                </div>
              </section>

              <section className={`rounded-2xl border p-3 ${theme.card}`}>
                <div className="flex items-start gap-2">
                  <Lock size={16} className="mt-0.5 shrink-0 text-cyan-500" />
                  <div>
                    <h3 className={`text-[11px] font-bold ${theme.text}`}>তোমার গোপনীয়তা</h3>
                    <p className={`mt-1 text-[10px] leading-[1.7] ${theme.muted}`}>
                      সাধারণ কথোপকথনের কোনো স্থায়ী chat history রাখা হয় না।
                      তবে রিপোর্ট বা নিরাপত্তা সংক্রান্ত তথ্য কীভাবে ব্যবহৃত হবে,
                      তা আমাদের Privacy Policy-তে দেখো।
                    </p>
                  </div>
                </div>
              </section>

              <button
                type="button"
                onClick={() => setAgreed((value) => !value)}
                className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${agreed ? "border-cyan-400/50 bg-cyan-400/[0.07]" : "border-slate-500/20 bg-transparent"}`}
                aria-pressed={agreed}
              >
                <span className={`mt-0.5 flex h-[19px] w-[19px] shrink-0 items-center justify-center rounded-md border ${agreed ? "border-cyan-400 bg-cyan-400 text-slate-950" : "border-slate-500"}`}>
                  {agreed && <Check size={13} strokeWidth={3} />}
                </span>
                <span className={`text-[10px] leading-[1.8] ${theme.text}`}>
                  আমি উপরের নিয়মগুলো পড়েছি এবং মেনে চলতে সম্মত। আমি{" "}
                  <a href="/terms" onClick={(event) => event.stopPropagation()} className="font-semibold text-cyan-500 underline underline-offset-2">Terms & Conditions</a>
                  {" "}এবং{" "}
                  <a href="/privacy" onClick={(event) => event.stopPropagation()} className="font-semibold text-cyan-500 underline underline-offset-2">Privacy Policy</a>
                  {" "}গ্রহণ করছি।
                </span>
              </button>

              <div className="mt-auto pb-2 pt-2">
                <button
                  type="button"
                  onClick={beginConversation}
                  disabled={!agreed}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-cyan-400 py-3.5 text-xs font-bold text-slate-950 shadow-[0_0_20px_rgba(34,211,238,0.18)] transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none"
                >
                  {agreed ? "চলো, আড্ডা শুরু করি!" : "আগে নিয়মগুলোতে সম্মতি দাও"}
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </>
        )}

        {screen === "chat" && (
          <section className={`swestrangers-chat-layout messenger-shell ${lightMode ? "messenger-light" : "messenger-dark"}`}>
          <>
            <header className={`messenger-header relative z-20 flex h-[76px] shrink-0 items-center justify-between border-b px-4 backdrop-blur-2xl ${theme.header}`} >
              <div className="flex min-w-0 items-center gap-3">
                <CampusMark size="small" />
                <div className="min-w-0">
                  <p className={`truncate text-sm font-bold ${theme.text}`}>
                    {matched ? "Stranger" : status === "Stranger connection lost. Waiting for reconnection..." ? "Stranger reconnecting..." : "Finding a new stranger..."}
                  </p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${connectionColor}`} />
                    <span className={`text-[9px] ${theme.muted}`}>{connectionLabel}</span>
                    {matched && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span className="flex items-center gap-1 text-[9px] text-cyan-400">
                          <Timer size={11} />
                          {formatTime(conversationSeconds)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((value) => !value)}
                  aria-label="Chat options"
                  className={`rounded-full p-2 transition hover:bg-cyan-400/10 hover:text-cyan-400 ${theme.muted}`}
                >
                  <MoreVertical size={19} />
                </button>

                {menuOpen && (
                  <div className="messenger-menu absolute right-0 top-11 z-30 w-48 overflow-hidden rounded-2xl border p-1.5 text-white shadow-2xl">
                    <button
                      type="button"
                      onClick={reportStranger}
                      disabled={!matched}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
                    >
                      <Flag size={14} />
                      Report Stranger
                    </button>
                    <button
                      type="button"
                      onClick={disconnect}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-xs text-rose-300 transition hover:bg-white/5"
                    >
                      <X size={14} />
                      Leave Chat
                    </button>
                  </div>
                )}
              </div>
            </header>

            <div
              ref={messagesContainerRef}
              className="messenger-timeline flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-5"
              onScroll={(event) => {
                const element = event.currentTarget;
                const distanceFromBottom =
                  element.scrollHeight - element.clientHeight - element.scrollTop;
                isNearBottomRef.current = distanceFromBottom <= 144;
              }}
              aria-live="polite"
              aria-label="Chat messages"
            >
              <div className="messenger-safety mb-5 mx-auto w-full max-w-2xl rounded-2xl border p-3.5 text-center text-[11px] leading-[1.7]">
                <span className="font-semibold text-cyan-400">Quick reminder:</span>{" "}
                Never share your phone number, password, OTP, or home address.
                Stay anonymous!
              </div>

              {connection === "disconnected" && status === "Unable to reconnect. Please try again." && (
                <button
                  type="button"
                  onClick={retryConnection}
                  className="mb-3 self-center rounded-full border border-cyan-400/25 bg-cyan-400/[0.08] px-4 py-2 text-[10px] font-bold text-cyan-400 transition hover:bg-cyan-400/15"
                >
                  Retry connection
                </button>
              )}

              {ticTacToe && ticTacToeVisible && (
                <TicTacToeBoard
                  game={ticTacToe}
                  onMove={makeTicTacToeMove}
                  onRematch={requestTicTacToeRematch}
                  onClose={closeTicTacToe}
                />
              )}

              {ticTacToe && !ticTacToeVisible && (
                <button
                  type="button"
                  onClick={() => setTicTacToeVisible(true)}
                  className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.07] py-3 text-[10px] font-bold text-cyan-300"
                >
                  <Gamepad2 size={14} />
                  Reopen Tic-Tac-Toe
                </button>
              )}

              {ticTacToePending && (
                <div className="mb-3 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.06] p-4 text-center">
                  <div className="mx-auto mb-2 h-5 w-5 animate-spin rounded-full border-2 border-cyan-400/20 border-t-cyan-400" />
                  <p className="text-[11px] font-bold text-cyan-300">
                    Starting Tic-Tac-Toe...
                  </p>
                  <p className="mt-1 text-[9px] text-slate-500">
                    Waiting for the shared game board.
                  </p>
                </div>
              )}

              {messages.length === 0 && !ticTacToe && (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <CampusMark />
                  <p className={`mt-5 text-sm font-semibold ${theme.text}`}>
                    {matched ? "Say hello!" : "Finding a new stranger..."}
                  </p>
                  <p className={`mt-2 max-w-[250px] text-[10px] leading-5 ${theme.muted}`}>
                    {matched
                      ? "Your conversation starts right here."
                      : "We'll connect you as soon as another visitor is available."}
                  </p>
                  {!matched && (
                    <div className="mt-5 flex items-center gap-2 rounded-full bg-cyan-400/[0.08] px-3 py-2 text-[10px] text-cyan-400">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
                      Searching for a stranger...
                    </div>
                  )}
                </div>
              )}

              <div className="messenger-message-list mx-auto flex w-full max-w-3xl flex-col gap-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    data-incoming-message-id={message.type === "incoming" && message.conversationId === conversationIdRef.current ? message.id : undefined}
                    className={`messenger-message-row flex w-full min-w-0 animate-[messageIn_0.22s_ease-out] ${message.type === "outgoing" ? "justify-end" : message.type === "system" ? "justify-center" : "justify-start"}`} 
                  >
                    {message.type === "system" ? (
                      <div className="my-1 max-w-[90%] rounded-full border border-slate-500/10 bg-slate-500/[0.07] px-3 py-2 text-center text-[9px] leading-5 text-slate-400">
                        {message.text}
                      </div>
                    ) : message.type === "game" ? (
                      <div className={`w-[92%] rounded-2xl border p-3 ${message.direction === "outgoing" ? "border-cyan-400/20 bg-cyan-400/[0.07]" : "border-indigo-400/20 bg-indigo-400/[0.07]"}`}>
                        <div className="mb-2 flex items-center gap-2">
                          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-400">
                            <Gamepad2 size={17} />
                          </div>
                          <div>
                            <p className="text-[11px] font-bold text-cyan-400">
                              {message.game === "would-you-rather"
                                ? "Would You Rather"
                                : message.game === "guess-language"
                                  ? "Guess the Programming Language"
                                  : "Two Truths and a Lie"}
                            </p>
                            <p className="text-[9px] text-slate-500">
                              {message.direction === "outgoing" ? "You sent a game invitation" : "Stranger invited you"}
                            </p>
                          </div>
                        </div>

                        <p className="text-[11px] leading-5 text-slate-200">{message.prompt}</p>

                        {message.options?.length > 0 && (
                          <div className="mt-3 grid grid-cols-1 gap-2">
                            {message.options.map((option) => (
                              <button
                                key={option}
                                type="button"
                                disabled={!matched || Boolean(message.yourAnswer) || message.direction === "outgoing"}
                                onClick={() => answerGame(message, option)}
                                className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.07] px-3 py-2 text-left text-[10px] font-semibold text-cyan-300 transition hover:border-cyan-400/60 hover:bg-cyan-400/15 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {option}
                              </button>
                            ))}
                          </div>
                        )}

                        {message.game === "two-truths" && message.direction === "incoming" && (
                          <button
                            type="button"
                            disabled={!matched || Boolean(message.yourAnswer)}
                            onClick={() => answerGame(message, "")}
                            className="mt-3 w-full rounded-xl bg-cyan-400 px-3 py-2.5 text-[10px] font-bold text-slate-950 disabled:opacity-40"
                          >
                            Send my three statements
                          </button>
                        )}

                        {message.yourAnswer && (
                          <p className="mt-3 rounded-lg bg-emerald-400/10 p-2 text-[10px] text-emerald-300">
                            Your answer: {message.yourAnswer}
                          </p>
                        )}

                        {message.strangerAnswer && (
                          <p className="mt-2 rounded-lg bg-indigo-400/10 p-2 text-[10px] text-indigo-200">
                            Stranger's answer: {message.strangerAnswer}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className={`messenger-bubble-group min-w-0 max-w-[min(82%,560px)] ${message.type === "outgoing" ? "items-end" : "items-start"}`}>
                        {message.type === "incoming" && <div className="messenger-avatar mb-1.5 ml-1 flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-bold">S</div>}
                        <div
                          onPointerDown={() => handleReactionPointerDown(message.id)}
                          onPointerUp={() => handleReactionPointerUp(message.id)}
                          onPointerLeave={handleReactionPointerCancel}
                          onPointerCancel={handleReactionPointerCancel}
                          onContextMenu={(event) => event.preventDefault()}
                          onClick={() => {
                            if (longPressTriggeredRef.current) {
                              longPressTriggeredRef.current = false;
                            }
                          }}
                          className={`messenger-bubble cursor-pointer select-none break-words rounded-[22px] px-4 py-3 text-[13px] leading-[1.65] shadow-lg transition-colors ${
                            message.type === "outgoing"
                              ? "messenger-bubble-out rounded-br-[7px] bg-gradient-to-br from-[#1687F8] to-[#0878E8] text-white"
                              : "messenger-bubble-in rounded-bl-[7px] border text-slate-100"
                          }`}
                          style={{ touchAction: "pan-y" }}
                        >
                          {message.text}
                        </div>

                        {message.type === "outgoing" ? (
                          <p className="mt-1 flex items-center justify-end gap-1.5 text-[9px] text-slate-500">
                            {message.at ? formatMessageTime(message.at) : ""}
                            {message.status && <span>·</span>}
                            {message.status === "sending"
                              ? "Sending..."
                              : message.status === "sent"
                                ? "Sent"
                                : message.status === "seen"
                                  ? "Seen"
                                  : message.status === "failed"
                                    ? "Not sent"
                                    : null}
                          </p>
                        ) : message.type === "incoming" && message.at ? (
                          <p className="mt-1 text-[9px] text-slate-500">
                            {formatMessageTime(message.at)}
                          </p>
                        ) : null}

                        <div className={`mt-1 flex flex-wrap items-center gap-1 ${message.type === "outgoing" ? "justify-end" : "justify-start"}`}>
                          {Object.entries(message.reactions || {}).map(([emoji, count]) => (
                            <span
                              key={emoji}
                              className="animate-[reactionPop_0.2s_ease-out] rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] text-slate-200"
                            >
                              {emoji} {count}
                            </span>
                          ))}
                        </div>

                        {activeReactionMessageId === message.id && matched && (
                          <div className={`mt-2 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-[#11191E] p-1 shadow-xl animate-[reactionPop_0.16s_ease-out] ${message.type === "outgoing" ? "ml-auto" : ""}`}>
                            {REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                title={`React ${emoji}`}
                                onClick={() => reactToMessage(message.id, emoji)}
                                className="rounded-full px-1.5 py-1 text-base transition hover:scale-125 hover:bg-white/10"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {partnerTyping && matched && (
                <div className="mt-3 flex w-full items-end gap-2 animate-[messageIn_0.2s_ease-out]" role="status" aria-label="Stranger is typing">
                  <div className="mb-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-cyan-400/20 bg-cyan-400/10 text-[10px] font-bold text-cyan-300">
                    S
                  </div>
                  <div className="flex items-center gap-1.5 rounded-[20px] rounded-bl-md border border-white/[0.07] bg-[#1A242B] px-4 py-3 shadow-sm">
                    <span className="h-2 w-2 animate-[typingDot_1s_ease-in-out_infinite] rounded-full bg-slate-300" />
                    <span className="h-2 w-2 animate-[typingDot_1s_ease-in-out_0.15s_infinite] rounded-full bg-slate-300" />
                    <span className="h-2 w-2 animate-[typingDot_1s_ease-in-out_0.3s_infinite] rounded-full bg-slate-300" />
                  </div>
                  <span className="mb-1 text-[9px] text-slate-500">typing</span>
                </div>
              )}

            </div>

            <footer className={`messenger-composer relative z-20 shrink-0 border-t px-4 pb-3 pt-3 backdrop-blur-2xl ${theme.footer}`}>
              <div className="mb-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGamesOpen((value) => !value);
                    setIcebreakersOpen(false);
                  }}
                  disabled={!matched}
                  className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-xl border px-3 text-[10px] font-bold transition ${gamesOpen ? "border-cyan-400 bg-cyan-400/15 text-cyan-400" : "border-cyan-400/20 bg-cyan-400/[0.07] text-cyan-500 hover:bg-cyan-400/15"} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  <Gamepad2 size={15} />
                  Games
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIcebreakersOpen((value) => !value);
                    setGamesOpen(false);
                  }}
                  disabled={!matched}
                  className="flex h-9 flex-1 items-center justify-center gap-2 rounded-xl border border-indigo-400/20 bg-indigo-400/[0.07] px-3 text-[10px] font-bold text-indigo-300 transition hover:bg-indigo-400/15 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Sparkles size={14} />
                  Icebreaker
                </button>
              </div>

              {gamesOpen && (
                <div className="mb-3 rounded-2xl border border-cyan-400/20 bg-[#11191E] p-3 text-white shadow-xl">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-cyan-400">Quick Chat Games</p>
                      <p className="mt-1 text-[9px] text-slate-500">Invite your stranger to play.</p>
                    </div>
                    <button type="button" onClick={() => setGamesOpen(false)} aria-label="Close games" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white">
                      <X size={15} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      disabled={Boolean(ticTacToe) || ticTacToePending}
                      onClick={startTicTacToe}
                      className="flex items-center gap-3 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.09] p-3 text-left transition hover:border-cyan-400/60 hover:bg-cyan-400/[0.14] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/15 text-xl">
                        ❎
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-bold text-cyan-300">
                          Tic-Tac-Toe
                        </span>
                        <span className="mt-1 block text-[9px] text-slate-400">
                          Live 1v1 · Shared 3×3 board
                        </span>
                      </span>
                      <ArrowRight size={15} className="text-cyan-300" />
                    </button>

                    {[
                      { id: "would-you-rather", emoji: "🤔", title: "Would You Rather", description: "Pick between two funny choices." },
                      { id: "two-truths", emoji: "🕵️", title: "Two Truths and a Lie", description: "Share three statements and guess the lie." },
                      { id: "guess-language", emoji: "💻", title: "Guess the Programming Language", description: "Read a clue and choose the language." },
                    ].map((game) => (
                      <button
                        key={game.id}
                        type="button"
                        onClick={() => inviteGame(game.id)}
                        className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.035] p-3 text-left transition hover:border-cyan-400/40 hover:bg-cyan-400/[0.06]"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/10 text-lg">{game.emoji}</span>
                        <span>
                          <span className="block text-[11px] font-bold">{game.title}</span>
                          <span className="mt-1 block text-[9px] text-slate-500">{game.description}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {icebreakersOpen && (
                <div className="mb-3 rounded-2xl border border-indigo-400/20 bg-[#11191E] p-3 text-white shadow-xl">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-bold text-indigo-300">Conversation Icebreakers</p>
                    <button type="button" onClick={() => setIcebreakersOpen(false)} aria-label="Close icebreakers" className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white">
                      <X size={15} />
                    </button>
                  </div>
                  <p className="text-[10px] leading-5 text-slate-400">Get a random question to start a conversation.</p>
                  <button type="button" onClick={useIcebreaker} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-400 px-3 py-2.5 text-[10px] font-bold text-slate-950 transition hover:bg-indigo-300">
                    <Sparkles size={14} />
                    Give me a question
                  </button>
                </div>
              )}

              <form onSubmit={sendMessage} className="messenger-compose-form mx-auto flex w-full max-w-3xl items-center gap-2.5">
                <button
                  type="button"
                  onClick={nextStranger}
                  disabled={connection !== "connected"}
                  className="messenger-next flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight size={14} />
                  Next
                </button>

                <input
                  ref={draftRef}
                  value={draft}
                  onChange={(event) => handleDraftChange(event.target.value)}
                  maxLength={1200}
                  disabled={!matched}
                  placeholder={matched ? "Type a message..." : "Waiting for a stranger..."}
                  className={`messenger-input h-12 min-w-0 flex-1 rounded-full border px-5 text-[13px] outline-none transition placeholder:text-slate-500 focus:border-[#1687F8]/70 focus:ring-4 focus:ring-[#1687F8]/10 disabled:opacity-50 ${lightMode ? "border-slate-200 bg-white text-slate-900" : "border-white/[0.08] bg-[#17232D] text-white"}`} 
                />

                <button
                  type="submit"
                  disabled={!matched || !draft.trim()}
                  aria-label="Send message"
                  className="messenger-send flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1687F8] to-[#0868D7] text-white shadow-[0_6px_18px_rgba(22,135,248,0.28)] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:shadow-none"
                >
                  <Send size={17} />
                </button>
              </form>

              <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[9px] text-slate-500">
                <Wifi size={11} />
                Be kind. Stay anonymous. Have a good conversation.
              </p>
            </footer>
          </>
          </section>
        )}
      </div>

      <style jsx global>{`
        .messenger-shell {
          --messenger-panel: #101a24;
          --messenger-line: rgba(148, 163, 184, .13);
          background: #0b141d !important;
          height: 100vh;
          height: 100dvh;
          min-height: 0;
          max-height: 100dvh;
          overflow: hidden;
        }
        .messenger-timeline {
          flex: 1 1 0%;
          min-height: 0;
          min-width: 0;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior-y: contain;
          -webkit-overflow-scrolling: touch;
          touch-action: pan-y;
          scroll-behavior: auto;
          scrollbar-width: thin;
          overflow-anchor: auto;
          scrollbar-gutter: stable;
          contain: layout style;
        }
        .messenger-timeline > * {
          min-width: 0;
        }
        .messenger-message-list {
          width: 100%;
          min-width: 0;
        }
        .messenger-message-row,
        .messenger-bubble-group,
        .messenger-bubble {
          min-width: 0;
          overflow-wrap: anywhere;
          contain: layout paint style;
          content-visibility: auto;
          contain-intrinsic-size: auto 88px;
        }
        .messenger-composer {
          flex: 0 0 auto;
          padding-bottom: max(.75rem, env(safe-area-inset-bottom, 0px));
        }
        @media (max-width: 767px) {
          .messenger-shell {
            height: 100vh;
            height: 100dvh;
            max-height: 100dvh;
            overscroll-behavior: none;
          }
          .messenger-timeline {
            padding-top: .85rem !important;
            padding-bottom: .85rem !important;
            -webkit-overflow-scrolling: touch;
            overscroll-behavior-y: contain;
            scrollbar-width: none;
          }
          .messenger-timeline::-webkit-scrollbar {
            display: none;
          }
          .messenger-header,
          .messenger-composer {
            -webkit-backdrop-filter: none !important;
            backdrop-filter: none !important;
          }
          .messenger-header {
            padding-top: max(.65rem, env(safe-area-inset-top, 0px));
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .messenger-timeline {
            scroll-behavior: auto !important;
          }
          .messenger-message-row,
          .messenger-send {
            animation: none !important;
            transition: none !important;
          }
        }
        .messenger-shell.messenger-light { background: #eef3f8 !important; }
        .messenger-dark .messenger-header {
          background: linear-gradient(110deg, rgba(13, 27, 39, .98), rgba(13, 22, 33, .96)) !important;
          border-color: rgba(148, 163, 184, .13) !important;
        }
        .messenger-light .messenger-header {
          background: rgba(248, 250, 252, .98) !important;
          border-color: rgba(148, 163, 184, .25) !important;
        }
        .messenger-dark .messenger-timeline {
          background-color: #0b141d;
          background-image: radial-gradient(rgba(148,163,184,.075) .8px, transparent .8px), radial-gradient(ellipse at 50% 0%, rgba(22,135,248,.10), transparent 58%);
          background-size: 22px 22px, 100% 100%;
        }
        .messenger-light .messenger-timeline {
          background-color: #eef3f8;
          background-image: radial-gradient(rgba(71,85,105,.10) .8px, transparent .8px), radial-gradient(ellipse at 50% 0%, rgba(22,135,248,.08), transparent 58%);
          background-size: 22px 22px, 100% 100%;
        }
        .messenger-safety {
          border-color: rgba(34,211,238,.16);
          background: rgba(34,211,238,.055);
          color: #94a3b8;
          box-shadow: 0 8px 28px rgba(0,0,0,.08);
        }
        .messenger-bubble-group { display: flex; flex-direction: column; }
        .messenger-avatar { background: linear-gradient(145deg, #164e63, #1e293b); color: #a5f3fc; border: 1px solid rgba(103,232,249,.2); }
        .messenger-bubble-in { background: linear-gradient(145deg, #1b2a36, #17232d); border-color: rgba(148,163,184,.13); box-shadow: 0 5px 18px rgba(0,0,0,.13); }
        .messenger-bubble-out { box-shadow: 0 7px 22px rgba(22,135,248,.20); }
        .messenger-light .messenger-bubble-in { background: linear-gradient(145deg, #ffffff, #f7f9fc); border-color: #e2e8f0; color: #1e293b; box-shadow: 0 5px 18px rgba(15,23,42,.07); }
        .messenger-light .messenger-avatar { background: linear-gradient(145deg, #dbeafe, #e0f2fe); color: #0369a1; border-color: #bae6fd; }
        .messenger-menu { background: rgba(16,26,36,.97); border-color: rgba(148,163,184,.18); backdrop-filter: blur(18px); }
        .messenger-dark .messenger-composer { background: rgba(11,20,29,.96) !important; border-color: rgba(148,163,184,.13) !important; }
        .messenger-light .messenger-composer { background: rgba(248,250,252,.96) !important; border-color: rgba(148,163,184,.25) !important; }
        .messenger-dark .messenger-next { border-color: rgba(148,163,184,.17); background: rgba(255,255,255,.045); color: #cbd5e1; }
        .messenger-light .messenger-next { border-color: #dbe3ec; background: #fff; color: #475569; }
        .messenger-dark .messenger-input { border-color: rgba(148,163,184,.16); background: #17232d; }
        .messenger-light .messenger-input { border-color: #dbe3ec; background: #fff; }
        .messenger-send { transition: transform .18s ease, filter .18s ease, box-shadow .18s ease; }
        .messenger-send:hover:not(:disabled) { box-shadow: 0 8px 25px rgba(22,135,248,.34); }
        .messenger-timeline::-webkit-scrollbar { width: 6px; }
        .messenger-timeline::-webkit-scrollbar-thumb { background: rgba(148,163,184,.22); border-radius: 99px; }
        @media (max-width: 640px) {
          .messenger-timeline { padding: 1rem .8rem !important; }
          .messenger-bubble-group { max-width: 88%; }
          .messenger-composer { padding-left: .7rem !important; padding-right: .7rem !important; }
          .messenger-compose-form { gap: .45rem; }
          .messenger-next { padding-inline: .7rem; font-size: 10px; }
          .messenger-input { padding-inline: 1rem; font-size: 16px; }
        }
        @media (max-width: 360px) {
          .messenger-next { width: 42px; justify-content: center; padding: 0; font-size: 0; gap: 0; }
          .messenger-next svg { width: 17px; height: 17px; }
        }
        @keyframes messageIn {
          from {
            opacity: 0;
            transform: translateY(7px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes typingDot {
          0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
          30% { transform: translateY(-5px); opacity: 1; }
        }

        @keyframes markIn {
          from {
            opacity: 0;
            transform: scale(0.35) rotate(-15deg);
          }
          to {
            opacity: 1;
            transform: scale(1) rotate(0);
          }
        }

        @keyframes reactionPop {
          from {
            opacity: 0;
            transform: scale(0.7) translateY(4px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </main>
  );
}
