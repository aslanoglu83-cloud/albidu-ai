// Declarative metadata only. No accounts are connected and no tools are executed here.
export const INTEGRATION_CATALOG_VERSION = 1;
const item = (id,name,category,auth,status,description,permissions=[]) => ({id,name,category,auth,status,description,permissions});
export const INTEGRATION_CATALOG = Object.freeze([
item("google-workspace","Google Workspace","productivity","oauth2","planned","Gmail, Drive, Docs, Sheets and Calendar.",["gmail.read","gmail.draft","drive.files.read","drive.files.write","docs.read","docs.write","sheets.read","sheets.write","calendar.read","calendar.events.write"]),
item("slack","Slack","communication","oauth2","planned","Search messages and work with authorized channels.",["messages.read","channels.read","messages.write"]),
item("supabase","Supabase","development","oauth2_or_pat","planned","Project metadata, schema inspection and explicitly approved database operations.",["projects.read","database.schema.read","database.rows.read","database.rows.write","database.migrations.apply"]),
item("github","GitHub","development","oauth2_or_app","planned","Public repository metadata, issues, pull requests and Actions; private repositories require a separately installed fine-grained GitHub App.",["repo.read.public","actions.read.public","repo.contents.write","issues.write","pull_requests.write","workflows.dispatch"]),
item("cloudflare","Cloudflare","development","oauth2_or_api_token","planned","Workers, deployments, DNS and observability.",["workers.read","workers.deploy","workers.settings.write","dns.read","dns.write","analytics.read"]),
item("firecrawl","Firecrawl","research","api_key","planned","Web crawling and page extraction; credentials stay server-side.",["crawl.start","crawl.read","scrape.read"]),
item("pubmed","PubMed","research","public","available","Public biomedical literature search through NCBI E-utilities.",["literature.search","literature.fetch"]),
item("dropbox","Dropbox","files","oauth2","planned","User-approved file listing, reading, upload and sharing.",["files.metadata.read","files.content.read","files.content.write","sharing.create"]),
item("automation","Automation services","automation","oauth2_or_api_key","planned","Provider adapters for n8n, Make and Zapier.",["workflows.list","workflows.run","webhooks.manage"]),
item("mcp-servers","Custom MCP servers","developer-tools","mcp","planned","Isolated, policy-checked user-selected MCP servers.",["tools.discover","tools.invoke"]),
item("skill-packages","Skill packages","developer-tools","skill","planned","Convert compatible Skills into reviewed AlBiDu workflows; no direct foreign-code execution.",["skills.discover","skills.run"])
]);
export const getIntegration = id => INTEGRATION_CATALOG.find(x=>x.id===id) || null;
export const listIntegrations = ({category,status}={}) => INTEGRATION_CATALOG.filter(x=>(!category||x.category===category)&&(!status||x.status===status));
