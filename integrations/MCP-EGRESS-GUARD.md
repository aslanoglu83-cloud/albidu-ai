# MCP egress guard contract

The MCP transport must never use the Worker's ambient global fetch for untrusted endpoints.

Before live MCP invocation is enabled, a dedicated createPinnedFetch implementation must enforce at the network boundary:
1. Resolve both A and AAAA records immediately before connecting.
2. Reject loopback, private, link-local, multicast, unspecified, carrier-grade NAT, IPv4-mapped IPv6, and all special-use/reserved destinations.
3. Pin the validated destination for the actual TCP/TLS connection; no second unvalidated DNS lookup.
4. Validate TLS hostname/certificate against the original approved hostname.
5. Reject redirects, URL credentials, unreviewed ports, cross-host requests and inherited proxy settings.
6. Re-check every new connection and fail closed on mixed public/private answers, DNS errors or uncertainty.
7. Enforce independent outbound response-size and timeout limits.

The gateway requires this guard and has no global-fetch fallback. Unit tests use a fake guard only; they do not prove a production egress guard exists or is deployed. Until a separately reviewed network-level implementation is available and tested against DNS rebinding and private-address cases, do not expose live MCP invocation from the Worker.