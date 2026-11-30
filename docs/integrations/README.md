# Integrações sociais — estado de validação

**Estado: bloqueadas para modo real.** Nenhuma conta OAuth está conectada e nenhum endpoint de publicação foi implementado.

A especificação exige validar políticas e documentação oficial antes de programar cada adaptador. Essa validação ainda precisa ser registrada para cada funcionalidade; os links são pontos de partida, não confirmação de que um recurso específico está permitido.

| Plataforma | Modo atual | Próxima validação |
|---|---|---|
| YouTube | Desconectada | OAuth, upload, Shorts, miniaturas, Analytics e políticas de retenção/derivação |
| Instagram | Desconectada | Elegibilidade da conta, permissões, publicação de Reels, insights e revisão do app |
| TikTok | Desconectada | Login Kit, Content Posting, consentimento, auditoria e fluxo alternativo manual |

Fontes oficiais:

- YouTube Data API: https://developers.google.com/youtube/v3; Analytics API: https://developers.google.com/youtube/analytics; Developer Policies: https://developers.google.com/youtube/terms/developer-policies
- Instagram Platform: https://developers.facebook.com/docs/instagram-platform/
- TikTok Content Posting API: https://developers.tiktok.com/products/content-posting-api/; Display API: https://developers.tiktok.com/products/display-api/

Até a revisão específica ser registrada, capacidades, armazenamento e combinações de dados devem permanecer bloqueados por padrão em modo real.
