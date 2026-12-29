// Declarative metadata only. No accounts are connected and no tools are executed here.
export const INTEGRATION_CATALOG_VERSION = 3;
const item = (id,name,category,auth,status,description,permissions=[]) => ({id,name,category,auth,status,description,permissions});
export const INTEGRATION_CATALOG = Object.freeze([
item("google-workspace","Google Workspace","productivity","oauth2","planned","Gmail search and message metadata, Drive file metadata and Calendar event reading; writes are disabled.",["profile.read","gmail.read","drive.files.read","calendar.read"]),
item("slack","Slack","communication","oauth2","planned","Workspace identity, public channel listing and authorized channel history; message posting is disabled.",["workspace.read","channels.read","messages.read"]),
item("supabase","Supabase","development","oauth2_or_pat","planned","Project metadata only; SQL and database writes are disabled.",["projects.read"]),
item("github","GitHub","development","oauth2_or_app","planned","Public repository metadata, issues, pull requests and Actions; private repositories require a separately installed fine-grained GitHub App.",["profile.read","repo.read.public","actions.read.public"]),
item("cloudflare","Cloudflare","development","oauth2_or_api_token","planned","Account and Worker inventory only; deployment and DNS changes are disabled.",["accounts.read","workers.read"]),
item("firecrawl","Firecrawl","research","api_key","planned","Disabled until server-side DNS, redirect and private-network SSRF protections are verified; no outbound requests are sent.",[]),
item("pubmed","PubMed","research","public","available","Public biomedical literature search through NCBI E-utilities.",["literature.search","literature.fetch"]),
item("dropbox","Dropbox","files","oauth2","planned","Account and folder/file metadata listing only; content reads, uploads and sharing are not exposed.",["account.read","files.metadata.read"]),
item("automation","Automation services","automation","oauth2_or_api_key","planned","n8n, Make and Zapier support is planned; workflow execution and webhook management are not exposed.",["workflows.list"]),
item("mcp-servers","Custom MCP servers","developer-tools","mcp","planned","Admin-reviewed connection registration only; outbound calls and tool invocation remain disabled pending egress security review.",["manifests.read","tools.discover"]),
item("skill-packages","Skill packages","developer-tools","skill","planned","Skill discovery and review metadata only; foreign instructions are not executed.",["skills.discover"])
]);
export const getIntegration = id => INTEGRATION_CATALOG.find(x=>x.id===id) || null;
export const listIntegrations = ({category,status}={}) => INTEGRATION_CATALOG.filter(x=>(!category||x.category===category)&&(!status||x.status===status));
