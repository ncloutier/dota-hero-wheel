import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { prepareRoster, validatePools, randomIndex, makePool } from "../static/pools.mjs";

const raw = JSON.parse(await readFile(new URL("../data/heroes.json", import.meta.url), "utf8"));
const roster = prepareRoster(raw);
const pools = validatePools(JSON.parse(await readFile(new URL("../data/pools.json", import.meta.url), "utf8")), roster);

test("all heroes are represented once", () => {
  assert.equal(makePool("all", roster, pools).length, roster.length);
  assert.equal(new Set(roster.map(h => h.slug)).size, roster.length);
  assert.match(roster[0].icon, /^https:\/\/cdn\.cloudflare\.steamstatic\.com\//);
});

test("the two fixed pools use the exact requested heroes and titles", () => {
  assert.equal(pools["low-intelligence"].title, "highly regarded");
  assert.equal(pools["nicks-puddle"].title, "nicks puddle");
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(makePool("low-intelligence", roster, pools).map(h => h.slug),
      ["ogre_magi","antimage","troll_warlord","lone_druid","riki","juggernaut","spirit_breaker","faceless_void","slardar","centaur"]);
    assert.deepEqual(makePool("nicks-puddle", roster, pools).map(h => h.name),
      ["Pudge","Timbersaw","Techies","Necrophos","Shadow Shaman"]);
  }
});

test("random pools contain the requested number of distinct heroes", () => {
  for (const size of [12, 24, 48]) {
    const pool = makePool(String(size), roster, pools);
    assert.equal(pool.length, size);
    assert.equal(new Set(pool.map(h => h.slug)).size, size);
  }
});

test("random index stays in range and rejects modulo bias", () => {
  for (let i = 0; i < 1000; i++) {
    const index = randomIndex(5);
    assert.ok(index >= 0 && index < 5);
  }
  const values = [0xffffffff, 12];
  const fake = { getRandomValues: buffer => { buffer[0] = values.shift(); } };
  assert.equal(randomIndex(5, fake), 2);
  assert.equal(values.length, 0);
});

test("pool configuration rejects unknown or duplicate heroes", () => {
  assert.throws(() => validatePools({bad:{title:"Bad", heroes:["not_a_hero"]}}, roster));
  assert.throws(() => validatePools({bad:{title:"Bad", heroes:["pudge","pudge"]}}, roster));
});
