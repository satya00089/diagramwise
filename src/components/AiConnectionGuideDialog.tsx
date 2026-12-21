import { useRef, useState } from "react";
import { HiArrowUpRight, HiCheck, HiClipboard, HiXMark } from "react-icons/hi2";
import { useModalDialog } from "../hooks/useModalDialog";

const providers = ["chatgpt", "claude", "gemini"] as const;
type Provider = (typeof providers)[number];
type ChatGptClient = "web" | "codex";
type ClaudeClient = "web" | "code";
type GeminiClient = "apps" | "cli";

const providerLabels: Record<Provider, string> = {
  chatgpt: "ChatGPT web",
  claude: "Claude web",
  gemini: "Gemini Apps",
};

const endpoint = "https://mcp.diagramwise.com/mcp";
const smokePrompt =
  "Use Diagramwise search_components with provider aws, query S3, and limit 3. This is a read-only check: do not create or edit anything. Return the component names, catalog references, and match scores. Expected: the canonical S3 component ranks first when present in the catalog.";
const firstDiagramPrompt =
  "Draft a small synthetic architecture named ‘Sample Storefront’ with a web app, API service, and database. Before calling any create tool, tell me that Diagramwise diagrams are public, show the proposed title and components, and ask me to confirm explicitly. Do not create or edit anything until I confirm. After creation, give me the returned public link and tell me where to open it.";

type AiConnectionGuideDialogProps = Readonly<{ onClose: () => void }>;

export default function AiConnectionGuideDialog({
  onClose,
}: AiConnectionGuideDialogProps) {
  const dialogRef = useModalDialog();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [provider, setProvider] = useState<Provider>("chatgpt");
  const [chatgptClient, setChatgptClient] = useState<ChatGptClient>("web");
  const [claudeClient, setClaudeClient] = useState<ClaudeClient>("web");
  const [geminiClient, setGeminiClient] = useState<GeminiClient>("apps");
  const [copyStatus, setCopyStatus] = useState<{
    id: string;
    message: string;
    copied: boolean;
  } | null>(null);

  const copyText = async (value: string, id: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus({ id, message: `${label} copied.`, copied: true });
    } catch {
      setCopyStatus({
        id,
        message: `Copy unavailable. Select and copy the ${label.toLowerCase()} above.`,
        copied: false,
      });
    }
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const currentIndex = providers.indexOf(provider);
    let nextIndex: number;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % providers.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + providers.length) % providers.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = providers.length - 1;
    else return;
    event.preventDefault();
    const next = providers[nextIndex];
    setProvider(next);
    setCopyStatus(null);
    tabRefs.current[nextIndex]?.focus();
  };

  const copyButton = (id: string, label: string, value: string) => (
    <button
      type="button"
      className="systema-ai-copy-button"
      onClick={() => void copyText(value, id, label)}
      aria-label={`Copy ${label}`}
    >
      {copyStatus?.id === id && copyStatus.copied ? (
        <HiCheck aria-hidden="true" />
      ) : (
        <HiClipboard aria-hidden="true" />
      )}
      {copyStatus?.id === id && copyStatus.copied ? "Copied" : `Copy ${label}`}
    </button>
  );

  return (
    <dialog
      ref={dialogRef}
      id="ai-connection-guide-dialog"
      className="systema-ai-dialog"
      aria-labelledby="ai-connection-dialog-title"
      onCancel={onClose}
    >
      <div className="systema-ai-dialog-content">
        <div className="systema-ai-dialog-topline">
          <span>OPTIONAL AI CONNECTION</span>
          <button type="button" className="systema-ai-icon-button" onClick={onClose} aria-label="Close AI connection guide">
            <HiXMark aria-hidden="true" />
          </button>
        </div>
        <h2 id="ai-connection-dialog-title">Connect an AI assistant</h2>
        <p className="systema-ai-dialog-intro">
          Add the hosted MCP URL in the client you use. Sign-in and workspace permissions still apply.
        </p>

        <div className="systema-ai-access-note" role="note" aria-label="Public diagram notice">
          <strong>Before connecting: diagrams created through MCP are public.</strong>
          <p>Ask your client to show the proposed title and design and wait for your explicit confirmation before creating. This is client guidance, not a server-enforced approval gate. Do not send private or confidential material.</p>
        </div>

        <div className="systema-ai-provider-tabs" role="tablist" aria-label="AI client">
          {providers.map((item, index) => (
            <button
              key={item}
              ref={(element) => { tabRefs.current[index] = element; }}
              type="button"
              role="tab"
              id={`ai-provider-tab-${item}`}
              aria-selected={provider === item}
              aria-controls="ai-provider-panel"
              tabIndex={provider === item ? 0 : -1}
              onClick={() => { setProvider(item); setCopyStatus(null); }}
              onKeyDown={handleTabKeyDown}
            >
              {providerLabels[item]}
            </button>
          ))}
        </div>

        <section id="ai-provider-panel" className="systema-ai-provider-panel" role="tabpanel" aria-labelledby={`ai-provider-tab-${provider}`} tabIndex={0}>
          {provider === "chatgpt" && (
            <>
              <div className="systema-ai-gemini-options" role="group" aria-label="Choose ChatGPT client">
                <button type="button" aria-pressed={chatgptClient === "web"} onClick={() => setChatgptClient("web")}>ChatGPT web</button>
                <button type="button" aria-pressed={chatgptClient === "codex"} onClick={() => setChatgptClient("codex")}>Codex CLI / IDE</button>
              </div>
              {chatgptClient === "web" ? (
                <>
                  <p className="systema-ai-connection-summary">ChatGPT web custom MCP access is workspace and plan governed. Business admins/owners can create and publish; Enterprise/Edu members need admin-granted permission. Mobile setup is not supported.</p>
                  <div className="systema-ai-endpoint"><code>{endpoint}</code>{copyButton("chatgpt-web-url", "URL", endpoint)}</div>
                  <ol className="systema-ai-steps">
                    <li>In ChatGPT web, open <strong>Plugins</strong>, choose <strong>+</strong>, then <strong>Add custom MCP server</strong>.</li>
                    <li>Enter Diagramwise, paste the URL, and choose <strong>OAuth</strong>.</li>
                    <li>If ChatGPT shows <strong>Advanced OAuth settings</strong>, choose <strong>Dynamic Client Registration (DCR)</strong>. Review the risk warning and create the plugin if your workspace permits it.</li>
                    <li>Complete Diagramwise sign-in, review discovered tools and permissions, then select the plugin in a chat.</li>
                  </ol>
                  <p className="systema-ai-dialog-footnote"><a href="https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt" target="_blank" rel="noreferrer">Current ChatGPT setup and permissions <HiArrowUpRight aria-hidden="true" /></a></p>
                </>
              ) : (
                <>
                  <p className="systema-ai-connection-summary">Codex CLI, the ChatGPT desktop app, and IDE extension share Codex MCP configuration. This direct route uses the installed Codex CLI.</p>
                  <div className="systema-ai-endpoint"><code>codex mcp add diagramwise --url {endpoint}</code>{copyButton("codex-cli-command", "Codex command", `codex mcp add diagramwise --url ${endpoint}`)}</div>
                  <ol className="systema-ai-steps"><li>Run the command in your terminal.</li><li>Run <code>codex mcp login diagramwise</code> and complete Diagramwise sign-in.</li><li>Use <code>codex mcp list</code> or <code>/mcp</code> to check the connection and discover tools.</li></ol>
                  <p className="systema-ai-dialog-footnote"><a href="https://learn.chatgpt.com/docs/extend/mcp" target="_blank" rel="noreferrer">Codex MCP setup details <HiArrowUpRight aria-hidden="true" /></a></p>
                </>
              )}
            </>
          )}

          {provider === "claude" && (
            <>
              <div className="systema-ai-gemini-options" role="group" aria-label="Choose Claude client">
                <button type="button" aria-pressed={claudeClient === "web"} onClick={() => setClaudeClient("web")}>Claude web</button>
                <button type="button" aria-pressed={claudeClient === "code"} onClick={() => setClaudeClient("code")}>Claude Code</button>
              </div>
              {claudeClient === "web" ? (
                <>
                  <p className="systema-ai-connection-summary">Custom remote MCP connectors are available across Claude plans, with plan-specific limits and organization permissions. Team and Enterprise owners may need to add the connector first.</p>
                  <div className="systema-ai-endpoint"><code>{endpoint}</code>{copyButton("claude-web-url", "URL", endpoint)}</div>
                  <ol className="systema-ai-steps"><li>In Claude, open <strong>Customize → Connectors</strong>, then add a custom web connector.</li><li>Paste the URL and continue with the detected OAuth sign-in method.</li><li>Sign in to Diagramwise, add the connector, and enable it for the chat.</li></ol>
                  <p className="systema-ai-dialog-footnote"><a href="https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp" target="_blank" rel="noreferrer">Current Claude connector instructions <HiArrowUpRight aria-hidden="true" /></a></p>
                </>
              ) : (
                <>
                  <p className="systema-ai-connection-summary">Claude Code remote HTTP setup. The route is documented by Anthropic but has not been smoke-tested against a fresh Diagramwise OAuth session here.</p>
                  <div className="systema-ai-endpoint"><code>claude mcp add --transport http diagramwise {endpoint}</code>{copyButton("claude-code-command", "Claude Code command", `claude mcp add --transport http diagramwise ${endpoint}`)}</div>
                  <ol className="systema-ai-steps"><li>Run the command, then run <code>/mcp</code> inside Claude Code.</li><li>Choose Diagramwise and complete the OAuth sign-in when prompted.</li><li>Use the read-only smoke prompt below first. Review public visibility before any create.</li></ol>
                  <p className="systema-ai-dialog-footnote"><a href="https://code.claude.com/docs/en/mcp" target="_blank" rel="noreferrer">Claude Code MCP documentation <HiArrowUpRight aria-hidden="true" /></a></p>
                </>
              )}
            </>
          )}

          {provider === "gemini" && (
            <>
              <div className="systema-ai-gemini-options" role="group" aria-label="Choose Gemini client">
                <button type="button" aria-pressed={geminiClient === "apps"} onClick={() => setGeminiClient("apps")}>Gemini Apps</button>
                <button type="button" aria-pressed={geminiClient === "cli"} onClick={() => setGeminiClient("cli")}>Gemini CLI</button>
              </div>
              {geminiClient === "apps" ? (
                <>
                  <p className="systema-ai-connection-summary">Google currently limits custom Gemini Apps connections to people 18+ in the US using a personal Google account with History on. Work and school accounts are not supported by this feature.</p>
                  <div className="systema-ai-endpoint"><code>{endpoint}</code>{copyButton("gemini-apps-url", "URL", endpoint)}</div>
                  <ol className="systema-ai-steps"><li>In Gemini web, open <strong>Settings → Connected Apps</strong>.</li><li>Under <strong>Custom apps</strong>, add the MCP server URL and continue.</li><li>Complete Diagramwise sign-in, then mention <strong>@Diagramwise</strong> in a chat.</li></ol>
                  <p className="systema-ai-dialog-footnote"><a href="https://support.google.com/gemini/answer/17209137?hl=en" target="_blank" rel="noreferrer">Google setup and eligibility details <HiArrowUpRight aria-hidden="true" /></a></p>
                </>
              ) : (
                <div className="systema-ai-coming-soon-panel"><p className="systema-ai-coming-soon-eyebrow">NOT VERIFIED</p><h3>Gemini CLI instructions are not available yet</h3><p>Gemini Apps and Gemini CLI are separate clients. We have not verified a direct Gemini CLI setup for Diagramwise, so no install command is listed.</p></div>
              )}
            </>
          )}

          <div className="systema-ai-access-note">
            <strong>Optional coding-agent skill</strong>
            <p>In Codex or Claude Code, run this command to install the Diagramwise skill instructions:</p>
            <div className="systema-ai-endpoint"><code>npx skills add satya00089/diagramwise-agent-skills --skill diagramwise</code>{copyButton("skill-install-command", "skill install command", "npx skills add satya00089/diagramwise-agent-skills --skill diagramwise")}</div>
            <p>The skill does not connect or authenticate to Diagramwise, and it does not install anything in ChatGPT web. Connect MCP separately in your chosen host. The skill installation and OAuth flow have not been verified end to end.</p>
            <p className="systema-ai-dialog-footnote"><a href="https://github.com/satya00089/diagramwise-agent-skills/tree/main/skills/diagramwise" target="_blank" rel="noreferrer">View the skill source <HiArrowUpRight aria-hidden="true" /></a></p>
          </div>
        </section>

        <section className="systema-ai-access-note" aria-labelledby="ai-smoke-title">
          <strong id="ai-smoke-title">Start with this read-only smoke prompt</strong>
          <p>Expected result: a ranked catalog response with a canonical S3 match when the catalog contains one. No diagram is created.</p>
          <div className="systema-ai-endpoint"><code>{smokePrompt}</code>{copyButton("readonly-smoke-prompt", "read-only smoke prompt", smokePrompt)}</div>
        </section>
        <section className="systema-ai-access-note" aria-labelledby="ai-create-title">
          <strong id="ai-create-title">Synthetic first-diagram prompt</strong>
        <p>This prompt asks the client to show the proposal and wait for your explicit confirmation. The MCP service does not enforce a separate approval gate.</p>
          <div className="systema-ai-endpoint"><code>{firstDiagramPrompt}</code>{copyButton("first-diagram-prompt", "first-diagram prompt", firstDiagramPrompt)}</div>
        </section>
        <p className="systema-ai-copy-status" aria-live="polite" aria-atomic="true">{copyStatus?.message ?? ""}</p>
        <p className="systema-ai-dialog-footnote">If a connection is not visible, check the client’s enabled-app list and workspace permissions, then reconnect and complete OAuth again. After a confirmed create, open the returned public Diagramwise URL. To edit, open the link in Diagramwise and sign in.</p>
        <button type="button" className="systema-ai-done-button" onClick={onClose}>Done</button>
      </div>
    </dialog>
  );
}
