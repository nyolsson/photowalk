import { bindings, defineConfig, exports } from "cf/config"
import { galleryPhotoPacks } from "./routes.mjs"

// Cloudflare manages the two custom domains separately. The deployment
// credential only needs permission to publish the existing Worker.
export default defineConfig({
  worker: {
    name: "photowalk",
    compatibilityDate: "2026-12-20",
    exports: {
      GalleryCounts: exports.durableObject({ storage: "sqlite" })
    },
    env: {
      ASSETS: bindings.assets(),
      COUNT_BURST: bindings.rateLimit({
        namespace: "67422027",
        simple: { limit: 60, period: 60 }
      }),
      PRINT_BURST: bindings.rateLimit({
        namespace: "67422026",
        simple: { limit: 40, period: 10 }
      })
    },
    // Let the CDN serve styles, libraries and navigation without a Worker call.
    assets: {
      runWorkerFirst: [
        "/", "/index.html", "/robots.txt", "/counts", "/gallery/prints/*", "/gallery/motion/*",
        "/gallery/splash/*", ...galleryPhotoPacks, "/gallery/collection.js", "/films/*"
      ]
    },
    workersDev: true,
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 }
    }
  }
})
