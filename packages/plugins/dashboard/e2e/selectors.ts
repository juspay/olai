/**
 * THE NOW PLUGIN'S SELECTORS — its own ids, spelled once, for its own steps
 * (`../src/testids.ts`).
 */
import { selector } from "@olai/web/testlib";

import { TESTID } from "../src/testids.ts";

export const NOW_PAGE = selector(TESTID.nowPage);
export const NOW_SOURCE = selector(TESTID.nowSource);
export const NOW_LINE = selector(TESTID.nowLine);
export const NOW_LINE_DETAIL = selector(TESTID.nowLineDetail);
export const NOW_REST = selector(TESTID.nowRest);
export const NOW_LINK = selector(TESTID.nowLink);
export const NOW_RAIL = selector(TESTID.nowRail);
export const NOW_AGENT_LINE = selector(TESTID.nowAgentLine);
export const NOW_AGENT_PICK = selector(TESTID.nowAgentPick);
export const NOW_SORT = selector(TESTID.nowSort);
export const NOW_STANDING = selector(TESTID.nowStanding);
export const NOW_REFRESH = selector(TESTID.nowRefresh);
export const NOW_OPEN_CHAT = selector(TESTID.nowOpenChat);
