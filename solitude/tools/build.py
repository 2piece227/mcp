#!/usr/bin/env python3
"""src/*.js를 하나로 묶는다.
- dist/solitude.js : 로컬 브라우저용 (window.SolitudeGame 노출)
- dist/game.mjs    : OasisW 스크립트 (엔진 화면에 월드·UI 캔버스를 올린다)
"""
import glob, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srcs = sorted(glob.glob(os.path.join(ROOT, 'src', '*.js')))
import base64, json as _json
assets = {}
for js in sorted(glob.glob(os.path.join(ROOT, 'assets', '*.json'))):
    name = os.path.basename(js)[:-5]
    png = js[:-5] + '.png'
    if os.path.exists(png):
        assets[name] = {'meta': _json.load(open(js)), 'src': 'data:image/png;base64,' + base64.b64encode(open(png, 'rb').read()).decode()}
asset_js = "const ASSET_DATA = " + _json.dumps(assets) + ";\n"
# 배경음악: assets/bgm/<이름>.mp3|ogg|m4a → AUDIO_DATA (이름: title, day, night, ... 없으면 비어 있다)
audio = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'assets', 'bgm', '*'))):
    ext = os.path.splitext(f)[1].lower()
    mime = {'.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav'}.get(ext)
    if mime: audio[os.path.basename(f)[:-len(ext)]] = 'data:' + mime + ';base64,' + base64.b64encode(open(f, 'rb').read()).decode()
asset_js += "const AUDIO_DATA = " + _json.dumps(audio) + ";\n"
# 녹음 효과음: assets/sfx/<이름>.mp3 → SFX_DATA (없으면 합성음으로)
sfx = {}
for f in sorted(glob.glob(os.path.join(ROOT, 'assets', 'sfx', '*.mp3'))):
    sfx[os.path.basename(f)[:-4]] = 'data:audio/mpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode()
asset_js += "const SFX_DATA = " + _json.dumps(sfx) + ";\n"
body = asset_js + "\n".join(f"// ---- {os.path.basename(p)} ----\n" + open(p, encoding='utf-8').read() for p in srcs)
os.makedirs(os.path.join(ROOT, 'dist'), exist_ok=True)
open(os.path.join(ROOT, 'dist', 'solitude.js'), 'w', encoding='utf-8').write(
    "(function(){\n'use strict';\n" + body + "\nwindow.SolitudeGame = SolitudeGame; window.generateMap = generateMap; window.SND = SND; window.__sol = { craft, RECIPES, G, isBlocked, seasonOf, containerOf, buildBlockReason, placeObject, BUILD, campHasBench }; window.CONFIG = CONFIG; window.ITEMS = ITEMS; window.useItem = useItem; window.searchDuration = searchDuration; window.isBlocked = isBlocked; window.saveRun = saveRun; window.storeGet = storeGet; window.SAVE_KEY = SAVE_KEY; window.objRect = objRect; window.baseEnclosed = baseEnclosed; window.nightRaid = nightRaid; window.placeObject = placeObject; window.makeObject = makeObject; window.objectLabel = objectLabel; window.useObject = useObject; window.LOOT_DBG = () => LOOT; window.ASSET_DATA_DBG = ASSET_DATA; window.buildUseObject = buildUseObject; window.torchLit = torchLit; window.loadRun = loadRun; window.enterBuilding = enterBuilding; window.exitBuilding = exitBuilding; window.roomTypeOf = roomTypeOf; window.linkLabel = linkLabel; window.useRoomLink = useRoomLink; window.leaveRoom = leaveRoom; window.villaUnits = villaUnits; window.linkTarget = linkTarget; window.roofEnd = roofEnd; window.sirenSpot = sirenSpot; window.drawCards = drawCards; window.floorUnits = floorUnits; window.loadRoom = loadRoom; window.householdOf = householdOf; window.roofFeats = roofFeats; window.roofUse = roofUse; window.interactLabel = interactLabel; window.objHere = objHere; window.footFree = footFree; window.dropHere = dropHere; window.buildToggle = buildToggle; window.craftEntriesDbg = craftEntries; window.dropLabelDbg = dropLabel; window.tutAfterTitle = tutAfterTitle; window.nightSky = nightSky; window.floorUnits = floorUnits; window.pried = pried; window.roomReachableDbg = g => roomReachable(g.map, g.inside.room, g.inside.room.furn.filter(q => !q.gone)); window.__life = { climbTower: (g,o) => climbTower(g,o), useBurner, writeDiary, startFishing, fishingPress, fishingUpdate, lifeTick, lifeUpdate, lifeMorning, lifeUseObject, lifeObjectLabel, rodInHand, buildCardLayout, BUILD };\n})();\n")
host = open(os.path.join(ROOT, 'tools', 'oasisw_host.mjs'), encoding='utf-8').read()
open(os.path.join(ROOT, 'dist', 'game.mjs'), 'w', encoding='utf-8').write(
    (host.replace('/*__TEST_SEED__*/undefined', os.environ['SOL_SEED']) if os.environ.get('SOL_SEED') else host).replace('/*__GAME_BUNDLE__*/', "const __Sol = (function(){\n'use strict';\n" + body + "\nreturn { SolitudeGame };\n})();"))
print('built', len(srcs), 'files,', len(body), 'chars')
