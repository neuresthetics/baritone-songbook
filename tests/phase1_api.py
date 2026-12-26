#!/usr/bin/env python3
"""API checks for the Phase 1 quick wins: favourites stored in the song JSON, shared settings JSON. Usage: phase1_api.py [base url]"""
import json, sys, urllib.request, urllib.error
U = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8780").rstrip("/")
H = {"X-Songbook": "1", "Content-Type": "application/json"}
def call(method, path, body=None, headers=H):
    req = urllib.request.Request(U + path, method=method, data=None if body is None else json.dumps(body).encode(), headers=headers)
    try:
        with urllib.request.urlopen(req) as r: return r.status, json.loads(r.read())
    except urllib.error.HTTPError as e: return e.code, json.loads(e.read())
song = {"id": "api-fav", "title": "API Fav", "artist": "", "body": "[G]x", "tuning": "DGBE", "style": {}, "favorite": True, "updatedAt": 10}
assert call("PUT", "/api/songs/api-fav", song)[0] == 200
got = [s for s in call("GET", "/api/songs")[1]["songs"] if s["id"] == "api-fav"][0]
assert got["favorite"] is True, got
print("ok favourite flag is stored in the song JSON on the server")
style = {"title": {"family": "Georgia", "size": 30, "color": "#000000"}, "lyrics": {"family": "Georgia", "size": 14, "color": "#000000"}, "chords": {"family": "Verdana", "size": 12, "color": "#cc0000", "bold": True, "brackets": True, "place": "inline"}}
assert call("PUT", "/api/settings", {"style": style, "leftHanded": True, "fingers": True, "updatedAt": 20})[0] == 200
st = call("GET", "/api/settings")[1]["settings"]
assert st["style"] == style and st["leftHanded"] is True and st["fingers"] is True, st
print("ok default style, left-handed and finger-number settings are stored on the server")
assert call("PUT", "/api/settings", {"style": style}, headers={"Content-Type": "application/json"})[0] == 403
assert call("PUT", "/api/settings", {"leftHanded": "yes", "updatedAt": 1})[0] == 400
assert call("PUT", "/api/settings", {"style": "bad", "updatedAt": 1})[0] == 400
assert call("GET", "/api/settings")[1]["settings"] == st
print("ok settings writes need the app header and valid values")
call("DELETE", "/api/songs/api-fav")
