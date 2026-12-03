"""Shared helpers for the direct-mode tests: a GIWA launch log, launch metadata and a team page, all mocked."""

import base64
import json
import re
import sys
import urllib.parse

CONTRACT_PATH = "contracts/team_link.py"
GEN = 10**18
BOND = GEN // 2  # stake_for = BOND / 5
NOW = "2026-12-03T12:00:00Z"
RPC = "https://sepolia-rpc.giwa.io"
TOKEN = "0x28114b5aa8c72100a3487eebf8d09439cc1a1128"
CURVE = "0x5699ffeb6523e97f60a5d2b3a36a0aa65aa2f3e2"
BLOCK = 42423681
SITE = "https://lumen.example.org/"
PAGE = "https://lumen.example.org/token"
OTHER_PAGE = "https://docs.lumen.example.org/about"
META_URL = "https://meta.example.net/lumen.json"
TOPIC = "0x0d8c51804d67b6aa256e855176d3b6f5d0cc3657138b63947cc9eb5a1908d00a"


def to_hex(addr):
    if hasattr(addr, "as_hex"):
        return addr.as_hex
    from genlayer.py.types import Address
    return Address(addr).as_hex


def metadata(**extra):
    m = {"name": "Lumen", "symbol": "LUMEN", "website": SITE, "twitter": "https://x.com/lumengarden",
         "telegram": "https://t.me/lumen_garden"}
    m.update(extra)
    return {k: v for k, v in m.items() if v is not None}


def data_uri(meta, how="utf8"):
    raw = json.dumps(meta)
    if how == "base64":
        return "data:application/json;base64," + base64.b64encode(raw.encode()).decode()
    if how == "quoted":
        return "data:application/json," + urllib.parse.quote(raw)
    return "data:application/json;utf8," + raw


def word(n):
    return format(n, "064x")


def launch_log(creator, uri, token=TOKEN, curve=CURVE, config=10):
    """A LaunchCreated log as GIWA's eth_getLogs returns it."""
    raw = uri.encode()
    padded = raw.hex() + "0" * ((64 - len(raw.hex()) % 64) % 64)
    data = "0x" + word(config) + "ab" * 32 + word(3) + word(128) + word(len(raw)) + padded
    return {"address": "0x35353a2dab7426eccae6f5fb267702a542ab68fa", "removed": False, "data": data,
            "topics": [TOPIC, "0x" + "0" * 24 + token[2:], "0x" + "0" * 24 + curve[2:], "0x" + "0" * 24 + creator[2:].lower()],
            "transactionHash": "0x" + "8e" * 32, "blockNumber": hex(BLOCK)}


def page(body, xs=("lumengarden",), tgs=("lumen_garden",), title="Lumen Garden"):
    links = "".join(f'<a href="https://x.com/{h}">X</a>' for h in xs) + "".join(f'<a href="https://t.me/{h}">TG</a>' for h in tgs)
    return f"<html><head><title>{title}</title><script>var t='{TOKEN}';</script></head><body><nav>{links}</nav>{body}</body></html>"


OFFICIAL = page(f"<h1>Lumen Garden</h1><p>A community garden map for GIWA, open to everyone who wants to add a plot.</p>"
                f"<p>The only official LUMEN contract is <code>{TOKEN}</code>. Anything else using our name is not ours.</p>"
                + "<p>We meet every week to plant, water and map new gardens across the city.</p>" * 6)
NO_ADDRESS = page("<h1>Lumen Garden</h1>" + "<p>We meet every week to plant, water and map new gardens across the city.</p>" * 8)
SHORT = page("<p>Loading…</p>")


def serve(vm, creator, *, meta=None, uri=None, html=OFFICIAL, answer="OFFICIAL", rpc_status=200, logs=None,
          meta_status=200, pages=(PAGE, OTHER_PAGE)):
    """Mock GIWA, the metadata and the team's pages, and make every model answer `answer`."""
    vm.clear_mocks()
    if uri is None:
        uri = data_uri(meta if meta is not None else metadata())
    if logs is None:
        logs = [launch_log(to_hex(creator), uri)]
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "result": logs}).encode() if rpc_status == 200 else b"<html>bad gateway</html>"
    vm.mock_web("^" + re.escape(RPC) + "$", {"method": "POST", "response": {"status": rpc_status, "headers": {}, "body": body}})
    vm.mock_web("^" + re.escape(META_URL) + "$", {"method": "GET", "response": {
        "status": meta_status, "headers": {}, "body": json.dumps(meta if meta is not None else metadata()).encode()}})
    if html is not None:
        for p in pages:
            vm.mock_web("^" + re.escape(p) + "$", {"method": "GET", "response": {"status": 200, "headers": {}, "body": html.encode()}})
    vm.mock_llm(r"(?s).*", answer)


def at(vm, ts):
    vm.warp(ts)
    raw = getattr(sys.modules.get("genlayer.gl"), "message_raw", None)
    if isinstance(raw, dict):
        raw["datetime"] = ts


class World:
    """A deployed contract with the team (alice, who launched the token), a challenger (bob) and someone else
    (charlie), each with credit. After every call it checks that credits plus holds equal the GEN paid in."""

    def __init__(self, vm, deploy, alice, bob, charlie):
        self.vm, self.team, self.rival, self.other = vm, alice, bob, charlie
        self.paid_in = 0
        at(vm, NOW)
        vm.sender = alice
        self.c = deploy(CONTRACT_PATH)
        for who in (alice, bob, charlie):
            self.deposit(who, GEN)

    def deposit(self, who, amount):
        self.vm.sender, self.vm.value = who, amount
        self.c.deposit()
        self.vm.value = 0
        self.paid_in += amount

    def call(self, who, name, *args):
        self.vm.sender = who
        out = getattr(self.c, name)(*args)
        self.books()
        return out

    def fails(self, who, name, *args, why):
        self.vm.sender = who
        before = (self.c.totals(), self.c.get_link(TOKEN))
        with self.vm.expect_revert(why):
            getattr(self.c, name)(*args)
        assert (self.c.totals(), self.c.get_link(TOKEN)) == before

    def books(self):
        t = json.loads(self.c.totals())
        assert int(t["held"]) + int(t["owed"]) + int(t["withdrawn"]) == self.paid_in
        assert sum(self.credit(w) for w in (self.team, self.rival, self.other)) == int(t["owed"])
        return t

    def credit(self, who):
        return int(self.c.credit_of(to_hex(who)))

    def link(self, token=TOKEN):
        return json.loads(self.c.get_link(token))

    def last(self, token=TOKEN):
        return json.loads(self.c.list_rulings(token, 0, 1))["rulings"][0]

    def check(self, who=None, url=PAGE, block=BLOCK, **serve_args):
        serve(self.vm, self.team, **serve_args)
        return json.loads(self.call(who or self.other, "check", TOKEN, block, url))

    def linked(self, bond=0):
        assert self.check()["status"] == "LINKED"
        if bond:
            self.call(self.team, "bond", TOKEN, bond)
        return self

    def challenge(self, who=None, **serve_args):
        serve(self.vm, self.team, **serve_args)
        return json.loads(self.call(who or self.rival, "challenge", TOKEN))

    def settle(self, who=None, **serve_args):
        serve(self.vm, self.team, **serve_args)
        return json.loads(self.call(who or self.other, "settle", TOKEN))
