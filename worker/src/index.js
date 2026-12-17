const ALLOWED_DEPARTMENTS = new Set(["swe", "other"]);
const ALLOWED_REACTIONS = new Set(["😂", "❤️", "🔥", "👍", "😮", "😭"]);

const MAX_MESSAGE_LENGTH = 1200;
const MAX_REPORT_LENGTH = 500;
const MAX_GAME_ANSWER_LENGTH = 1000;
const MAX_ID_LENGTH = 150;

const RESUME_GRACE_PERIOD = 30_000;
const RESUME_STORAGE_KEY = "resumeSessions";

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function packet(event, data = {}) {
  return JSON.stringify({ event, data });
}

function safeSend(socket, event, data = {}) {
  try {
    socket.send(packet(event, data));
    return true;
  } catch {
    return false;
  }
}

function getAttachment(socket) {
  try {
    return socket.deserializeAttachment() || {};
  } catch {
    return {};
  }
}

function setAttachment(socket, data) {
  try {
    socket.serializeAttachment(data);
  } catch {
    // Socket may already be closed.
  }
}

function makeTicGame(gameId, xPlayer, oPlayer) {
  return {
    gameId,
    board: Array(9).fill(null),
    xPlayer,
    oPlayer,
    turn: "X",
    status: "playing",
    winner: null,
    rematchVotes: [],
  };
}

function getTicWinner(board) {
  const winningLines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [0, 4, 8],
    [1, 4, 7],
    [2, 5, 8],
    [2, 4, 6],
  ];

  for (const [a, b, c] of winningLines) {
    if (
      board[a] !== null &&
      board[a] === board[b] &&
      board[b] === board[c]
    ) {
      return board[a];
    }
  }

  return null;
}

function validId(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_ID_LENGTH
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname !== "/ws") {
      return jsonResponse({ error: "Not found" }, 404);
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return jsonResponse(
        { error: "WebSocket upgrade required" },
        426
      );
    }

    const mode = url.searchParams.get("mode");
    const visitorId = url.searchParams.get("visitorId");
    const department = url.searchParams.get("department") || "swe";

    if (!["chat", "presence"].includes(mode)) {
      return jsonResponse({ error: "Invalid connection mode" }, 400);
    }

    if (
      !visitorId ||
      visitorId.length > 100 ||
      !/^[a-zA-Z0-9_-]+$/.test(visitorId)
    ) {
      return jsonResponse({ error: "Invalid visitor ID" }, 400);
    }

    if (
      mode === "chat" &&
      !ALLOWED_DEPARTMENTS.has(department)
    ) {
      return jsonResponse({ error: "Invalid department" }, 400);
    }

    const id = env.MATCHMAKER.idFromName(
      "swe-strangers-global-room"
    );

    const room = env.MATCHMAKER.get(id);

    return room.fetch(request);
  },
};

export class Matchmaker {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  // --------------------------------------------------
  // SOCKET HELPERS
  // --------------------------------------------------

  getSockets() {
    return this.state.getWebSockets();
  }

  getInfo(socket) {
    return getAttachment(socket);
  }

  update(socket, changes) {
    const current = this.getInfo(socket);

    setAttachment(socket, {
      ...current,
      ...changes,
    });
  }

  send(socket, event, data = {}) {
    return safeSend(socket, event, data);
  }

  findSocket(visitorId, mode = "chat") {
    return this.getSockets().find((socket) => {
      const info = this.getInfo(socket);

      return (
        info.visitorId === visitorId &&
        info.mode === mode &&
        info.status !== "closed"
      );
    });
  }

  getPartner(socket) {
    const info = this.getInfo(socket);

    if (!info.partnerId) return null;

    const partner = this.findSocket(info.partnerId, "chat");

    if (!partner) return null;

    const partnerInfo = this.getInfo(partner);

    if (
      partnerInfo.status !== "matched" ||
      partnerInfo.partnerId !== info.visitorId ||
      (info.conversationId && partnerInfo.conversationId !== info.conversationId)
    ) {
      return null;
    }

    return partner;
  }

  // --------------------------------------------------
  // RECONNECTION STORAGE
  // --------------------------------------------------

  async getResumeSessions() {
    return (
      (await this.state.storage.get(RESUME_STORAGE_KEY)) || {}
    );
  }

  async saveResumeSession(visitorId, session) {
    const sessions = await this.getResumeSessions();

    sessions[visitorId] = session;

    await this.state.storage.put(
      RESUME_STORAGE_KEY,
      sessions
    );

    await this.scheduleResumeAlarm();
  }

  async removeResumeSession(visitorId) {
    const sessions = await this.getResumeSessions();

    delete sessions[visitorId];

    await this.state.storage.put(
      RESUME_STORAGE_KEY,
      sessions
    );

    await this.scheduleResumeAlarm();
  }

  async removeResumeSessionsFor(visitorId) {
    const sessions = await this.getResumeSessions();

    for (const [key, session] of Object.entries(sessions)) {
      if (
        key === visitorId ||
        session.partnerId === visitorId
      ) {
        delete sessions[key];
      }
    }

    await this.state.storage.put(
      RESUME_STORAGE_KEY,
      sessions
    );

    await this.scheduleResumeAlarm();
  }

  async scheduleResumeAlarm() {
    const sessions = await this.getResumeSessions();

    const expirations = Object.values(sessions)
      .map((session) => session.expiresAt)
      .filter((time) => Number.isFinite(time));

    if (!expirations.length) {
      await this.state.storage.deleteAlarm();
      return;
    }

    await this.state.storage.setAlarm(
      Math.min(...expirations)
    );
  }

  async tryResume(socket, visitorId, department, resumeToken) {
    const sessions = await this.getResumeSessions();
    const session = sessions[visitorId];

    if (!session) return false;

    if (!Number.isFinite(session.expiresAt) || session.expiresAt <= Date.now() || session.department !== department) {
      delete sessions[visitorId];

      await this.state.storage.put(
        RESUME_STORAGE_KEY,
        sessions
      );

      await this.scheduleResumeAlarm();

      const expiredPartner = this.findSocket(session.partnerId, "chat");
      if (expiredPartner) {
        const expiredPartnerInfo = this.getInfo(expiredPartner);
        if (
          expiredPartnerInfo.status === "partner-away" &&
          expiredPartnerInfo.partnerId === visitorId
        ) {
          this.update(expiredPartner, {
            status: "waiting",
            partnerId: null,
            conversationId: null,
            ticGame: null,
            avoidIds: [visitorId],
          });
          this.send(expiredPartner, "match:ended", {
            reason: "reconnect_timeout",
            conversationId: session.conversationId || null,
          });
          this.send(expiredPartner, "queue:waiting", {
            message: "Finding a new stranger...",
          });
        }
      }

      return false;
    }

    if (!resumeToken || session.resumeToken !== resumeToken) {
      delete sessions[visitorId];

      await this.state.storage.put(
        RESUME_STORAGE_KEY,
        sessions
      );

      await this.scheduleResumeAlarm();

      return false;
    }

    const partner = this.findSocket(
      session.partnerId,
      "chat"
    );

    if (!partner) {
      delete sessions[visitorId];

      await this.state.storage.put(
        RESUME_STORAGE_KEY,
        sessions
      );

      await this.scheduleResumeAlarm();

      return false;
    }

    const partnerInfo = this.getInfo(partner);

    if (
      partnerInfo.status !== "partner-away" ||
      partnerInfo.partnerId !== visitorId
    ) {
      delete sessions[visitorId];

      await this.state.storage.put(
        RESUME_STORAGE_KEY,
        sessions
      );

      await this.scheduleResumeAlarm();

      return false;
    }

    // Restore both sides of the existing conversation.
    this.update(socket, {
      status: "matched",
      partnerId: session.partnerId,
      conversationId: session.conversationId || null,
      ticGame: session.ticGame || null,
      avoidIds: [],
      outgoingMessageIds: Array.isArray(session.outgoingMessageIds)
        ? session.outgoingMessageIds.slice(-100)
        : [],
      seenMessageIds: Array.isArray(session.seenMessageIds)
        ? session.seenMessageIds.slice(-100)
        : [],
      resumeToken: session.resumeToken,
    });

    this.update(partner, {
      status: "matched",
      partnerId: visitorId,
      conversationId: session.conversationId || null,
    });

    delete sessions[visitorId];

    await this.state.storage.put(
      RESUME_STORAGE_KEY,
      sessions
    );

    await this.scheduleResumeAlarm();

    this.send(socket, "match:resumed", {
      connected: true,
      resumeToken: session.resumeToken,
      conversationId: session.conversationId || null,
    });

    this.send(partner, "match:resumed", {
      connected: true,
      partnerReconnected: true,
      conversationId: session.conversationId || null,
    });

    // Re-send delivery acknowledgements that may have been missed while this
    // participant was offline. The message IDs are scoped to this resumed pair.
    const resumedInfo = this.getInfo(socket);
    for (const messageId of resumedInfo.outgoingMessageIds || []) {
      this.send(socket, "chat:message:status", {
        messageId,
        status: "sent",
        conversationId: resumedInfo.conversationId,
      });
    }

    for (const messageId of resumedInfo.seenMessageIds || []) {
      this.send(socket, "chat:message:status", {
        messageId,
        status: "seen",
        conversationId: resumedInfo.conversationId,
      });
    }

    // The participant who stayed connected may also have missed an ack just
    // before the reconnecting socket was restored.
    const partnerResumedInfo = this.getInfo(partner);
    for (const messageId of partnerResumedInfo.outgoingMessageIds || []) {
      this.send(partner, "chat:message:status", {
        messageId,
        status: "sent",
        conversationId: partnerResumedInfo.conversationId,
      });
    }
    for (const messageId of partnerResumedInfo.seenMessageIds || []) {
      this.send(partner, "chat:message:status", {
        messageId,
        status: "seen",
        conversationId: partnerResumedInfo.conversationId,
      });
    }

    return true;
  }

  async alarm() {
    const sessions = await this.getResumeSessions();
    const now = Date.now();

    let changed = false;

    for (const [visitorId, session] of Object.entries(sessions)) {
      if (session.expiresAt > now) continue;

      delete sessions[visitorId];
      changed = true;

      const partner = this.findSocket(
        session.partnerId,
        "chat"
      );

      if (!partner) continue;

      const partnerInfo = this.getInfo(partner);

      if (
        partnerInfo.status !== "partner-away" ||
        partnerInfo.partnerId !== visitorId
      ) {
        continue;
      }

      this.update(partner, {
        status: "waiting",
        partnerId: null,
        conversationId: null,
        ticGame: null,
        avoidIds: [visitorId],
      });

      this.send(partner, "match:ended", {
        reason: "reconnect_timeout",
        conversationId: session.conversationId || null,
      });

      this.send(partner, "queue:waiting", {
        message: "Finding a new stranger...",
      });
    }

    if (changed) {
      await this.state.storage.put(
        RESUME_STORAGE_KEY,
        sessions
      );
    }

    await this.scheduleResumeAlarm();

    this.findMatches();
  }

  // --------------------------------------------------
  // PRESENCE
  // --------------------------------------------------

  getPresenceCount() {
    const ids = new Set();

    for (const socket of this.getSockets()) {
      const info = this.getInfo(socket);

      if (info.mode === "presence" && info.visitorId) {
        ids.add(info.visitorId);
      }
    }

    return ids.size;
  }

  broadcastPresence() {
    const count = this.getPresenceCount();

    for (const socket of this.getSockets()) {
      const info = this.getInfo(socket);

      if (info.mode === "presence") {
        this.send(socket, "presence:count", { count });
      }
    }
  }

  // --------------------------------------------------
  // CONNECTION
  // --------------------------------------------------

  async fetch(request) {
    const url = new URL(request.url);

    const mode = url.searchParams.get("mode");
    const visitorId = url.searchParams.get("visitorId");
    const department = url.searchParams.get("department") || "swe";

    if (
      !visitorId ||
      visitorId.length > 100 ||
      !/^[a-zA-Z0-9_-]+$/.test(visitorId) ||
      !["chat", "presence"].includes(mode)
    ) {
      return jsonResponse({ error: "Invalid connection" }, 400);
    }

    if (
      mode === "chat" &&
      !ALLOWED_DEPARTMENTS.has(department)
    ) {
      return jsonResponse({ error: "Invalid department" }, 400);
    }

    // Prevent multiple active sockets for the same visitor.
    const existing = this.findSocket(visitorId, mode);

    if (existing) {
      return jsonResponse(
        { error: "This visitor is already connected." },
        409
      );
    }

    let pendingResume = null;
    let resumeToken = null;

    if (mode === "chat") {
      const sessions = await this.getResumeSessions();
      pendingResume = sessions[visitorId] || null;
      const suppliedToken = url.searchParams.get("resumeToken");

      if (pendingResume && pendingResume.expiresAt > Date.now()) {
        if (
          !suppliedToken ||
          !pendingResume.resumeToken ||
          suppliedToken !== pendingResume.resumeToken
        ) {
          return jsonResponse({ error: "Invalid or missing resume token." }, 403);
        }

        resumeToken = suppliedToken;
      } else {
        // The browser supplies a cryptographically random token on its first
        // connection, so it can retry even if the initial ready packet is lost.
        resumeToken = validId(suppliedToken)
          ? suppliedToken
          : crypto.randomUUID();
      }
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    this.state.acceptWebSocket(server);

    setAttachment(server, {
      visitorId,
      mode,
      department,
      status: mode === "chat" ? "idle" : "online",
      partnerId: null,
      conversationId: null,
      avoidIds: [],
      ticGame: null,
      outgoingMessageIds: [],
      seenMessageIds: [],
      resumeToken,
      connectedAt: Date.now(),
    });

    if (mode === "presence") {
      this.send(server, "presence:count", {
        count: this.getPresenceCount(),
      });

      this.broadcastPresence();
    } else {
      const resumed = await this.tryResume(
        server,
        visitorId,
        department,
        resumeToken
      );

      if (!resumed) {
        this.send(server, "session:ready", {
          connected: true,
          resumeToken,
        });

        this.enqueue(server);
      }
    }

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  // --------------------------------------------------
  // INCOMING WEBSOCKET EVENTS
  // --------------------------------------------------

  async webSocketMessage(socket, rawMessage) {
    const info = this.getInfo(socket);

    if (!info.visitorId || info.mode !== "chat") return;

    let incoming;

    try {
      incoming = JSON.parse(rawMessage);
    } catch {
      this.send(socket, "error", {
        message: "Invalid message format",
      });
      return;
    }

    const event = incoming?.event;
    const data =
      incoming?.data && typeof incoming.data === "object"
        ? incoming.data
        : {};

    switch (event) {
      case "chat:message":
        this.handleMessage(socket, data);
        break;

      case "chat:typing":
        this.handleTyping(socket, data);
        break;

      case "chat:seen":
        this.handleSeen(socket, data);
        break;

      case "chat:reaction":
        this.handleReaction(socket, data);
        break;

      case "game:invite":
        this.handleGameInvite(socket, data);
        break;

      case "game:answer":
        this.handleGameAnswer(socket, data);
        break;

      case "game:tictactoe:start":
        this.startTicTacToe(socket, data);
        break;

      case "game:tictactoe:move":
        this.moveTicTacToe(socket, data);
        break;

      case "game:tictactoe:rematch":
        this.rematchTicTacToe(socket, data);
        break;

      case "match:next":
        await this.handleNext(socket);
        break;

      case "user:report":
        this.handleReport(socket, data);
        break;

      case "user:leave":
        await this.handleLeave(socket);
        break;

      default:
        this.send(socket, "error", {
          message: "Unknown event",
        });
    }
  }

  async webSocketClose(socket) {
    await this.handleDisconnect(socket);
  }

  async webSocketError(socket) {
    await this.handleDisconnect(socket);
  }

  // --------------------------------------------------
  // RANDOM STRANGER MATCHING
  // --------------------------------------------------

  enqueue(socket, avoidId = null) {
    const info = this.getInfo(socket);

    if (info.mode !== "chat") return;

    const avoidIds = new Set(info.avoidIds || []);

    if (avoidId) {
      avoidIds.add(avoidId);
    }

    this.update(socket, {
      status: "waiting",
      partnerId: null,
      conversationId: null,
      ticGame: null,
      outgoingMessageIds: [],
      seenMessageIds: [],
      avoidIds: [...avoidIds].slice(-10),
    });

    this.send(socket, "queue:waiting", {
      message: "Waiting for a stranger...",
    });

    this.findMatches();
  }

  findMatches() {
    const waiting = this.getSockets().filter((socket) => {
      const info = this.getInfo(socket);

      return (
        info.mode === "chat" &&
        info.status === "waiting"
      );
    });

    const used = new Set();

    for (let i = 0; i < waiting.length; i++) {
      const first = waiting[i];

      if (used.has(first)) continue;

      const firstInfo = this.getInfo(first);

      for (let j = i + 1; j < waiting.length; j++) {
        const second = waiting[j];

        if (used.has(second)) continue;

        const secondInfo = this.getInfo(second);

        if (
          firstInfo.visitorId === secondInfo.visitorId
        ) {
          continue;
        }

        if (
          firstInfo.department !== secondInfo.department
        ) {
          continue;
        }

        if (
          (firstInfo.avoidIds || []).includes(
            secondInfo.visitorId
          )
        ) {
          continue;
        }

        if (
          (secondInfo.avoidIds || []).includes(
            firstInfo.visitorId
          )
        ) {
          continue;
        }

        this.connectPair(first, second);

        used.add(first);
        used.add(second);

        break;
      }
    }
  }

  connectPair(first, second) {
    const firstInfo = this.getInfo(first);
    const secondInfo = this.getInfo(second);
    const conversationId = crypto.randomUUID();

    this.update(first, {
      status: "matched",
      partnerId: secondInfo.visitorId,
      conversationId,
      avoidIds: [],
      ticGame: null,
      outgoingMessageIds: [],
      seenMessageIds: [],
    });

    this.update(second, {
      status: "matched",
      partnerId: firstInfo.visitorId,
      conversationId,
      avoidIds: [],
      ticGame: null,
      outgoingMessageIds: [],
      seenMessageIds: [],
    });

    this.send(first, "match:found", {
      connected: true,
      conversationId,
    });

    this.send(second, "match:found", {
      connected: true,
      conversationId,
    });
  }

  // --------------------------------------------------
  // CHAT MESSAGES AND STATUS
  // --------------------------------------------------

  handleMessage(socket, data) {
    const info = this.getInfo(socket);
    const partner = this.getPartner(socket);

    if (info.status !== "matched" || !partner) {
      this.send(socket, "error", {
        message: "You are not connected to a stranger.",
        messageId: validId(data.messageId) ? data.messageId : undefined,
      });
      return;
    }

    if (
      typeof data.text !== "string" ||
      !data.text.trim() ||
      data.text.length > MAX_MESSAGE_LENGTH
    ) {
      return;
    }

    const messageId = validId(data.messageId)
      ? data.messageId
      : crypto.randomUUID();

    const text = data.text.trim();

    if (data.conversationId && data.conversationId !== info.conversationId) {
      this.send(socket, "error", {
        message: "This conversation has changed. Please send your message again.",
        messageId,
      });
      return;
    }

    // Ignore duplicate submissions with the same ID and replay the known status.
    if ((info.seenMessageIds || []).includes(messageId)) {
      this.send(socket, "chat:message:status", {
        messageId,
        status: "seen",
        conversationId: info.conversationId,
      });
      return;
    }

    if ((info.outgoingMessageIds || []).includes(messageId)) {
      this.send(socket, "chat:message:status", {
        messageId,
        status: "sent",
        conversationId: info.conversationId,
      });
      return;
    }

    // Record the ID before forwarding so an immediate read receipt cannot race
    // ahead of the sender's delivery record.
    const previousIds = info.outgoingMessageIds || [];
    const ids = [...new Set([...previousIds, messageId])].slice(-100);
    this.update(socket, {
      outgoingMessageIds: ids,
    });

    const sent = this.send(partner, "chat:message", {
      messageId,
      text,
      at: Date.now(),
      conversationId: info.conversationId,
    });

    if (!sent) {
      this.update(socket, {
        outgoingMessageIds: previousIds,
      });
      this.send(socket, "error", {
        message: "Message could not be delivered.",
        messageId,
      });
      return;
    }

    this.send(socket, "chat:message:status", {
      messageId,
      status: "sent",
      conversationId: info.conversationId,
    });
  }

  handleSeen(socket, data) {
    const info = this.getInfo(socket);
    const partner = this.getPartner(socket);

    if (
      !partner ||
      !validId(data.messageId) ||
      (data.conversationId && data.conversationId !== info.conversationId)
    ) return;

    const partnerInfo = this.getInfo(partner);
    const messageIds = partnerInfo.outgoingMessageIds || [];

    // Only acknowledge messages actually sent by this partner.
    if (!messageIds.includes(data.messageId)) return;

    const senderInfo = this.getInfo(partner);
    const seenMessageIds = [
      ...(senderInfo.seenMessageIds || []),
      data.messageId,
    ].slice(-100);

    this.update(partner, {
      outgoingMessageIds: messageIds.filter(
        (id) => id !== data.messageId
      ),
      seenMessageIds,
    });

    const receiptSent = this.send(partner, "chat:message:status", {
      messageId: data.messageId,
      status: "seen",
      conversationId: info.conversationId,
    });

    if (!receiptSent) {
      this.update(partner, {
        outgoingMessageIds: [
          ...(senderInfo.outgoingMessageIds || []),
          data.messageId,
        ].slice(-100),
        seenMessageIds: (senderInfo.seenMessageIds || []).filter(
          (id) => id !== data.messageId
        ),
      });
    }
  }

  // --------------------------------------------------
  // LIVE TYPING INDICATOR
  // --------------------------------------------------

  handleTyping(socket, data) {
    const partner = this.getPartner(socket);

    if (!partner) return;
    if (data.conversationId && data.conversationId !== this.getInfo(socket).conversationId) return;

    this.send(partner, "chat:typing", {
      typing: data.typing === true,
      conversationId: this.getInfo(socket).conversationId,
    });
  }

  // --------------------------------------------------
  // MESSAGE REACTIONS
  // --------------------------------------------------

  handleReaction(socket, data) {
    const partner = this.getPartner(socket);

    if (!partner) return;
    if (data.conversationId && data.conversationId !== this.getInfo(socket).conversationId) return;

    if (
      !validId(data.messageId) ||
      !ALLOWED_REACTIONS.has(data.emoji)
    ) {
      return;
    }

    this.send(partner, "chat:reaction", {
      messageId: data.messageId,
      emoji: data.emoji,
      conversationId: this.getInfo(socket).conversationId,
    });
  }

  // --------------------------------------------------
  // EXISTING MINI GAMES
  // --------------------------------------------------

  handleGameInvite(socket, data) {
    const partner = this.getPartner(socket);

    if (!partner) return;

    const allowedGames = [
      "would-you-rather",
      "two-truths",
      "guess-language",
    ];

    if (!allowedGames.includes(data.game)) return;

    if (
      !validId(data.gameId) ||
      typeof data.prompt !== "string" ||
      data.prompt.length > 1000
    ) {
      return;
    }

    const options = Array.isArray(data.options)
      ? data.options
          .filter((item) => typeof item === "string")
          .slice(0, 6)
          .map((item) => item.slice(0, 150))
      : [];

    this.send(partner, "game:invite", {
      gameId: data.gameId,
      game: data.game,
      prompt: data.prompt,
      options,
    });
  }

  handleGameAnswer(socket, data) {
    const partner = this.getPartner(socket);

    if (!partner) return;

    if (
      !validId(data.gameId) ||
      typeof data.answer !== "string" ||
      data.answer.length > MAX_GAME_ANSWER_LENGTH
    ) {
      return;
    }

    this.send(partner, "game:answer", {
      gameId: data.gameId,
      answer: data.answer,
    });
  }

  // --------------------------------------------------
  // TIC-TAC-TOE: SEND SHARED GAME STATE
  // --------------------------------------------------

  sendTicState(first, second, action = "update") {
    const game = this.getInfo(first).ticGame;

    if (!game) return;

    const firstId = this.getInfo(first).visitorId;
    const secondId = this.getInfo(second).visitorId;

    const makePayload = (visitorId) => ({
      action,
      gameId: game.gameId,
      board: game.board,
      turn: game.turn,
      status: game.status,
      winner: game.winner,
      yourSymbol:
        visitorId === game.xPlayer ? "X" : "O",
    });

    this.send(
      first,
      "game:tictactoe",
      makePayload(firstId)
    );

    this.send(
      second,
      "game:tictactoe",
      makePayload(secondId)
    );
  }

  // --------------------------------------------------
  // TIC-TAC-TOE: START GAME
  // --------------------------------------------------

  startTicTacToe(socket, data) {
    const info = this.getInfo(socket);
    const partner = this.getPartner(socket);

    if (
      info.status !== "matched" ||
      !partner
    ) {
      return;
    }

    const partnerInfo = this.getInfo(partner);

    const gameId = validId(data.gameId)
      ? data.gameId
      : crypto.randomUUID();

    const game = makeTicGame(
      gameId,
      info.visitorId,
      partnerInfo.visitorId
    );

    this.update(socket, {
      ticGame: game,
    });

    this.update(partner, {
      ticGame: game,
    });

    this.sendTicState(
      socket,
      partner,
      "started"
    );
  }

  // --------------------------------------------------
  // TIC-TAC-TOE: VALIDATE AND PROCESS MOVE
  // --------------------------------------------------

  moveTicTacToe(socket, data) {
    const info = this.getInfo(socket);
    const partner = this.getPartner(socket);

    if (!partner) return;

    const game = info.ticGame;

    if (
      !game ||
      game.gameId !== data.gameId ||
      game.status !== "playing"
    ) {
      return;
    }

    const symbol =
      game.xPlayer === info.visitorId
        ? "X"
        : game.oPlayer === info.visitorId
          ? "O"
          : null;

    if (!symbol || symbol !== game.turn) {
      return;
    }

    const index = data.index;

    if (
      !Number.isInteger(index) ||
      index < 0 ||
      index > 8 ||
      game.board[index] !== null
    ) {
      return;
    }

    const board = [...game.board];

    board[index] = symbol;

    const winner = getTicWinner(board);
    const draw =
      !winner &&
      board.every((cell) => cell !== null);

    const updatedGame = {
      ...game,
      board,
      turn: symbol === "X" ? "O" : "X",
      status: winner
        ? "won"
        : draw
          ? "draw"
          : "playing",
      winner,
      rematchVotes: [],
    };

    this.update(socket, {
      ticGame: updatedGame,
    });

    this.update(partner, {
      ticGame: updatedGame,
    });

    this.sendTicState(
      socket,
      partner,
      "move"
    );
  }

  // --------------------------------------------------
  // TIC-TAC-TOE: MUTUAL REMATCH
  // --------------------------------------------------

  rematchTicTacToe(socket, data) {
    const info = this.getInfo(socket);
    const partner = this.getPartner(socket);

    if (!partner) return;

    const game = info.ticGame;

    if (
      !game ||
      game.gameId !== data.gameId ||
      game.status === "playing"
    ) {
      return;
    }

    const votes = new Set(game.rematchVotes || []);

    votes.add(info.visitorId);

    if (votes.size < 2) {
      const updatedGame = {
        ...game,
        rematchVotes: [...votes],
      };

      this.update(socket, {
        ticGame: updatedGame,
      });

      this.update(partner, {
        ticGame: updatedGame,
      });

      this.send(socket, "game:tictactoe", {
        action: "rematch-waiting",
        gameId: game.gameId,
      });

      this.send(partner, "game:tictactoe", {
        action: "rematch-requested",
        gameId: game.gameId,
      });

      return;
    }

    const newGame = makeTicGame(
      crypto.randomUUID(),
      game.oPlayer,
      game.xPlayer
    );

    this.update(socket, {
      ticGame: newGame,
    });

    this.update(partner, {
      ticGame: newGame,
    });

    this.sendTicState(
      socket,
      partner,
      "rematch"
    );
  }

  // --------------------------------------------------
  // USER REPORT
  // --------------------------------------------------

  handleReport(socket, data) {
    const info = this.getInfo(socket);

    if (info.status !== "matched") return;

    if (
      typeof data.reason !== "string" ||
      !data.reason.trim() ||
      data.reason.length > MAX_REPORT_LENGTH
    ) {
      return;
    }

    this.send(socket, "report:received", {
      acknowledged: true,
    });
  }

  // --------------------------------------------------
  // NEXT STRANGER
  // --------------------------------------------------

  async handleNext(socket) {
    const info = this.getInfo(socket);

    await this.removeResumeSessionsFor(info.visitorId);

    if (info.status === "waiting") {
      this.send(socket, "queue:waiting", {});
      return;
    }

    const partner = this.getPartner(socket);

    if (!partner) {
      this.enqueue(socket);
      return;
    }

    const partnerInfo = this.getInfo(partner);
    const conversationId = info.conversationId || null;

    this.update(socket, {
      status: "waiting",
      partnerId: null,
      conversationId: null,
      ticGame: null,
      avoidIds: [partnerInfo.visitorId],
    });

    this.update(partner, {
      status: "waiting",
      partnerId: null,
      conversationId: null,
      ticGame: null,
      avoidIds: [info.visitorId],
    });

    this.send(socket, "match:ended", {
      reason: "next_stranger",
      conversationId,
    });

    this.send(partner, "match:ended", {
      reason: "next_stranger",
      conversationId,
    });

    this.send(socket, "queue:waiting", {});
    this.send(partner, "queue:waiting", {});

    this.findMatches();
  }

  // --------------------------------------------------
  // LEAVE CHAT
  // --------------------------------------------------

  async handleLeave(socket) {
    const info = this.getInfo(socket);

    await this.removeResumeSessionsFor(info.visitorId);

    const partner = this.getPartner(socket);
    const conversationId = info.conversationId || null;

    if (partner) {
      this.update(partner, {
        status: "waiting",
        partnerId: null,
        conversationId: null,
        ticGame: null,
        avoidIds: [info.visitorId],
      });

      this.send(partner, "match:ended", {
        reason: "stranger_disconnected",
        conversationId,
      });

      this.enqueue(partner, info.visitorId);
    }

    this.update(socket, {
      status: "closed",
      partnerId: null,
      conversationId: null,
      ticGame: null,
    });

    try {
      socket.close(1000, "Visitor left");
    } catch {
      // Socket may already be closed.
    }
  }

  // --------------------------------------------------
  // DISCONNECT HANDLING
  // --------------------------------------------------

  async handleDisconnect(socket) {
    const info = this.getInfo(socket);

    if (!info.visitorId) return;

    if (info.mode === "presence") {
      this.broadcastPresence();
      return;
    }

    // An intentional leave must not create a resume session.
    if (info.status === "closed") {
      return;
    }

    const partner = this.getPartner(socket);

    if (partner && info.status === "matched") {
      const partnerInfo = this.getInfo(partner);

      // Keep the other person's conversation temporarily reserved.
      this.update(partner, {
        status: "partner-away",
      });

      this.send(partner, "match:partner-away", {
        message: "Stranger connection lost. Waiting for reconnection...",
        gracePeriod: RESUME_GRACE_PERIOD,
        conversationId: info.conversationId || null,
      });

      await this.saveResumeSession(info.visitorId, {
        partnerId: partnerInfo.visitorId,
        department: info.department,
        ticGame: info.ticGame || null,
        conversationId: info.conversationId || null,
        outgoingMessageIds: info.outgoingMessageIds || [],
        seenMessageIds: info.seenMessageIds || [],
        resumeToken: info.resumeToken,
        expiresAt: Date.now() + RESUME_GRACE_PERIOD,
      });
    }

    this.update(socket, {
      status: "closed",
      partnerId: null,
      conversationId: null,
      ticGame: null,
    });

    this.findMatches();
  }
}