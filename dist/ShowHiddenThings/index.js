(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __async = (__this, __arguments, generator) => {
    return new Promise((resolve, reject) => {
      var fulfilled = (value) => {
        try {
          step(generator.next(value));
        } catch (e) {
          reject(e);
        }
      };
      var rejected = (value) => {
        try {
          step(generator.throw(value));
        } catch (e) {
          reject(e);
        }
      };
      var step = (x) => x.done ? resolve(x.value) : Promise.resolve(x.value).then(fulfilled, rejected);
      step((generator = generator.apply(__this, __arguments)).next());
    });
  };

  // src/index.js
  var index_exports = {};
  __export(index_exports, {
    default: () => index_default
  });

  // src/shared.js
  var storage = vendetta.plugin.storage;
  var logger = vendetta.logger;
  var { React, ReactNative } = vendetta.metro.common;
  var metro = vendetta.metro;
  var TAG = "[ShowHiddenThings]";
  var DEFAULTS = {
    // ShowHiddenThings
    showTimeouts: true,
    showInvitesPaused: true,
    showModView: true,
    // ShowTimeoutDuration: 'inline' (next to the name) or 'tooltip' (shown when you long press)
    displayStyle: "inline",
    // 'name': red tag next to the name like Vencord. 'line': a line above the message
    timeoutPosition: "name",
    timeoutFirstMessageOnly: true,
    timeoutShowEndTime: true,
    // ShowHiddenChannels. Off by default, it changes how Discord checks channel access.
    showHiddenChannels: false,
    // 0 all hidden channels, 1 only voice and stage, 2 only voice and stage with people in them
    channelFilter: 0,
    // /modview, /hiddeninfo and /timeouts
    enableCommands: true
  };
  function initStorage() {
    for (const key in DEFAULTS) {
      if (storage[key] === void 0 || storage[key] === null) storage[key] = DEFAULTS[key];
    }
  }
  function findProps(...props) {
    try {
      return metro.findByProps(...props);
    } catch (e) {
      logger.error(`${TAG} findByProps(${props}) failed`, e);
    }
  }
  function findPath(path, exportDefault = false) {
    try {
      return bunny.metro.findByFilePath(path, exportDefault);
    } catch (e) {
      logger.error(`${TAG} findByFilePath(${path}) failed`, e);
    }
  }
  function findName(name, exportDefault = true) {
    try {
      return metro.findByName(name, exportDefault);
    } catch (e) {
      logger.error(`${TAG} findByName(${name}) failed`, e);
    }
  }
  function findStore(name) {
    try {
      return metro.findByStoreName(name);
    } catch (e) {
      logger.error(`${TAG} findByStoreName(${name}) failed`, e);
    }
  }
  var Stores = {
    get UserStore() {
      return findStore("UserStore");
    },
    get ChannelStore() {
      return findStore("ChannelStore");
    },
    get GuildStore() {
      return findStore("GuildStore");
    },
    get GuildRoleStore() {
      return findStore("GuildRoleStore");
    },
    get GuildMemberStore() {
      return findStore("GuildMemberStore");
    },
    get MessageStore() {
      return findStore("MessageStore");
    },
    get SelectedGuildStore() {
      return findStore("SelectedGuildStore");
    },
    get SelectedChannelStore() {
      return findStore("SelectedChannelStore");
    },
    get ThemeStore() {
      return findStore("ThemeStore");
    },
    get VoiceStateStore() {
      return findStore("VoiceStateStore");
    }
  };
  var unpatches = [];
  function addUnpatch(...fns) {
    for (const fn of fns) if (typeof fn === "function") unpatches.push(fn);
  }
  function unpatchAll() {
    while (unpatches.length) {
      try {
        unpatches.pop()();
      } catch (e) {
        logger.error(`${TAG} unpatch failed`, e);
      }
    }
  }
  function safely(name, fn) {
    try {
      fn();
      logger.log(`${TAG} ${name}: ok`);
      return true;
    } catch (e) {
      logger.error(`${TAG} ${name}: failed`, e);
      return false;
    }
  }
  var DISCORD_EPOCH = 14200704e5;
  function snowflakeTime(id) {
    try {
      return Number(BigInt(id) >> BigInt(22)) + DISCORD_EPOCH;
    } catch (e) {
      return 0;
    }
  }
  function toMs(value) {
    if (value == null || value === "") return NaN;
    if (typeof value === "number") return value;
    if (typeof value.valueOf === "function" && typeof value.valueOf() === "number") return value.valueOf();
    return Date.parse(String(value));
  }
  function formatDuration(ms) {
    let s = Math.max(1, Math.round(ms / 1e3));
    const parts = [];
    for (const [unit, size] of [["y", 31536e3], ["d", 86400], ["h", 3600], ["m", 60], ["s", 1]]) {
      if (s >= size || unit === "s" && !parts.length) {
        parts.push(`${Math.floor(s / size)}${unit}`);
        s %= size;
      }
      if (parts.length === 2) break;
    }
    return parts.join(" ");
  }
  var pad = (n) => String(n).padStart(2, "0");
  function formatClock(ms, now = Date.now()) {
    const d = new Date(ms);
    const h = d.getHours();
    const time = `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? "AM" : "PM"}`;
    if (new Date(now).toDateString() === d.toDateString()) return time;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${d.getDate()} ${months[d.getMonth()]}, ${time}`;
  }
  function formatTimeout(ms) {
    let total = Math.max(1, Math.ceil(ms / 1e3));
    const units = [
      [Math.floor(total / 86400), "d"],
      [Math.floor(total / 3600) % 24, "h"],
      [Math.floor(total / 60) % 60, "m"],
      [total % 60, "s"]
    ];
    while (units.length > 1 && units[0][0] === 0) units.shift();
    return units.map(([v, u]) => `${String(v).padStart(2, "0")}${u}`).join(" ");
  }
  var ts = (ms, style = "f") => `<t:${Math.floor(ms / 1e3)}:${style}>`;
  function timeoutEnd(member, now = Date.now()) {
    const until = toMs(member == null ? void 0 : member.communicationDisabledUntil);
    return until > now ? until : 0;
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function localDate(ms, style, now = Date.now()) {
    const d = new Date(ms);
    if (style === "R") {
      const diff = ms - now;
      return diff > 0 ? `in ${formatDuration(diff)}` : `${formatDuration(-diff)} ago`;
    }
    const day = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    if (style === "D") return day;
    const h = d.getHours();
    return `${day}, ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? "AM" : "PM"}`;
  }

  // src/info.js
  var MEMBER_FLAGS = [
    [1 << 0, "Rejoined the server"],
    [1 << 1, "Completed onboarding"],
    [1 << 2, "Bypasses verification"],
    [1 << 3, "Started onboarding"],
    [1 << 4, "Guest (temporary voice invite)"],
    [1 << 7, "Quarantined by AutoMod (username or bio)"],
    [1 << 10, "Quarantined by AutoMod (server tag)"]
  ];
  var VERIFICATION = ["None", "Low", "Medium", "High", "Highest"];
  var CONTENT_FILTER = ["Off", "Members without roles", "All members"];
  var NSFW_LEVEL = ["Default", "Explicit", "Safe", "Age restricted"];
  var NOTIFICATIONS = ["All messages", "Only mentions"];
  var yesNo = (v) => v ? "Yes" : "No";
  function hasFeature(guild, name) {
    const f = guild == null ? void 0 : guild.features;
    if (!f) return false;
    return typeof f.has === "function" ? f.has(name) : Array.from(f).includes(name);
  }
  function incident(guild, snake) {
    var _a, _b;
    const data = (_a = guild == null ? void 0 : guild.incidentsData) != null ? _a : guild == null ? void 0 : guild.incidents_data;
    if (!data) return NaN;
    const camel = snake.replace(/_(\w)/g, (_, c) => c.toUpperCase());
    return toMs((_b = data[snake]) != null ? _b : data[camel]);
  }
  function getRole(guildId, roleId) {
    var _a, _b, _c, _d, _e, _f;
    if (!roleId) return void 0;
    return (_f = (_b = (_a = Stores.GuildRoleStore) == null ? void 0 : _a.getRole) == null ? void 0 : _b.call(_a, guildId, roleId)) != null ? _f : (_e = (_d = (_c = Stores.GuildStore) == null ? void 0 : _c.getGuild(guildId)) == null ? void 0 : _d.roles) == null ? void 0 : _e[roleId];
  }
  function highestRole(guildId, member) {
    var _a;
    if (member.highestRoleId) return getRole(guildId, member.highestRoleId);
    let best;
    for (const id of (_a = member.roles) != null ? _a : []) {
      const role = getRole(guildId, id);
      if (role && (!best || role.position > best.position)) best = role;
    }
    return best;
  }
  var clean = (rows) => rows.filter((r) => r && r[1] !== void 0 && r[1] !== null && r[1] !== "");
  function displayName(userId) {
    var _a;
    const user = (_a = Stores.UserStore) == null ? void 0 : _a.getUser(userId);
    return { name: (user == null ? void 0 : user.globalName) || (user == null ? void 0 : user.username) || userId, username: user == null ? void 0 : user.username };
  }
  function memberInfo(guildId, userId, date3, now = Date.now()) {
    var _a, _b, _c, _d;
    const member = (_a = Stores.GuildMemberStore) == null ? void 0 : _a.getMember(guildId, userId);
    if (!member) return null;
    const created = snowflakeTime(userId);
    const joined = toMs(member.joinedAt);
    const boosting = toMs(member.premiumSince);
    const dmFlagged = toMs((_b = member.unusualDMActivityUntil) != null ? _b : member.unusual_dm_activity_until);
    const role = highestRole(guildId, member);
    const roleCount = (_d = (_c = member.roles) == null ? void 0 : _c.length) != null ? _d : 0;
    const flags = MEMBER_FLAGS.filter(([bit]) => {
      var _a2;
      return ((_a2 = member.flags) != null ? _a2 : 0) & bit;
    }).map(([, label]) => label);
    return clean([
      ["User ID", userId],
      ["Account created", `${date3(created, "D")} (${date3(created, "R")})`],
      ["Joined server", joined ? `${date3(joined, "D")} (${date3(joined, "R")})` : "Unknown"],
      ["Nickname", member.nick],
      ["Highest role", role ? `${role.name} (${roleCount} total)` : `None (${roleCount} total)`],
      ["Boosting since", boosting ? date3(boosting, "D") : null],
      ["Pending membership screening", member.isPending ? "Yes" : null],
      ["Flagged for unusual DM activity", dmFlagged > now ? `Until ${date3(dmFlagged, "f")}` : null],
      ["Flags", flags.length ? flags.join(", ") : null]
    ]);
  }
  function invitesPausedUntil(guild, now = Date.now()) {
    const until = incident(guild, "invites_disabled_until");
    if (until > now) return until;
    return hasFeature(guild, "INVITES_DISABLED") ? Infinity : 0;
  }
  function serverInfo(guildId, date3, now = Date.now()) {
    var _a, _b;
    const guild = (_a = Stores.GuildStore) == null ? void 0 : _a.getGuild(guildId);
    if (!guild) return null;
    const invites = invitesPausedUntil(guild, now);
    const dmsUntil = incident(guild, "dms_disabled_until");
    const raid = incident(guild, "raid_detected_at");
    const dmSpam = incident(guild, "dm_spam_detected_at");
    return clean([
      ["Server ID", guild.id],
      ["Created", date3(snowflakeTime(guild.id), "D")],
      ["Invites paused", invites === Infinity ? "Yes, until a mod turns them back on" : invites ? `Yes, until ${date3(invites, "f")} (${date3(invites, "R")})` : "No"],
      ["DMs paused", dmsUntil > now ? `Yes, until ${date3(dmsUntil, "f")} (${date3(dmsUntil, "R")})` : "No"],
      ["Raid detected", raid ? date3(raid, "R") : null],
      ["DM spam detected", dmSpam ? date3(dmSpam, "R") : null],
      ["Verification level", VERIFICATION[guild.verificationLevel]],
      ["Explicit media filter", CONTENT_FILTER[guild.explicitContentFilter]],
      ["2FA required for mods", guild.mfaLevel == null ? null : yesNo(guild.mfaLevel)],
      ["NSFW level", NSFW_LEVEL[guild.nsfwLevel]],
      ["Default notifications", NOTIFICATIONS[guild.defaultMessageNotifications]],
      ["Community", yesNo(hasFeature(guild, "COMMUNITY"))],
      ["In Server Discovery", yesNo(hasFeature(guild, "DISCOVERABLE"))],
      ["Vanity invite", guild.vanityURLCode ? `discord.gg/${guild.vanityURLCode}` : null],
      ["Boost level", guild.premiumTier == null ? null : `${guild.premiumTier} (${(_b = guild.premiumSubscriberCount) != null ? _b : "?"} boosts)`],
      ["Features", guild.features ? Array.from(guild.features).sort().join(", ").toLowerCase() || null : null]
    ]);
  }
  function timedOutMembers(guildId, now = Date.now()) {
    var _a, _b, _c;
    const members = (_c = (_b = (_a = Stores.GuildMemberStore) == null ? void 0 : _a.getMembers) == null ? void 0 : _b.call(_a, guildId)) != null ? _c : [];
    return members.map((m) => ({ id: m.userId, end: timeoutEnd(m, now) })).filter((m) => m.end).sort((a, b) => a.end - b.end);
  }
  function timeLeft(guildId, userId, now = Date.now()) {
    var _a;
    const end = timeoutEnd((_a = Stores.GuildMemberStore) == null ? void 0 : _a.getMember(guildId, userId), now);
    return end ? { end, text: `${formatTimeout(end - now)} timeout remaining` } : null;
  }

  // src/commands.js
  var OPTION_USER = 6;
  function reply(channelId, content) {
    const messageUtil = findProps("sendBotMessage");
    if (!messageUtil) throw new Error("sendBotMessage not found");
    messageUtil.sendBotMessage(channelId, content);
  }
  var date = (ms, style) => ts(ms, style);
  var quote = (rows) => rows.map(([label, value]) => `> **${label}:** ${value}`);
  function modView(guildId, userId, now = Date.now()) {
    const { name, username } = displayName(userId);
    const rows = memberInfo(guildId, userId, date, now);
    if (!rows) return `**${name}** isn't a member of this server, or Discord hasn't sent their member info yet. Open their profile once and try again.`;
    const left = timeLeft(guildId, userId, now);
    const timeout = left ? `${left.text}, ends ${ts(left.end, "f")} (${ts(left.end, "R")})` : "No";
    rows.splice(rows.findIndex((r) => r[0] === "Joined server") + 1, 0, ["Timed out", timeout]);
    return [`**Mod view: ${name}**${username && username !== name ? ` (@${username})` : ""}`, ...quote(rows)].join("\n");
  }
  function hiddenInfo(guildId, now = Date.now()) {
    var _a;
    const guild = (_a = Stores.GuildStore) == null ? void 0 : _a.getGuild(guildId);
    const rows = serverInfo(guildId, date, now);
    if (!guild || !rows) return "Run this in a server.";
    if (guild.ownerId) rows.splice(2, 0, ["Owner", `<@${guild.ownerId}>`]);
    return [`**Hidden server info: ${guild.name}**`, ...quote(rows)].join("\n");
  }
  function timeoutList(guildId, now = Date.now()) {
    const list = timedOutMembers(guildId, now);
    if (!list.length) return "Nobody here is timed out (out of the members Discord has loaded for you).";
    return [
      `**Timed out members (${list.length})**`,
      ...list.map((m) => `> <@${m.id}>: ${formatTimeout(m.end - now)} timeout remaining, ends ${ts(m.end, "R")}`),
      "-# Only members Discord has loaded for you are listed."
    ].join("\n");
  }
  var guildOf = (ctx) => {
    var _a, _b, _c;
    return (_c = (_a = ctx.guild) == null ? void 0 : _a.id) != null ? _c : (_b = ctx.channel) == null ? void 0 : _b.guild_id;
  };
  function registerCommands() {
    const register = vendetta.commands.registerCommand;
    const shown = () => !!storage.enableCommands;
    const inServer = (ctx, fn) => {
      reply(ctx.channel.id, guildOf(ctx) ? fn(guildOf(ctx)) : "Run this in a server.");
    };
    addUnpatch(
      register({
        name: "modview",
        description: "Show a member's mod view info (timeout, join date, flags)",
        options: [{ name: "user", description: "The member to look at", type: OPTION_USER, required: true }],
        shouldHide: shown,
        execute(args, ctx) {
          var _a;
          const userId = (_a = args.find((a) => a.name === "user")) == null ? void 0 : _a.value;
          inServer(ctx, (g) => modView(g, userId));
        }
      }),
      register({
        name: "hiddeninfo",
        description: "Show hidden server info (invites paused, safety settings)",
        options: [],
        shouldHide: shown,
        execute(_, ctx) {
          inServer(ctx, hiddenInfo);
        }
      }),
      register({
        name: "timeouts",
        description: "List timed out members in this server",
        options: [],
        shouldHide: shown,
        execute(_, ctx) {
          inServer(ctx, timeoutList);
        }
      })
    );
  }

  // src/components.js
  var cache;
  function unwrap(value) {
    var _a, _b, _c;
    const factory = (_c = (_b = (_a = bunny.utils) == null ? void 0 : _a.lazy) == null ? void 0 : _b.getProxyFactory) == null ? void 0 : _c.call(_b, value);
    return factory ? factory() : value;
  }
  function getComponents() {
    if (cache) return cache;
    const all = bunny.metro.common.components;
    const next = {};
    for (const name of [
      "Stack",
      "TableRowGroup",
      "TableSwitchRow",
      "TableRadioGroup",
      "TableRadioRow",
      "TableRowIcon",
      "TableRow",
      "TableRowTrailingText",
      "ActionSheet",
      "ActionSheetRow",
      "Text"
    ]) {
      next[name] = unwrap(all[name]);
    }
    if (next.TableRowGroup) cache = next;
    return next;
  }

  // src/hiddenChannels.jsx
  var SKIPPED_TYPES = [1, 3, 4];
  var PermissionStore;
  var VIEW_CHANNEL;
  var VOICE_TYPES = [2, 13];
  function passesFilter(channel) {
    var _a, _b;
    if (!channel || SKIPPED_TYPES.includes(channel.type)) return false;
    const filter = Number(storage.channelFilter);
    if (!filter) return true;
    if (!VOICE_TYPES.includes(channel.type)) return false;
    if (filter === 1) return true;
    const states = (_b = (_a = Stores.VoiceStateStore) == null ? void 0 : _a.getVoiceStatesForChannel) == null ? void 0 : _b.call(_a, channel.id);
    return !!states && Object.keys(states).length > 0;
  }
  function isHidden(channel) {
    var _a;
    if (typeof channel === "string") channel = (_a = Stores.ChannelStore) == null ? void 0 : _a.getChannel(channel);
    if (!channel || SKIPPED_TYPES.includes(channel.type)) return false;
    channel.__shtRealCheck = true;
    try {
      return !PermissionStore.can(VIEW_CHANNEL, channel);
    } finally {
      delete channel.__shtRealCheck;
    }
  }
  function Row({ label, value }) {
    const { Text } = getComponents();
    return /* @__PURE__ */ React.createElement(Text, { variant: "text-md/normal", color: "text-muted", style: { marginBottom: 10 } }, /* @__PURE__ */ React.createElement(Text, { variant: "text-md/semibold", color: "text-normal" }, label, ": "), value);
  }
  var date2 = (ms) => ms ? localDate(ms, "f") : "Unknown";
  function HiddenChannelScreen({ channel }) {
    const { Text } = getComponents();
    const { View } = ReactNative;
    return /* @__PURE__ */ React.createElement(View, { style: { flex: 1, padding: 24, justifyContent: "center" } }, /* @__PURE__ */ React.createElement(Text, { variant: "heading-xl/bold", style: { marginBottom: 20 } }, "\u{1F512} This channel is hidden"), /* @__PURE__ */ React.createElement(Row, { label: "Name", value: channel.name || "Hidden by Discord" }), /* @__PURE__ */ React.createElement(Row, { label: "Topic", value: channel.topic || "No topic, or hidden by Discord" }), /* @__PURE__ */ React.createElement(Row, { label: "Created", value: date2(snowflakeTime(channel.id)) }), /* @__PURE__ */ React.createElement(Row, { label: "Last message", value: channel.lastMessageId ? date2(snowflakeTime(channel.lastMessageId)) : "None" }), /* @__PURE__ */ React.createElement(Row, { label: "Last pin", value: channel.lastPinTimestamp ? date2(Date.parse(channel.lastPinTimestamp)) : "None" }));
  }
  function patchHiddenChannels() {
    var _a, _b;
    PermissionStore = findProps("getChannelPermissions", "can");
    VIEW_CHANNEL = (_b = (_a = vendetta.metro.common.constants) == null ? void 0 : _a.Permissions) == null ? void 0 : _b.VIEW_CHANNEL;
    if (!PermissionStore) throw new Error("PermissionStore not found");
    if (VIEW_CHANNEL === void 0) throw new Error("Permissions.VIEW_CHANNEL not found");
    const { after, instead } = vendetta.patcher;
    addUnpatch(
      after(
        "can",
        PermissionStore,
        ([permission, channel], allowed) => !allowed && permission === VIEW_CHANNEL && !(channel == null ? void 0 : channel.__shtRealCheck) && passesFilter(channel) ? true : allowed
      )
    );
    const router = findProps("transitionToGuild");
    if (router) {
      addUnpatch(
        instead("transitionToGuild", router, (args, orig) => isHidden(args[1]) ? void 0 : orig(...args))
      );
    }
    const messageActions = findProps("fetchMessages", "sendMessage");
    if (messageActions) {
      addUnpatch(
        instead(
          "fetchMessages",
          messageActions,
          (args, orig) => {
            var _a2, _b2;
            return isHidden((_b2 = (_a2 = args[0]) == null ? void 0 : _a2.channelId) != null ? _b2 : args[0]) ? void 0 : orig(...args);
          }
        )
      );
    }
    const wrapper = findName("MessagesWrapperConnected", false);
    if (wrapper == null ? void 0 : wrapper.default) {
      addUnpatch(
        instead("default", wrapper, (args, orig) => {
          var _a2;
          const channel = (_a2 = args[0]) == null ? void 0 : _a2.channel;
          return channel && isHidden(channel) ? /* @__PURE__ */ React.createElement(HiddenChannelScreen, { channel }) : orig(...args);
        })
      );
    }
  }

  // src/invites.js
  var { getAssetIDByName } = vendetta.ui.assets;
  function invitesPausedText(guild, now = Date.now()) {
    const until = invitesPausedUntil(guild, now);
    if (!until) return null;
    return until === Infinity ? `Invites are paused in ${guild.name}` : `Invites are paused in ${guild.name} until ${localDate(until, "f", now)}`;
  }
  function patchInvitesPaused() {
    const { FluxDispatcher } = vendetta.metro.common;
    if (!(FluxDispatcher == null ? void 0 : FluxDispatcher.subscribe)) throw new Error("FluxDispatcher not found");
    const shown = /* @__PURE__ */ new Set();
    let lastGuild;
    const onSelect = ({ guildId }) => {
      var _a;
      if (!storage.showInvitesPaused || !guildId || guildId === lastGuild) return;
      lastGuild = guildId;
      if (shown.has(guildId)) return;
      const text = invitesPausedText((_a = Stores.GuildStore) == null ? void 0 : _a.getGuild(guildId));
      if (!text) return;
      shown.add(guildId);
      vendetta.ui.toasts.showToast(text, getAssetIDByName("LinkIcon"));
    };
    FluxDispatcher.subscribe("CHANNEL_SELECT", onSelect);
    addUnpatch(() => FluxDispatcher.unsubscribe("CHANNEL_SELECT", onSelect));
  }

  // src/actions.js
  var Permissions = () => {
    var _a, _b;
    return (_b = (_a = vendetta.metro.common.constants) == null ? void 0 : _a.Permissions) != null ? _b : {};
  };
  var PermissionStore2 = () => findProps("getChannelPermissions", "can");
  var TIMEOUT_PRESETS = [
    ["60 seconds", 6e4],
    ["5 minutes", 5 * 6e4],
    ["10 minutes", 10 * 6e4],
    ["1 hour", 36e5],
    ["1 day", 864e5],
    ["1 week", 7 * 864e5]
  ];
  var PERMISSION_NAMES = {
    MODERATE_MEMBERS: "Timeout Members",
    KICK_MEMBERS: "Kick Members",
    BAN_MEMBERS: "Ban Members"
  };
  function topPosition(guildId, userId) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    const member = (_a = Stores.GuildMemberStore) == null ? void 0 : _a.getMember(guildId, userId);
    let top = 0;
    for (const id of (_b = member == null ? void 0 : member.roles) != null ? _b : []) {
      const role = (_h = (_d = (_c = Stores.GuildRoleStore) == null ? void 0 : _c.getRole) == null ? void 0 : _d.call(_c, guildId, id)) != null ? _h : (_g = (_f = (_e = Stores.GuildStore) == null ? void 0 : _e.getGuild(guildId)) == null ? void 0 : _f.roles) == null ? void 0 : _g[id];
      if (role && role.position > top) top = role.position;
    }
    return top;
  }
  function blockedReason(guildId, userId, permission) {
    var _a, _b, _c, _d, _e;
    const guild = (_a = Stores.GuildStore) == null ? void 0 : _a.getGuild(guildId);
    const me = (_d = (_c = (_b = Stores.UserStore) == null ? void 0 : _b.getCurrentUser) == null ? void 0 : _c.call(_b)) == null ? void 0 : _d.id;
    if (!guild || !me) return "Not available here";
    if (userId === me) return "You can't do this to yourself";
    if (userId === guild.ownerId) return "Nobody can moderate the server owner";
    if (me === guild.ownerId) return null;
    const bit = Permissions()[permission];
    let allowed = false;
    try {
      allowed = bit !== void 0 && !!((_e = PermissionStore2()) == null ? void 0 : _e.can(bit, guild));
    } catch (e) {
      logger.error("[ShowHiddenThings] permission check failed", e);
    }
    if (!allowed) return `Needs the ${PERMISSION_NAMES[permission]} permission`;
    if (topPosition(guildId, userId) >= topPosition(guildId, me)) return "Their highest role is the same as or above yours";
    return null;
  }
  function http() {
    const api = findProps("getAPIBaseURL", "get");
    if (!api) throw new Error("Couldn't find Discord's API module");
    return api;
  }
  function request(method, url, body, reason) {
    var _a;
    const api = http();
    const send = method === "del" ? (_a = api.del) != null ? _a : api.delete : api[method];
    const headers = reason ? { "X-Audit-Log-Reason": encodeURIComponent(reason) } : void 0;
    return send.call(api, { url, body, headers });
  }
  var timeoutUser = (guildId, userId, ms, reason) => request("patch", `/guilds/${guildId}/members/${userId}`, { communication_disabled_until: new Date(Date.now() + ms).toISOString() }, reason);
  var removeTimeout = (guildId, userId, reason) => request("patch", `/guilds/${guildId}/members/${userId}`, { communication_disabled_until: null }, reason);
  var kickUser = (guildId, userId, reason) => request("del", `/guilds/${guildId}/members/${userId}`, void 0, reason);
  var banUser = (guildId, userId, reason) => request("put", `/guilds/${guildId}/bans/${userId}`, { delete_message_seconds: 0 }, reason);
  function confirmAction({ title, confirmText, run, done }) {
    const { getAssetIDByName: getAssetIDByName5 } = vendetta.ui.assets;
    const toast = (text, icon) => vendetta.ui.toasts.showToast(text, getAssetIDByName5(icon));
    vendetta.ui.alerts.showInputAlert({
      title,
      placeholder: "Reason (optional, shows in the audit log)",
      confirmText,
      confirmColor: "red",
      cancelText: "Cancel",
      onConfirm: (reason) => __async(null, null, function* () {
        var _a, _b, _c;
        try {
          yield run(reason.trim() || void 0);
          toast(done, "CheckmarkLargeIcon");
        } catch (e) {
          logger.error(`[ShowHiddenThings] ${title} failed`, e);
          toast(`Failed: ${(_c = (_b = (_a = e == null ? void 0 : e.body) == null ? void 0 : _a.message) != null ? _b : e == null ? void 0 : e.message) != null ? _c : "unknown error"}`, "XSmallIcon");
        }
      })
    });
  }

  // src/modView.jsx
  var { getAssetIDByName: getAssetIDByName2 } = vendetta.ui.assets;
  var SHEET_KEY = "ShowHiddenThingsModView";
  var LONG_PRESS_KEYS = /^(MessageLongPressActionSheet|LongPressMessageActionSheet)$/;
  function Icon({ name }) {
    const { TableRow } = getComponents();
    const id = getAssetIDByName2(name);
    return id && (TableRow == null ? void 0 : TableRow.Icon) ? /* @__PURE__ */ React.createElement(TableRow.Icon, { source: id }) : null;
  }
  function useMemberUpdates() {
    const [, force] = React.useState(0);
    React.useEffect(() => {
      var _a;
      const store = Stores.GuildMemberStore;
      const update = () => force((n) => n + 1);
      (_a = store == null ? void 0 : store.addChangeListener) == null ? void 0 : _a.call(store, update);
      return () => {
        var _a2;
        return (_a2 = store == null ? void 0 : store.removeChangeListener) == null ? void 0 : _a2.call(store, update);
      };
    }, []);
  }
  function InfoGroup({ title, rows }) {
    const { TableRowGroup, TableRow } = getComponents();
    if (!(rows == null ? void 0 : rows.length)) return null;
    return /* @__PURE__ */ React.createElement(TableRowGroup, { title }, rows.map(([label, value]) => /* @__PURE__ */ React.createElement(TableRow, { key: label, label, subLabel: String(value) })));
  }
  function TimeoutRow({ guildId, userId }) {
    const { TableRow } = getComponents();
    const [now, setNow] = React.useState(Date.now());
    const left = timeLeft(guildId, userId, now);
    React.useEffect(() => {
      if (!left) return;
      const id = setInterval(() => setNow(Date.now()), 1e3);
      return () => clearInterval(id);
    }, [!!left]);
    return /* @__PURE__ */ React.createElement(
      TableRow,
      {
        label: left ? left.text : "Not timed out",
        subLabel: left ? `Ends ${localDate(left.end, "f", now)}` : void 0,
        icon: /* @__PURE__ */ React.createElement(Icon, { name: left ? "ClockWarningIcon" : "ClockIcon" })
      }
    );
  }
  function ActionRow({ label, icon, blocked, onPress, danger }) {
    const { TableRow } = getComponents();
    return /* @__PURE__ */ React.createElement(
      TableRow,
      {
        label,
        subLabel: blocked != null ? blocked : void 0,
        icon: /* @__PURE__ */ React.createElement(Icon, { name: icon }),
        variant: danger && !blocked ? "danger" : void 0,
        disabled: !!blocked,
        arrow: !blocked,
        onPress: blocked ? void 0 : onPress
      }
    );
  }
  function Actions({ guildId, userId, name }) {
    const { TableRowGroup, TableRow } = getComponents();
    const [picking, setPicking] = React.useState(false);
    const timedOut = !!timeLeft(guildId, userId);
    const timeoutBlocked = blockedReason(guildId, userId, "MODERATE_MEMBERS");
    return /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Actions" }, timedOut ? /* @__PURE__ */ React.createElement(
      ActionRow,
      {
        label: "Remove Timeout",
        icon: "ClockIcon",
        blocked: timeoutBlocked,
        onPress: () => confirmAction({ title: `Remove timeout for ${name}?`, confirmText: "Remove", run: (r) => removeTimeout(guildId, userId, r), done: "Timeout removed" })
      }
    ) : /* @__PURE__ */ React.createElement(ActionRow, { label: "Timeout", icon: "ClockWarningIcon", blocked: timeoutBlocked, onPress: () => setPicking((p) => !p) }), picking && !timedOut && !timeoutBlocked && TIMEOUT_PRESETS.map(([label, ms]) => /* @__PURE__ */ React.createElement(
      TableRow,
      {
        key: label,
        label: `    ${label}`,
        onPress: () => {
          setPicking(false);
          confirmAction({ title: `Timeout ${name} for ${label}?`, confirmText: "Timeout", run: (r) => timeoutUser(guildId, userId, ms, r), done: `Timed out for ${label}` });
        }
      }
    )), /* @__PURE__ */ React.createElement(
      ActionRow,
      {
        label: "Kick",
        icon: "LeaveIcon",
        danger: true,
        blocked: blockedReason(guildId, userId, "KICK_MEMBERS"),
        onPress: () => confirmAction({ title: `Kick ${name}?`, confirmText: "Kick", run: (r) => kickUser(guildId, userId, r), done: `Kicked ${name}` })
      }
    ), /* @__PURE__ */ React.createElement(
      ActionRow,
      {
        label: "Ban",
        icon: "HammerIcon",
        danger: true,
        blocked: blockedReason(guildId, userId, "BAN_MEMBERS"),
        onPress: () => confirmAction({ title: `Ban ${name}?`, confirmText: "Ban", run: (r) => banUser(guildId, userId, r), done: `Banned ${name}` })
      }
    ));
  }
  var useInsets;
  function getInsets() {
    var _a;
    if (!useInsets) {
      const hook = (_a = bunny.metro.common.components) == null ? void 0 : _a.useSafeAreaInsets;
      useInsets = typeof hook === "function" ? hook : () => ({ bottom: 0 });
    }
    return useInsets;
  }
  function ModViewSheet({ guildId, userId }) {
    var _a;
    const { ActionSheet, Stack, Text, TableRowGroup, TableRow } = getComponents();
    const { ScrollView: ScrollView2, View } = ReactNative;
    const insets = getInsets()();
    useMemberUpdates();
    const { name, username } = displayName(userId);
    const member = memberInfo(guildId, userId, localDate);
    const clipboard = vendetta.metro.common.clipboard;
    return /* @__PURE__ */ React.createElement(ActionSheet, null, /* @__PURE__ */ React.createElement(ScrollView2, { contentContainerStyle: { paddingBottom: ((_a = insets == null ? void 0 : insets.bottom) != null ? _a : 0) + 24 } }, /* @__PURE__ */ React.createElement(View, { style: { paddingVertical: 16 } }, /* @__PURE__ */ React.createElement(Text, { variant: "heading-lg/bold" }, "Mod View"), /* @__PURE__ */ React.createElement(Text, { variant: "text-md/medium", color: "text-muted" }, name, username && username !== name ? ` (@${username})` : "")), /* @__PURE__ */ React.createElement(Stack, { spacing: 16 }, /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Timeout" }, /* @__PURE__ */ React.createElement(TimeoutRow, { guildId, userId })), member ? /* @__PURE__ */ React.createElement(InfoGroup, { title: "Member", rows: member }) : /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Member" }, /* @__PURE__ */ React.createElement(TableRow, { label: "Discord hasn't sent this member's info yet", subLabel: "Open their profile once and try again" })), member && /* @__PURE__ */ React.createElement(Actions, { guildId, userId, name }), /* @__PURE__ */ React.createElement(TableRowGroup, null, /* @__PURE__ */ React.createElement(
      TableRow,
      {
        label: "Copy User ID",
        icon: /* @__PURE__ */ React.createElement(Icon, { name: "CopyIcon" }),
        onPress: () => {
          clipboard == null ? void 0 : clipboard.setString(userId);
          vendetta.ui.toasts.showToast("Copied user ID", getAssetIDByName2("CopyIcon"));
        }
      }
    )))));
  }
  function openModView(guildId, userId) {
    bunny.ui.sheets.showSheet(SHEET_KEY, ModViewSheet, { guildId, userId });
  }
  function LongPressRows({ guildId, userId, onClose }) {
    const { ActionSheetRow } = getComponents();
    const left = timeLeft(guildId, userId);
    const tooltip = storage.showTimeouts && storage.displayStyle === "tooltip" && left;
    if (!tooltip) return null;
    const open = () => {
      onClose();
      setTimeout(() => openModView(guildId, userId), 300);
    };
    return /* @__PURE__ */ React.createElement(ActionSheetRow.Group, null, /* @__PURE__ */ React.createElement(
      ActionSheetRow,
      {
        label: left.text,
        subLabel: `Ends ${localDate(left.end, "f")}`,
        variant: "danger",
        icon: /* @__PURE__ */ React.createElement(Icon, { name: "ClockWarningIcon" }),
        onPress: open
      }
    ));
  }
  function isGroupParent(element, ActionSheet, Group) {
    var _a;
    if (ActionSheet && element.type === ActionSheet) return true;
    return !!Group && [(_a = element.props) == null ? void 0 : _a.children].flat().some((c) => (c == null ? void 0 : c.type) === Group);
  }
  function insertGroup(element, extra, ActionSheet, Group) {
    if (!element || typeof element !== "object") return;
    if (Array.isArray(element)) {
      for (let i = 0; i < element.length; i++) {
        const found2 = insertGroup(element[i], extra, ActionSheet, Group);
        if (found2) return Object.assign([...element], { [i]: found2 });
      }
      return;
    }
    if (!element.props) return;
    const children = element.props.children;
    if (isGroupParent(element, ActionSheet, Group)) {
      const list = [children].flat().filter(Boolean);
      list.splice(Math.min(1, list.length), 0, extra);
      return React.cloneElement(element, void 0, ...list);
    }
    const found = insertGroup(children, extra, ActionSheet, Group);
    if (found) return Array.isArray(children) ? React.cloneElement(element, void 0, ...found) : React.cloneElement(element, void 0, found);
  }
  function addRows(tree, { message, channel }) {
    var _a, _b, _c, _d, _e;
    const guildId = (_c = channel == null ? void 0 : channel.guild_id) != null ? _c : (_b = (_a = Stores.ChannelStore) == null ? void 0 : _a.getChannel(message == null ? void 0 : message.channel_id)) == null ? void 0 : _b.guild_id;
    const userId = (_d = message == null ? void 0 : message.author) == null ? void 0 : _d.id;
    if (!guildId || !userId) return tree;
    const { ActionSheet, ActionSheetRow } = getComponents();
    const sheets = findProps("openLazy", "hideActionSheet");
    const rows = /* @__PURE__ */ React.createElement(LongPressRows, { key: "sht-rows", guildId, userId, onClose: () => {
      var _a2;
      return (_a2 = sheets == null ? void 0 : sheets.hideActionSheet) == null ? void 0 : _a2.call(sheets);
    } });
    return (_e = insertGroup(tree, rows, ActionSheet, ActionSheetRow == null ? void 0 : ActionSheetRow.Group)) != null ? _e : tree;
  }
  function patchSheetModule(module) {
    addUnpatch(
      vendetta.patcher.after("default", module, (args, tree) => {
        var _a;
        try {
          return addRows(tree, (_a = args[0]) != null ? _a : {});
        } catch (e) {
          logger.error("[ShowHiddenThings] failed to add long-press rows", e);
          return tree;
        }
      })
    );
  }
  function patchModView() {
    const module = findName("LongPressMessageActionSheet", false);
    if (module == null ? void 0 : module.default) {
      patchSheetModule(module);
      return;
    }
    const sheets = findProps("openLazy", "hideActionSheet");
    if (!sheets) throw new Error("LongPressMessageActionSheet and openLazy not found");
    const patched = /* @__PURE__ */ new WeakSet();
    addUnpatch(
      vendetta.patcher.before("openLazy", sheets, ([lazy, key]) => {
        if (!LONG_PRESS_KEYS.test(String(key)) || !(lazy == null ? void 0 : lazy.then)) return;
        lazy.then((mod) => {
          if ((mod == null ? void 0 : mod.default) && !patched.has(mod)) {
            patched.add(mod);
            patchSheetModule(mod);
          }
        });
      })
    );
  }

  // src/profile.jsx
  var { getAssetIDByName: getAssetIDByName3 } = vendetta.ui.assets;
  var PATH = "modules/user_profile/native/UserProfileOverflowMenu.tsx";
  var isElement = (v) => v && typeof v === "object" && "$$typeof" in v && v.props;
  function addMenuItem(element, item) {
    if (Array.isArray(element)) {
      for (let i = 0; i < element.length; i++) {
        const found2 = addMenuItem(element[i], item);
        if (found2) return Object.assign([...element], { [i]: found2 });
      }
      return;
    }
    if (!isElement(element)) return;
    const { items, children } = element.props;
    if (Array.isArray(items)) {
      const next = Array.isArray(items[0]) ? [...items, [item]] : [...items, item];
      return React.cloneElement(element, { items: next });
    }
    const found = addMenuItem(children, item);
    if (found) return React.cloneElement(element, void 0, ...[].concat(found));
  }
  function profileIds(props = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n;
    const userId = (_d = (_b = (_a = props.user) == null ? void 0 : _a.id) != null ? _b : props.userId) != null ? _d : (_c = props.targetUser) == null ? void 0 : _c.id;
    const channelGuild = (_h = (_g = Stores.ChannelStore) == null ? void 0 : _g.getChannel((_f = props.channelId) != null ? _f : (_e = props.channel) == null ? void 0 : _e.id)) == null ? void 0 : _h.guild_id;
    const guildId = (_n = (_k = (_j = props.guildId) != null ? _j : (_i = props.guild) == null ? void 0 : _i.id) != null ? _k : channelGuild) != null ? _n : (_m = (_l = Stores.SelectedGuildStore) == null ? void 0 : _l.getGuildId) == null ? void 0 : _m.call(_l);
    return { userId, guildId };
  }
  function patchMenu(module) {
    addUnpatch(
      vendetta.patcher.after("default", module, (args, tree) => {
        var _a;
        if (!storage.showModView) return tree;
        const { userId, guildId } = profileIds(args[0]);
        if (!userId || !guildId) return tree;
        const item = {
          label: "Mod View",
          iconSource: getAssetIDByName3("ShieldIcon"),
          // Let the menu close first
          action: () => setTimeout(() => openModView(guildId, userId), 300)
        };
        return (_a = addMenuItem(tree, item)) != null ? _a : tree;
      })
    );
  }
  function tryPatch() {
    const module = findPath(PATH, false);
    if (typeof (module == null ? void 0 : module.default) !== "function") return false;
    patchMenu(module);
    return true;
  }
  function patchProfile() {
    if (tryPatch()) return;
    const sheets = findProps("openLazy", "hideActionSheet");
    if (!sheets) throw new Error("UserProfileOverflowMenu and openLazy not found");
    let done = false;
    const unpatch = vendetta.patcher.before("openLazy", sheets, ([lazy]) => {
      if (done || !(lazy == null ? void 0 : lazy.then)) return;
      lazy.then(() => {
        if (!done && tryPatch()) {
          done = true;
          logger.log("[ShowHiddenThings] profile menu: ok (after first profile open)");
        }
      });
    });
    addUnpatch(unpatch);
  }

  // src/settings.jsx
  var { ScrollView } = ReactNative;
  var { useProxy } = vendetta.storage;
  var { getAssetIDByName: getAssetIDByName4 } = vendetta.ui.assets;
  function Icon2({ name }) {
    const { TableRowIcon } = getComponents();
    const id = getAssetIDByName4(name);
    return id && TableRowIcon ? /* @__PURE__ */ React.createElement(TableRowIcon, { source: id }) : null;
  }
  function Switch({ setting, label, subLabel, icon }) {
    const { TableSwitchRow } = getComponents();
    return /* @__PURE__ */ React.createElement(
      TableSwitchRow,
      {
        label,
        subLabel,
        icon: icon ? /* @__PURE__ */ React.createElement(Icon2, { name: icon }) : void 0,
        value: !!storage[setting],
        onValueChange: (v) => storage[setting] = v
      }
    );
  }
  function Choice({ setting, title, options, numeric }) {
    const { TableRadioGroup, TableRadioRow } = getComponents();
    return /* @__PURE__ */ React.createElement(
      TableRadioGroup,
      {
        title,
        defaultValue: String(storage[setting]),
        onChange: (v) => storage[setting] = numeric ? Number(v) : v
      },
      options.map(([value, label, subLabel]) => /* @__PURE__ */ React.createElement(TableRadioRow, { key: value, label, subLabel, value: String(value) }))
    );
  }
  function Settings() {
    useProxy(storage);
    const { Stack, TableRowGroup, Text } = getComponents();
    return /* @__PURE__ */ React.createElement(ScrollView, { style: { flex: 1 }, contentContainerStyle: { padding: 16, paddingBottom: 64 } }, /* @__PURE__ */ React.createElement(Stack, { spacing: 24 }, /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Show Hidden Things" }, /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "showTimeouts",
        icon: "ClockWarningIcon",
        label: "Show member timeouts",
        subLabel: "Shows Discord's timeout icon and how long is left on their messages, even if you can't moderate them"
      }
    ), /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "showInvitesPaused",
        icon: "LinkIcon",
        label: "Show invites paused",
        subLabel: "Pops up when you open a server with paused invites (full server info is in /hiddeninfo)"
      }
    ), /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "showModView",
        icon: "ShieldIcon",
        label: "Show Mod View in all servers",
        subLabel: "Adds Mod View to the \u22EF menu on profiles: member info plus timeout, kick and ban (greyed out without permission)"
      }
    )), storage.showTimeouts && /* @__PURE__ */ React.createElement(
      Choice,
      {
        setting: "displayStyle",
        title: "How to display the timeout duration",
        options: [
          ["inline", "In chat", "Shown on their messages, like next to the timeout icon on desktop"],
          ["tooltip", "In the long-press menu", "Mobile's version of the tooltip. Long press their message to see it"]
        ]
      }
    ), storage.showTimeouts && storage.displayStyle === "inline" && /* @__PURE__ */ React.createElement(
      Choice,
      {
        setting: "timeoutPosition",
        title: "Where to show it",
        options: [
          ["name", "Next to the name", 'Red "59m 05s timeout remaining" where BOT tags go, like Vencord'],
          ["line", "Above the message", "A line at the top of their message"]
        ]
      }
    ), storage.showTimeouts && storage.displayStyle === "inline" && storage.timeoutPosition === "line" && /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Line above the message" }, /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "timeoutFirstMessageOnly",
        icon: "ChatIcon",
        label: "Only on the first message of a group",
        subLabel: "Only where the name shows. Off puts it on every message"
      }
    ), /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "timeoutShowEndTime",
        icon: "ClockIcon",
        label: "Show when it ends",
        subLabel: "Adds the end time, e.g. (until 3:45 PM)"
      }
    )), /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Show Hidden Channels" }, /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "showHiddenChannels",
        icon: "LockIcon",
        label: "Show hidden channels (experimental)",
        subLabel: "Shows channels you can't access. Discord hides most of their names now. Restart Discord after changing"
      }
    )), storage.showHiddenChannels && /* @__PURE__ */ React.createElement(
      Choice,
      {
        setting: "channelFilter",
        numeric: true,
        title: "Which hidden channels to show",
        options: [
          [0, "All hidden channels"],
          [1, "Only voice and stage channels"],
          [2, "Only voice and stage channels with people in them"]
        ]
      }
    ), /* @__PURE__ */ React.createElement(TableRowGroup, { title: "Commands" }, /* @__PURE__ */ React.createElement(
      Switch,
      {
        setting: "enableCommands",
        icon: "SlashBoxIcon",
        label: "Enable commands",
        subLabel: "/modview, /hiddeninfo and /timeouts. Replies are only visible to you"
      }
    )), /* @__PURE__ */ React.createElement(Text, { variant: "text-xs/medium", color: "text-muted", style: { textAlign: "center" } }, "Made by 396abc. Ported from Vencord's ShowHiddenThings (Dolfies), ShowTimeoutDuration (Ven, Sqaaakoi) and ShowHiddenChannels (BigDuck, AverageReactEnjoyer, D3SOX, Ven, Nuckyz, Nickyux, Rini).")));
  }

  // src/timeouts.js
  var FALLBACK_RED = "#f23f43";
  var colorCache;
  function timeoutColors() {
    var _a, _b, _c, _d, _e, _f;
    const theme = (_a = Stores.ThemeStore) == null ? void 0 : _a.theme;
    if ((colorCache == null ? void 0 : colorCache.theme) === theme) return colorCache;
    let hex = FALLBACK_RED;
    try {
      const semantic = (_b = vendetta.ui.semanticColors) != null ? _b : {};
      const token = (_c = semantic.TEXT_FEEDBACK_CRITICAL) != null ? _c : semantic.TEXT_DANGER;
      hex = token && ((_f = (_e = (_d = bunny.ui) == null ? void 0 : _d.color) == null ? void 0 : _e.resolveSemanticColor) == null ? void 0 : _f.call(_e, token)) || FALLBACK_RED;
    } catch (e) {
      logger.error("[ShowHiddenThings] theme color lookup failed", e);
    }
    const rgb = hex.replace("#", "").slice(0, 6);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16));
    colorCache = {
      theme,
      text: ReactNative.processColor(`#${rgb}`),
      // Faint version of the same red behind it, like Discord's badges
      background: ReactNative.processColor(`rgba(${r}, ${g}, ${b}, 0.12)`)
    };
    return colorCache;
  }
  var MESSAGE_ROW_TYPE = 1;
  var GROUP_WINDOW = 7 * 60 * 1e3;
  var REPLY_TYPE = 19;
  function messageList(channelId) {
    var _a, _b, _c;
    const messages = (_b = (_a = Stores.MessageStore) == null ? void 0 : _a.getMessages) == null ? void 0 : _b.call(_a, channelId);
    if (!messages) return [];
    if (typeof messages.toArray === "function") return messages.toArray();
    return (_c = messages._array) != null ? _c : [];
  }
  function startsGroup(message) {
    var _a, _b;
    try {
      if (message.type === REPLY_TYPE || message.messageReference) return true;
      const list = messageList(message.channel_id);
      const i = list.findIndex((m) => m.id === message.id);
      if (i <= 0) return true;
      const prev = list[i - 1];
      if (((_a = prev.author) == null ? void 0 : _a.id) !== ((_b = message.author) == null ? void 0 : _b.id)) return true;
      return snowflakeTime(message.id) - snowflakeTime(prev.id) > GROUP_WINDOW;
    } catch (e) {
      return true;
    }
  }
  function timeoutText(end, now = Date.now()) {
    return `${formatTimeout(end - now)} timeout remaining`;
  }
  function timeoutLine(end, now = Date.now()) {
    let line = timeoutText(end, now);
    if (storage.timeoutShowEndTime) line += ` (until ${formatClock(end, now)})`;
    return line;
  }
  var UPDATE_CHANGE_TYPE = 2;
  var LIVE_MESSAGES = 50;
  var changed = /* @__PURE__ */ new Set();
  var showing = /* @__PURE__ */ new Map();
  var iconKeysLogged = false;
  function showTimeoutIcon(message) {
    const keys = Object.keys(message).filter((k) => /communication_?disabled/i.test(k) && typeof message[k] === "boolean");
    if (!iconKeysLogged) {
      iconKeysLogged = true;
      logger.log(`[ShowHiddenThings] timeout icon fields: ${keys.join(", ") || `none, row has: ${Object.keys(message).join(", ")}`}`);
    }
    if (!keys.length) return message;
    const out = Object.assign({}, message);
    for (const k of keys) out[k] = true;
    return out;
  }
  function wantsCountdown(record) {
    if (storage.timeoutPosition === "line" && !storage.timeoutFirstMessageOnly) return true;
    return !record || startsGroup(record);
  }
  function addTimeoutLine(args, row, now = Date.now()) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    if ((row == null ? void 0 : row.type) !== MESSAGE_ROW_TYPE || !row.message) return row;
    const id = row.message.id;
    if (changed.delete(id)) row = Object.assign({}, row, { changeType: UPDATE_CHANGE_TYPE });
    if (!storage.showTimeouts) return row;
    const record = (_a = args == null ? void 0 : args[0]) == null ? void 0 : _a.message;
    const guildId = (_d = row.message.guildId) != null ? _d : (_c = (_b = Stores.ChannelStore) == null ? void 0 : _b.getChannel(record == null ? void 0 : record.channel_id)) == null ? void 0 : _c.guild_id;
    const authorId = (_f = row.message.authorId) != null ? _f : (_e = record == null ? void 0 : record.author) == null ? void 0 : _e.id;
    if (!guildId || !authorId) return row;
    const end = timeoutEnd((_g = Stores.GuildMemberStore) == null ? void 0 : _g.getMember(guildId, authorId), now);
    if (!end) {
      showing.delete(id);
      return row;
    }
    let message = showTimeoutIcon(row.message);
    showing.delete(id);
    if (storage.displayStyle === "inline" && wantsCountdown(record)) {
      showing.set(id, { channelId: (_h = record == null ? void 0 : record.channel_id) != null ? _h : row.message.channelId, guildId });
      if (storage.timeoutPosition !== "line" && !message.tagText) {
        const colors = timeoutColors();
        message = Object.assign({}, message, {
          tagText: timeoutText(end, now),
          tagTextColor: colors.text,
          tagBackgroundColor: colors.background,
          tagVerified: false,
          tagType: void 0
        });
      } else {
        const content = Array.isArray(message.content) ? message.content : [];
        message = Object.assign({}, message, {
          content: [{ type: "text", content: `${timeoutLine(end, now)}
` }, ...content]
        });
      }
    }
    return message === row.message ? row : Object.assign({}, row, { message });
  }
  function rerender(channelId, messageId, guildId) {
    changed.add(messageId);
    vendetta.metro.common.FluxDispatcher.dispatch({ type: "MESSAGE_UPDATE", guildId, message: { id: messageId, channel_id: channelId } });
  }
  function tick(now = Date.now()) {
    var _a, _b, _c, _d, _e, _f;
    if (!storage.showTimeouts) return;
    const channelId = (_b = (_a = Stores.SelectedChannelStore) == null ? void 0 : _a.getChannelId) == null ? void 0 : _b.call(_a);
    const guildId = channelId && ((_d = (_c = Stores.ChannelStore) == null ? void 0 : _c.getChannel(channelId)) == null ? void 0 : _d.guild_id);
    if (!guildId) return;
    const list = messageList(channelId).slice(-LIVE_MESSAGES);
    for (const record of list) {
      const timedOut = timeoutEnd((_f = Stores.GuildMemberStore) == null ? void 0 : _f.getMember(guildId, (_e = record.author) == null ? void 0 : _e.id), now) > 0;
      if (timedOut && storage.displayStyle === "inline" && wantsCountdown(record) || showing.has(record.id)) {
        rerender(channelId, record.id, guildId);
      }
    }
  }
  function patchTimeouts() {
    var _a;
    const RowManager = findName("RowManager");
    if (!((_a = RowManager == null ? void 0 : RowManager.prototype) == null ? void 0 : _a.generate)) throw new Error("RowManager.generate not found");
    addUnpatch(vendetta.patcher.after("generate", RowManager.prototype, (args, row) => addTimeoutLine(args, row)));
    const timer = setInterval(() => {
      try {
        tick();
      } catch (e) {
        logger.error("[ShowHiddenThings] countdown update failed", e);
      }
    }, 1e3);
    addUnpatch(() => {
      clearInterval(timer);
      changed.clear();
      showing.clear();
    });
  }

  // src/index.js
  var index_default = {
    onLoad() {
      initStorage();
      safely("timeouts in chat", patchTimeouts);
      safely("mod view", patchModView);
      safely("profile menu", patchProfile);
      safely("invites paused", patchInvitesPaused);
      safely("commands", registerCommands);
      if (storage.showHiddenChannels) safely("hidden channels", patchHiddenChannels);
      logger.log("[ShowHiddenThings] loaded");
    },
    onUnload() {
      unpatchAll();
    },
    settings: Settings
  };
  return __toCommonJS(index_exports);
})()