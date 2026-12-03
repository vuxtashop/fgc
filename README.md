# FGC Viagens — Sistema de Gestão de Excursões

Plataforma web desenvolvida em **Next.js 15 + TypeScript + Firebase (Firestore & App Hosting) + Genkit IA** para gestão completa de viagens rodoviárias da **FGC Viagens**, projetada com foco em familiaridade visual (estilo Planilha Viva), poucos cliques e máxima personalização de valores, assentos e relacionamentos entre clientes.

## Documentação de Contexto

- [Arquitetura e Funcionamento (`docs/ARQUITETURA_E_FUNCIONAMENTO.md`)](./docs/ARQUITETURA_E_FUNCIONAMENTO.md)
- [Auditoria Técnica e Correções de Bugs (`docs/AUDITORIA_E_CORRECOES.md`)](./docs/AUDITORIA_E_CORRECOES.md)
- [Firestore e Firebase App Hosting (`docs/FIRESTORE_E_APPHOSTING.md`)](./docs/FIRESTORE_E_APPHOSTING.md)
- [Guia Rápido do Usuário (`docs/GUIA_DO_USUARIO_FGC.md`)](./docs/GUIA_DO_USUARIO_FGC.md)

## Comandos

```bash
npm install         # Instala dependências
npm run dev         # Servidor de desenvolvimento (porta 9002)
npm run typecheck   # Verificação estrita TypeScript
npm run lint        # Verificação ESLint
npm run build       # Build de produção Next.js
```

## Deploy

O deploy para o **Firebase App Hosting** (`fgc-trips`) é acionado automaticamente a cada push validado na branch `main`.
