# Global privacy, advertising and localization launch gate

Status: implementation foundation; NOT a declaration of legal compliance or permission to serve ads.

## European consent
- Keep optional analytics and advertising tags disabled until valid consent and vendor configuration exist.
- The in-house preference panel is a preference UI only. It is NOT a Google-certified CMP and does NOT generate an IAB TCF TC String.
- Before personalized Google ads are served to EEA, UK or Swiss visitors, use a Google-certified CMP integrated with IAB TCF and verify current certification. First evaluate Google's built-in Privacy & Messaging European regulations message in AdSense (Google says these messages are certified); avoid a paid CMP unless revenue and budget justify it.
- As of 2 January 2027, IAB TCF v2.4 web disclosures are the current implementation target: IAB confirmed publication on 23 July 2026 and a web CMP implementation deadline of 23 October 2026. Verify current TCF v2.4 policies/specifications and the certified CMP's current status before launch.
- Maintain equally accessible accept/reject controls, granular purposes, withdrawal, versioning and proof of choice.
- Do not load non-essential tags before the required consent signal.

## Publisher identity and privacy notice
Complete and legally review: controller's full legal name, registered address, privacy contact, purposes, legal bases, categories, recipients/processors, international transfers, retention, data subject rights and request channel. Do not publish invented identity details.
Assess GDPR territorial scope, ePrivacy rules by country, UK GDPR/PECR, Swiss FADP, Türkiye KVKK and other applicable local laws.

## Advertising and revenue
- No guaranteed advertising revenue exists.
- Do not show ads in private chat or pages where private communication is the primary purpose.
- Do not load AdSense before account/site approval, publisher ID, policy review and CMP readiness.
- Prime remains ad-free.
- Disclose affiliate links and sponsored placements clearly; do not imply endorsement.
- No paid tools, CMP subscriptions or API services before first revenue without separate budget approval.

## Languages and accessibility
Initial locale strategy: all 24 official EU languages plus Turkish and English, followed by high-reach global languages (Arabic, Chinese, Hindi, Japanese, Korean, Russian, Indonesian, Portuguese variants, etc.). Language selection must be user-controlled, browser-language suggested, and persist only as a preference. Do not claim a language is fully supported until all key UI, legal notices, help content and critical flows are professionally translated and tested.
