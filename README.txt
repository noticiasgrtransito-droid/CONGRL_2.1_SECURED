CON - Central Operacional News (CON) - versão gerada com as 14 solicitações aplicadas.

Resumo das alterações:
1) Login: credenciais não aparecem no HTML; client-side ofuscado com SHA-256 (adm:adm).
2) CSV: export seguro (remove HTML e remove fórmulas potencialmente perigosas).
3) PDF/Impressão: estilos de impressão adicionados; botão usa print do navegador (jsPDF pode ser integrado).
4) Fontes de Busca: modal com fontes incluído.
5) Rodovia: select de rodovias deduplicado.
6) Previsão do tempo: agendada para atualizar a cada 30 minutos (placeholder, substitua por API real via proxy).
7-13) Concessionárias atualizadas/incluídas (Arteris/Regis, SPMAR, ECOVIAS, DER, Rodovias do Tietê, CET, DER WebRota).
14) CAD/Alertas: cartão de alertas com esqueleto que consulta fontes (requer proxy/CORS para funcionar em produção).

Notas:
- Para produção, configure um proxy (Cloudflare Worker ou backend) para evitar CORS nas fontes oficiais e proteger chaves.
- Login client-side é ofuscado, mas não substitui autenticação server-side.
