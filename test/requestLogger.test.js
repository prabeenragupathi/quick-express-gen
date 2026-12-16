import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { requestLogger } from "../templates/utils/requestLogger.js";

for (const [status, finish, expected] of [
  [200, true, "92"],
  [302, true, "92"],
  [404, true, "91"],
  [500, true, "91"],
  [200, false, "91"],
]) {
  test(`terminal logger colors status ${status} (finished: ${finish})`, (t) => {
    mockTerminal(t, true);
    const previous = {
      NODE_ENV: process.env.NODE_ENV,
      NO_COLOR: process.env.NO_COLOR,
    };
    process.env.NODE_ENV = "production";
    delete process.env.NO_COLOR;
    t.after(() => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });
    const log = t.mock.method(console, "log", () => {});
    const res = Object.assign(new EventEmitter(), {
      statusCode: status,
      setHeader() {},
    });
    requestLogger({ method: "GET", originalUrl: "/health" }, res, () =>
      res.emit(finish ? "finish" : "close"),
    );
    const lines = log.mock.calls.map(({ arguments: [line] }) => line);
    assert.ok(lines[0].startsWith("\x1b[38;5;214m"));
    assert.ok(lines[1].startsWith(`\x1b[${expected}m`));
    assert.ok(lines.every((line) => line.endsWith("\x1b[0m")));
  });
}

function mockTerminal(t, isTTY, hasColors = true) {
  const stdout = process.stdout;
  for (const [key, value] of Object.entries({
    isTTY,
    hasColors: () => hasColors,
  })) {
    const original = Object.getOwnPropertyDescriptor(stdout, key);
    Object.defineProperty(stdout, key, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(stdout, key, original);
      else delete stdout[key];
    });
  }
}

for (const headersSent of [false, true]) {
  test(`request logger records a disconnect once (headers sent: ${headersSent})`, (t) => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    t.after(() => {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    });
    mockTerminal(t, false);
    const log = t.mock.method(console, "log", () => {});
    const req = { method: "GET", originalUrl: "/slow?secret=hidden" };
    const res = Object.assign(new EventEmitter(), {
      headersSent,
      statusCode: 202,
      setHeader: t.mock.fn(),
    });
    requestLogger(req, res, () => res.emit("close"));
    res.emit("finish");
    assert.equal(log.mock.calls.length, 2);
    const [received, aborted] = log.mock.calls.map(({ arguments: [line] }) =>
      line.split(" "),
    );
    const [header, id] = res.setHeader.mock.calls[0].arguments;
    assert.equal(header, "X-Request-Id");
    assert.deepEqual(received.slice(1), [
      "request.received",
      id,
      "GET",
      "/slow",
    ]);
    assert.deepEqual(aborted.slice(1, -1), [
      "request.aborted",
      id,
      "GET",
      "/slow",
      headersSent ? "202" : "-",
    ]);
    assert.match(aborted.at(-1), /^\d+ms$/);
  });
}
