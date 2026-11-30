import { describe, expect, it } from "vitest";
import { connOf, harness, strip, V } from "./testHarness";
import type { Harness } from "./testHarness";

/** Plays to the end; disconnected players' turns are missed by the server. */
function finish(h: Harness, code: string, conn: string) {
  for (let guard = 0; h.room(code).status === "playing"; guard += 1) {
    if (guard > 5_000) throw new Error("the game did not end");
    const actor = h.actor(conn);
    if (!actor) break;
    if (!h.room(code).seats.find((x) => x.seat === actor)?.connected) {
      h.advance(60_000);
      continue;
    }
    const legal = h.legal(connOf(actor), actor);
    h.intent(connOf(actor), strip(legal[guard % legal.length]!));
  }
  expect(h.room(code).status).toBe("finished");
}

describe("an away host hands the role on (B7 robot playtest)", () => {
  it("a host who leaves mid-game: the next connected player is host, can remove players and start a rematch", () => {
    const h = harness();
    const { code } = h.started(4);
    h.send("c1", { type: "leave" });
    expect(h.room(code).host).toBe("p2");
    expect(h.last("c3", "room").room.host).toBe("p2");
    h.send("c2", { type: "kick", seat: "p4" });
    expect(h.room(code).seats.find((s) => s.seat === "p4")!.removed).toBe(true);
    finish(h, code, "c2");
    h.send("c2", { type: "rematch" });
    expect(h.room(code)).toMatchObject({ status: "lobby", host: "p2" });
    expect(h.room(code).seats.map((s) => s.seat)).toEqual(["p2", "p3"]);
  });

  it("a host whose reconnect grace runs out passes the role on; it does not come back on return", () => {
    const h = harness({ reconnectGraceMs: 5_000 });
    const { code, tokens } = h.started(3);
    h.drop("c1");
    expect(h.room(code).host).toBe("p1"); // still within the grace
    h.advance(6_000);
    expect(h.room(code).seats.find((s) => s.seat === "p1")!.away).toBe(true);
    expect(h.room(code).host).toBe("p2");
    h.send("c9", { type: "rejoin", v: V, code, seatToken: tokens[0] });
    expect(h.last("c9", "welcome").seat).toBe("p1");
    expect(h.room(code).host).toBe("p2");
  });

  it("skips away and removed seats; with nobody connected the role waits for the first to return", () => {
    const h = harness();
    const { code, tokens } = h.started(3);
    h.send("c2", { type: "leave" }); // p2 away
    h.send("c1", { type: "leave" }); // host away: p3 is the only one connected
    expect(h.room(code).host).toBe("p3");
    h.send("c3", { type: "leave" }); // nobody connected now
    expect(h.room(code).host).toBe("p3");
    h.send("c8", { type: "rejoin", v: V, code, seatToken: tokens[1] });
    expect(h.room(code).host).toBe("p2");
  });

  it("the lobby is unchanged: a host who drops keeps the role until their seat is freed", () => {
    const h = harness();
    const { code } = h.lobby(3);
    h.drop("c1");
    expect(h.room(code).host).toBe("p1");
  });
});
