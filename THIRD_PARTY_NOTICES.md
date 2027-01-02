# Third-party AI model notices

## Google Gemma 4 26B A4B Instruct

- Runtime model ID: `@cf/google/gemma-4-26b-a4b-it`
- Hosted inference provider: Cloudflare Workers AI.
- Model license: Apache License 2.0.
- Commercial use: permitted under Apache 2.0, subject to the license and applicable provider terms.
- This repository does not redistribute model weights; inference is performed by Cloudflare Workers AI.
- The photo-analysis feature is opt-in and remains disabled unless the Worker variable `IMAGE_ANALYSIS_ENABLED=true` is explicitly configured.

Official references:
- [Google Gemma 4 announcement and licensing](https://blog.google/innovation-and-ai/technology/developers-tools/gemma-4/)
- [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)
- [Cloudflare Workers AI Gemma 4 model page and pricing](https://developers.cloudflare.com/ai/models/gemma-4-26b-a4b-it/)

Cloudflare Workers AI inference is metered. Review the current model pricing and account's daily free allocation before enabling this feature. The application does not automatically enable paid usage.
