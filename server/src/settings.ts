/** Times are in milliseconds. Tests use shorter ones. */
export const DEFAULT_SETTINGS = {
  /** For each choice on your turn, when playing against a person. */
  turnTime: 120_000,
  /** To answer an attack. */
  responseTime: 15_000,
  /** To raise a creature or pick a Salvage card. */
  choiceTime: 30_000,
  /** How long a disconnected player has to return. */
  awayTime: 180_000,
  /** Lose after this many choices in a row made by the clock. */
  maxTimeouts: 4,
  challengeTime: 60_000,
  /** How long a finished match stays open for a rematch. */
  resultTime: 600_000,
  /** Pause before each move of the computer, so it can be followed. */
  botDelay: 900,
  sessionTime: 30 * 24 * 3600_000,
  /** Sign-ups per address per hour, and failed sign-ins per address and per name in 10 minutes. */
  maxRegistrations: 10,
  maxFailedLogins: 10,
  /** Challenges a player can send per minute. */
  maxChallenges: 10,
  /** Messages one tab may send per second, on average over ten seconds. */
  messageRate: 10,
  /** Needed to register, when set. */
  inviteCode: "",
};

export type Settings = typeof DEFAULT_SETTINGS;
