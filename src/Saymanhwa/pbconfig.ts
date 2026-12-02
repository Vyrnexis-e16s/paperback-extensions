/* SPDX-License-Identifier: GPL-3.0-or-later */

import { ContentRating, ExtensionInfo, SourceIntents } from "@paperback/types";

export default {
  name: "Saymanhwa",
  description: "Paperback 0.9 source for saymanhwa.net.",
  version: "1.0.1",
  icon: "icon.png",
  language: "en",
  contentRating: ContentRating.ADULT,
  capabilities: [
    SourceIntents.DISCOVER_SECTION_PROVIDING,
    SourceIntents.SEARCH_RESULT_PROVIDING,
    SourceIntents.CHAPTER_PROVIDING,
    SourceIntents.CLOUDFLARE_BYPASS_PROVIDING,
  ],
  developers: [{ name: "Vyrnexis-e16s" }],
  badges: [],
} satisfies ExtensionInfo;
