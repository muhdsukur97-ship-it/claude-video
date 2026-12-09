import asyncio, sys, certifi
certifi.where = lambda: "/root/.ccr/ca-bundle.crt"
import edge_tts
async def main(text, out, rate="+0%", pitch="+0Hz"):
    await edge_tts.Communicate(text, "ms-MY-YasminNeural", rate=rate, pitch=pitch).save(out)
asyncio.run(main(*sys.argv[1:]))
