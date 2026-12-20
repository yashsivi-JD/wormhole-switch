const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

function createGame(randomValues = [0.1]) {
  const elements = new Map();
  const intervals = new Map();
  const timeouts = new Map();
  const listeners = new Map();
  let nextTimerId = 1;
  const makeElement = () => ({
    textContent: "",
    innerHTML: "",
    className: "",
    disabled: false,
    style: {},
    attributes: {},
    children: {},
    classList: {
      values: new Set(),
      add(value) { this.values.add(value); },
      remove(value) { this.values.delete(value); },
      contains(value) { return this.values.has(value); }
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    listeners: {}
  });
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeElement());
      const element = elements.get(id);
      if (id === "level-progress" && !element.parentElement) {
        element.parentElement = makeElement();
      }
      return element;
    },
    addEventListener(name, callback) { listeners.set(name, callback); }
  };
  const math = Object.create(Math);
  math.random = () => randomValues.shift() ?? 0.1;
  const context = vm.createContext({
    document,
    Math: math,
    setInterval(callback) {
      const id = nextTimerId++;
      intervals.set(id, callback);
      return id;
    },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(callback, delay) {
      const id = nextTimerId++;
      timeouts.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timeouts.delete(id); }
  });
  const source = readFileSync(path.join(__dirname, "game.js"), "utf8");
  vm.runInContext(source, context);
  return {
    context,
    elements,
    intervals,
    timeouts,
    listeners,
    state: () => vm.runInContext("state", context),
    run: (expression) => vm.runInContext(expression, context)
  };
}

test("training rounds match the scanner and award the displayed points", () => {
  const game = createGame();
  game.run("startGame()");
  const state = game.state();

  assert.equal(state.safe, "blue");
  assert.equal(state.energy, 3);
  game.run('choose("blue")');

  assert.equal(state.score, 180);
  assert.equal(state.round, 2);
  assert.match(game.elements.get("feedback").textContent, /\+180 points/);
});

test("FLARE rounds reverse the scanner colour", () => {
  const game = createGame([0.1, 0.1, 0.9]);
  game.run("startGame()");
  game.run("startLevel(2)");
  const state = game.state();

  assert.equal(state.signal, "blue");
  assert.equal(state.environment, "FLARE");
  assert.equal(state.safe, "orange");
});

test("restart cancels pending round transitions and blocks further choices", () => {
  const game = createGame();
  game.run("startGame()");
  game.run('choose("blue")');
  assert.equal(game.timeouts.size, 1);

  game.run("restart()");

  assert.equal(game.timeouts.size, 0);
  assert.equal(game.intervals.size, 0);
  assert.equal(game.state().active, false);
  assert.equal(game.state().timer, null);
  game.run('choose("blue")');
  assert.equal(game.state().round, 2);
  assert.equal(game.state().score, 180);
});
