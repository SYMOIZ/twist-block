"""Browser test: plays level 1 of every game, checks the run-on to level 2, then the loss screen.
Usage: python3 tests/smoke.py URL [screenshot-dir] [phone|desktop] [game ...]"""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]
shots = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "-" else None
sizes = {"phone": {"viewport": {"width": 390, "height": 844}, "device_scale_factor": 2, "has_touch": True, "is_mobile": True},
         "desktop": {"viewport": {"width": 1280, "height": 720}}}
want_sizes = [sys.argv[3]] if len(sys.argv) > 3 else list(sizes)

HELPERS = """
window.__key=(code,on,shift)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,shiftKey:!!shift}));
window.__tap=code=>{__key(code,true);__key(code,false)};
window.__hold=map=>{for(const [c,on] of map) __key(c,!!on)};
window.__bot=(kind)=>{clearInterval(window.__pilot);let held=false;window.__pilot=setInterval(()=>{
 const i=window.__game.info; if(!i||window.__game.screen!=='play') return;
 if(kind==='tide'||kind==='tide-lose'){const t=kind==='tide'?i.target:i.hazard;
  __hold([['ArrowLeft',t&&t[0]<-0.3],['ArrowRight',t&&t[0]>0.3],['ArrowUp',t&&t[1]>0.3],['ArrowDown',t&&t[1]<-0.3]]);}
 if(kind==='buckets'&&!i.inFlight) __tap('Space');
 if(kind==='gorge'&&(i.waiting||(i.y<i.centre-0.35&&i.vy<0))) __tap('Space');
 if(kind==='harvest'&&i.target){const [x,z]=i.target;__hold([['ArrowLeft',x<-0.25],['ArrowRight',x>0.25],['ArrowUp',z<-0.25],['ArrowDown',z>0.25]]);}
 if(kind==='mow'&&i.next&&(i.next[0]!==i.dir[0]||i.next[1]!==i.dir[1])) __tap(i.next[0]<0?'ArrowLeft':i.next[0]>0?'ArrowRight':i.next[1]<0?'ArrowUp':'ArrowDown');
 if(kind==='hopper'&&!held&&i.grounded&&i.gap>0&&i.gap-0.25<i.speed*0.56){held=true;__key('Space',true);setTimeout(()=>{__key('Space',false);held=false},350);}
},30)};
"""

def solve_cube(page):
    for code in ["KeyR", "KeyL", "KeyU", "KeyD", "KeyF", "KeyB"]:
        for shift in (False, True):
            page.wait_for_function("window.__game.info.level === 2 || window.__game.info.idle")
            if page.evaluate("window.__game.info.level") == 2:
                return
            page.evaluate(f"__key('{code}',true,{str(shift).lower()});__key('{code}',false)")
            page.wait_for_timeout(500)
            page.wait_for_function("window.__game.info.level === 2 || window.__game.info.idle")
            if page.evaluate("window.__game.info.level") == 2:
                return
            page.click("[data-act=undo]")
            page.wait_for_timeout(500)
    raise AssertionError("no single twist solved level 1")

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for name in want_sizes:
        page = browser.new_page(**sizes[name])
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        page.goto(url)
        page.wait_for_function("window.__game")
        def shot(label):
            page.wait_for_timeout(600)
            if shots: page.screenshot(path=f"{shots}/{name}-{label}.png")
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "sideways scroll"
        shot("home"); fits()
        page.click("[data-go=themes]")
        page.click("[data-preview=abyss]")
        shot("themes"); fits()
        page.click("header [data-go=home]")
        games = sys.argv[4:] or page.eval_on_selector_all("[data-game]", "els => els.map(e => e.dataset.game)")
        for game in games:
            page.click(f"[data-game={game}]")
            assert page.is_disabled("[data-level='2']")
            shot(f"{game}-levels"); fits()
            page.click("[data-level='1']", force=True)  # the node bobs
            page.evaluate(HELPERS)
            shot(f"{game}-play"); fits()
            page.keyboard.press("p")
            assert page.evaluate("window.__game.screen") == "paused"
            page.click("[data-resume]")
            if game == "cube":
                solve_cube(page)
            else:
                if game == "buckets":  # one real swipe before the keyboard bot takes over
                    size = page.viewport_size
                    page.mouse.move(size["width"] / 2, size["height"] * 0.8)
                    page.mouse.down()
                    page.mouse.move(size["width"] / 2, size["height"] * 0.55, steps=4)
                    page.mouse.up()
                    page.wait_for_function("window.__game.info.made === 1", timeout=60000)
                page.evaluate(f"__bot('{game}')")
            page.wait_for_function("window.__game.info.level === 2", timeout=300000)
            assert page.evaluate("window.__game.screen") == "play", "a screen interrupted the level up"
            assert page.is_visible(".toast")
            if shots: page.wait_for_timeout(500); page.screenshot(path=f"{shots}/{name}-{game}-levelup.png")
            page.evaluate("clearInterval(window.__pilot); ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].forEach(c=>__key(c,false))")
            if game == "tide": page.evaluate("__bot('tide-lose')")
            if game == "gorge": page.evaluate("__tap('Space')")
            page.wait_for_function("window.__game.screen === 'result'", timeout=300000)
            page.evaluate("clearInterval(window.__pilot)")
            shot(f"{game}-result"); fits()
            page.click(".modal [data-go=levels]")
            assert page.is_enabled("[data-level='2']")
            page.click("header [data-go=home]")
            print(name, game, "ok", flush=True)
        page.reload()
        page.wait_for_function("window.__game")
        page.click(f"[data-game={games[-1]}]")
        assert page.is_enabled("[data-level='2']"), "progress was not saved"
        assert not errors, errors
        print(name, "ok", flush=True)
        page.close()
    browser.close()
