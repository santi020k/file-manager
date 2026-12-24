import { createStaticPreviewServer } from '@santi020k/site/verify'

// Serves the static export with the rules in public/_headers, as Cloudflare does.
const server = createStaticPreviewServer('out')
server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
  console.log(`Local http://127.0.0.1:${server.address().port}/`)
})
