import { defineConfig } from "cf/config"

// Cloudflare manages the two custom domains separately. The deployment
// credential only needs permission to publish the existing Worker.
export default defineConfig({
  worker: {
    name: "photowalk",
    compatibilityDate: "2026-12-20",
    workersDev: true,
    observability: {
      enabled: true,
      headSamplingRate: 0.1,
      redactQueryString: true,
      traces: { enabled: true, headSamplingRate: 0.01 }
    }
  }
})
