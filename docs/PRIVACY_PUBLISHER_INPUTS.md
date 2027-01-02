# Publisher and Partner Readiness — Outstanding Inputs

This is an internal checklist, not a public legal notice.

## Required publisher/controller details
- Full legal entity name (or sole trader's legally registered name)
- Registered business address
- Privacy and legal contact email
- Applicable tax / invoice details
- Countries where the entity is established and where it targets users
- Data controller / processor role analysis

## Privacy data map to verify before a full notice
- Supabase Auth: account and authentication data
- Supabase database: account profile, saved conversations, settings, usage/payment records as applicable
- Cloudflare Worker: request processing, AI orchestration, abuse prevention and service logs
- Third-party AI and research providers: exact providers, data sent, retention and international transfers
- Cloudflare Turnstile: anti-abuse/security signals
- Local browser storage: session/preferences/conversation backup, depending on feature
- Payment providers: currently live payment activation status must be rechecked before any claim
- File processing and exports: file categories, storage locations, retention and deletion behavior

## Must be confirmed from live configuration and contracts
- Actual Supabase and Cloudflare hosting regions
- Data processing agreements and subprocessors
- International transfer mechanism and safeguards, if applicable
- Retention periods for conversations, logs, uploaded files and billing records
- User access, correction, deletion, objection and portability request process
- Breach response and contact channel
- Whether children are allowed to use the service and relevant safeguards

Do not infer or invent any missing item. Keep advertising and non-essential tracking disabled until these inputs are verified and the privacy notice is approved.


## Third-party image-model input and output processing — release gate

Current implementation: the Worker sends user-selected reference photos and the prompt to Cloudflare Workers AI model `@cf/black-forest-labs/flux-2-klein-9b`. The model page marks it Cloudflare-hosted, Partner and Zero Data Retention, and its Terms and License link points to BFL's Website and FLUX Terms of Service.

BFL's current FLUX.2 model overview separately lists the Klein 9B model license as the FLUX Non-Commercial License. This model-weight license classification must not be confused with a confirmed commercial grant for Cloudflare-hosted inference. Obtain explicit written confirmation of the governing hosted-service agreement before enabling commercial SaaS use.

Before enabling real-person reference-photo generation for general users or monetizing the image feature, obtain written answers from both Cloudflare and Black Forest Labs (BFL) to the following:

1. Does BFL's linked Website and FLUX Terms of Service §1.2(e), which grants BFL a broad license to use Inputs, Outputs and Tasks to provide, develop, train and improve its technologies/services, apply to requests made through Cloudflare Workers AI?
2. Does the Cloudflare model's Zero Data Retention designation prevent BFL (and any other provider/subprocessor) from accessing, retaining, reviewing, or using input photos, prompts and outputs for model training, service improvement, safety or any other purpose?
3. If BFL terms do apply, can the customer opt out before first inference, and does that opt-out cover all uploaded reference images, prompts and generated outputs? BFL's published terms describe a prospective training-use opt-out by contacting legal@blackforestlabs.ai, but exceptions apply to content already used for training, safety/security/legal retention and feedback.
4. Which agreement governs commercial use of the Cloudflare-hosted endpoint in a customer-facing SaaS feature? BFL's FAQ says its own API includes commercial rights; this does not by itself establish that those rights cover inference routed through Cloudflare.
5. What notices and affirmative consent are required before processing photos of identifiable adults and minors, including photos uploaded by another family member?

Until the written answers and applicable data-processing terms are reviewed:
- Do not run new real-person/family-photo generation tests through this endpoint.
- Do not describe the current hosted model route as commercially cleared.
- Do not promise that Zero Data Retention means the model provider cannot access or use input/output data.
- Do not switch to another BFL model merely because its open weights have a different license; check the exact hosted endpoint's Terms and License link and data path.
- Continue only mocked tests and non-personal synthetic test fixtures.

Relevant provider documentation:
- Cloudflare model page: https://developers.cloudflare.com/workers-ai/models/flux-2-klein-9b/
- Cloudflare Workers AI data usage: https://developers.cloudflare.com/workers-ai/platform/data-usage/
- Cloudflare AI Services terms: https://www.cloudflare.com/service-specific-terms-other-terms/
- BFL linked terms: https://bfl.ai/legal/terms-of-service
- BFL licensing FAQ: https://help.bfl.ai/articles/9272590838
