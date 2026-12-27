import {AdapterRegistry} from "./adapter-registry.mjs";
import {
 createGitHubAdapter,createGoogleWorkspaceAdapter,createDropboxAdapter,
 createCloudflareAdapter,createFirecrawlAdapter,createPubMedAdapter,
 createSlackAdapter,createSupabaseAdapter
} from "./provider-adapters.mjs";

export function createDefaultAdapterRegistry({fetchImpl,timeoutMs}={}) {
 const options={};
 if(fetchImpl) options.fetchImpl=fetchImpl;
 if(timeoutMs) options.timeoutMs=timeoutMs;
 return new AdapterRegistry()
  .register(createGitHubAdapter(options))
  .register(createGoogleWorkspaceAdapter(options))
  .register(createDropboxAdapter(options))
  .register(createCloudflareAdapter(options))
  .register(createFirecrawlAdapter(options))
  .register(createPubMedAdapter(options))
  .register(createSlackAdapter(options))
  .register(createSupabaseAdapter(options));
}
