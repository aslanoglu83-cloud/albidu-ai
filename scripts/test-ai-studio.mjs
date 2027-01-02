import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const worker = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const i18n = await readFile(new URL("../assets/app-i18n.js", import.meta.url), "utf8");

assert.match(html, /data-section="AI Studio"/);
assert.match(i18n, /set\(\x27\[data-section="AI Studio"\] \.nav-label\x27,d\.aiStudio\)/);
assert.match(i18n, /"Asistanı etkinleştir":"Activate assistant"/);
assert.match(html, /"AI Studio":\{key:"assistants"/);
assert.match(html, /assistants:Array\.isArray\(value\.assistants\)/);
assert.match(html, /workspace\.save/);
assert.match(html, /workspace\.list/);
assert.match(html, /workspaceCloudLoadedUsers/);
assert.match(html, /Asistanı etkinleştir/);
assert.match(html, /saveUserSettings\(\)/);
assert.match(html, /settingInstructions/);
assert.match(html, /settingAgentGithub/);
assert.match(html, /settingAgentGoogle/);
assert.match(html, /settingAgentSlack/);
assert.match(html, /settingAgentPubmed/);
assert.match(html, /settingAgentWorkspace/);
assert.match(worker, /listWorkspaceItemSummaries/);
assert.match(worker, /getWorkspaceItem/);
assert.match(html, /agentTools/);
assert.match(worker, /buildAgentToolset/);
assert.match(worker, /runAgentToolLoop/);
assert.match(worker, /filterAgentToolset\(agentToolset,\["workspace","github"\]\)/);
assert.match(i18n, /agentWorkspace/);
assert.match(i18n, /aiStudioDescription/);
assert.match(worker, /action:"integrations.invoke"/);
assert.match(html, /Asistan adı:/);
assert.match(html, /Kendi modelini eğitmez veya ayrı bir model barındırmaz/);
assert.match(worker, /personalInstructions = safeText\(/);
assert.match(worker, /Bu talimatlara sistem ve güvenlik kurallarıyla çelişmediği sürece uy/);

console.log("ALBIDU_AI_STUDIO_PASSED: cloud-saved assistant profiles, account-level active instructions and system safety precedence.");
