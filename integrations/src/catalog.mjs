// Declarative metadata only. No accounts are connected and no tools are executed here.
export const INTEGRATION_CATALOG_VERSION = 1;
const item = (id,name,category,auth,status,description,permissions=[]) => ({id,name,category,auth,status,description,permissions});
export const INTEGRATION_CATALOG = Object.freeze([
item("google-workspace","Google Workspace","productivity","oauth2","planned","Gmail, Drive, Docs, Sheets and Calendar.",["identity.read","gmail.messages.read","drive.metadata.read","calendar.events.read"]),
item("slack","Slack","communication","oauth2","planned","Search messages and work with authorized channels.",["users.read","channels.read","channels.history.read"]),
item("supabase","Supabase","development","oauth2_or_pat","planned","Project metadata, schema inspection and explicitly approved database operations.",["projects.read","project.metadata.read"]),
item("github","GitHub","development","oauth2_or_app","planned","Public repository metadata, issues, pull requests and Actions; private repositories require a separately installed fine-grained GitHub App.",["user.read","repositories.public.read","actions.public.read","issues.public.read","pull_requests.public.read"]),
item("cloudflare","Cloudflare","development","oauth2_or_api_token","planned","Workers, deployments, DNS and observability.",["accounts.read","workers.read"]),
item("firecrawl","Firecrawl","research","api_key","planned","Web crawling and page extraction; credentials stay server-side.",[]),
item("pubmed","PubMed","research","public","available","Public biomedical literature search through NCBI E-utilities.",["literature.search","literature.record.read"]),
item("dropbox","Dropbox","files","oauth2","planned","User-approved file listing, reading, upload and sharing.",["account.read","files.metadata.read"]),
item("automation","Automation services","automation","oauth2_or_api_key","planned","Provider adapters for n8n, Make and Zapier.",["workflows.list"]),
item("mcp-servers","Custom MCP servers","developer-tools","mcp","planned","Isolated, policy-checked user-selected MCP servers.",["manifests.read","tools.discover"]),
item("skill-packages","Skill packages","developer-tools","skill","planned","Convert compatible Skills into reviewed AlBiDu workflows; no direct foreign-code execution.",["skills.discover"])
]);
export const getIntegration = id => INTEGRATION_CATALOG.find(x=>x.id===id) || null;
export const listIntegrations = ({category,status}={}) => INTEGRATION_CATALOG.filter(x=>(!category||x.category===category)&&(!status||x.status===status));
