import type { NitroConfig } from "nitro/types";

// Font shaping reads package-local Unicode tries. Preserve those assets in Node output.
export default {
  traceDeps: ["pdfkit*", "fontkit*", "unicode-properties*", "linebreak*"],
} satisfies NitroConfig;
