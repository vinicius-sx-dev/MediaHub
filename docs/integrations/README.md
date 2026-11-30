# Integrações sociais — validação antes do modo real

**Estado: desconectadas.** Nenhuma conta OAuth foi ligada, nenhuma publicação real foi implementada.

| Plataforma | Validação que falta |
|---|---|
| YouTube | OAuth, upload, Shorts, capas, Analytics, políticas de retenção e derivação |
| Instagram | Tipo de conta elegível, permissões, publicação Reels, Insights e revisão |
| TikTok | Login Kit, Content Posting, consentimento, auditoria e fluxo manual alternativo |

Fontes oficiais:

- YouTube: https://developers.google.com/youtube/v3 ; Analytics: https://developers.google.com/youtube/analytics ; Developer Policies: https://developers.google.com/youtube/terms/developer-policies
- Instagram: https://developers.facebook.com/docs/instagram-platform/
- TikTok Content Posting: https://developers.tiktok.com/products/content-posting-api/ ; Display API: https://developers.tiktok.com/products/display-api/

Esses links são pontos de partida, não evidência de que um endpoint ou permissão esteja aprovado. Antes de codificar cada adaptador, documentar capacidades por tipo de conta, scopes, requisitos de auditoria, quotas, métricas e política de uso/retenção. Bloquear coleta, combinação e envio a IA quando a permissão correspondente não estiver confirmada.
