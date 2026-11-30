import sys, asyncio, time
from playwright.async_api import async_playwright
# usage: shoot.py out.png "shot=hero&w=1600&h=1200" [bg]
async def main(jobs):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--allow-file-access-from-files','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for out, qs in jobs:
            w = int(dict(x.split('=') for x in qs.split('&')).get('w', 1600)); h = int(dict(x.split('=') for x in qs.split('&')).get('h', 1200))
            pg = await b.new_page(viewport={'width': w, 'height': h})
            msgs=[]; pg.on('console', lambda m: msgs.append(m.text)); pg.on('pageerror', lambda e: msgs.append('ERR '+str(e)))
            t=time.time()
            await pg.goto('file:///home/claude/site/tools/still.html?' + qs)
            try: await pg.wait_for_function('window.done===true', timeout=300000)
            except Exception as e: print('timeout', msgs)
            await pg.locator('#c').screenshot(path=out, omit_background=True)
            print(out, round(time.time()-t,1),'s', msgs[:5]); await pg.close()
        await b.close()
args = sys.argv[1:]
asyncio.run(main([(args[i], args[i+1]) for i in range(0, len(args), 2)]))
