# Guia da Inteligência Artificial (TrackerBot)
*ESTE DOCUMENTO SERVE COMO MEMÓRIA PERMANENTE E GUIA DE ARQUITETURA PARA FUTURAS SESSÕES DA IA.*

## 👁️ Visão Geral e Paradigma
O TrackerBot (Backend) foi desenvolvido seguindo o paradigma **Headless** (desacoplado do Frontend) e foca em máxima escalabilidade no formato **SaaS Multi-Tenant**.
- **Tech Stack:** NestJS, TypeScript, Prisma (PostgreSQL), BullMQ (Redis), `@whiskeysockets/baileys` e Socket.io.

## 🏗️ Padrões de Arquitetura Implementados

### 1. Injeção de Dependência e Padrão Strategy (Flow)
Para evitar um If/Else gigante (Spaghetti Code) em fluxos de atendimento, utilizamos o padrão Strategy. 
A pasta `src/bot/flow/handlers/` possui classes isoladas para cada Ação:
- `TextHandler`, `OptionsHandler`, `InputHandler`, `ConditionHandler`, `HttpRequestHandler`, `DelayHandler`.
Todos implementam a `IHandler` e o `HandlerFactory` decide em tempo de execução quem processará o NÓ do fluxo.

### 2. Mensageria Abstrata (MessageProvider)
O Bot **não depende** diretamente do pacote Baileys. Existe a interface `IMessageProvider` que assina os contratos `connect`, `sendMessage`, `onMessage`, etc. Hoje o provider oficial é o `baileys.provider.ts`, mas amanhã a plataforma pode conectar à API Oficial (Cloud Meta) apenas criando um novo Provider, sem mexer na lógica do Bot.

### 3. Paralelismo com BullMQ (Filas)
Mensagens do cliente para o Bot, e do Bot para o Cliente NÃO trafegam direto na thread principal.
Elas caem nos Workers do BullMQ (`incoming-message.worker` e `outgoing-message.worker`).
**Regra de Ouro:** O Bot não responde com atrasos segurando a rede. O `OutgoingWorker` possui `delayMs` embutido para *simular digitação humana* sem prender o Backend.

### 4. Proteção contra Rate Limits e Formatação Meta (XMPP)
- **Sopa de IDs (c.us / g.us)**: A engine usa o `src/whatsapp/helpers/jid.helper.ts` (JidHelper) universalmente antes do Baileys enviar uma mensagem para garantir que a sujeira de sistemas antigos (`@c.us`) não quebre o envio XMPP da biblioteca atual (`@s.whatsapp.net`).
- **Race Conditions**: O acesso ao WhatsApp Web socket é chaveado. Requests seguidos na API `/instances` ignoram instâncias já rodando em cache.
- **FailSafe do LogOut**: Exclusão física da sessão `.sessions/Id` com `fs.rmSync` caso um logout pela API da Meta trave no Baileys.

---

## 🔌 Core APIs (Para Integração do Frontend)

O Painel (Admin) consome a API REST na porta `3000`. Principais Pilares:

1. **Gestão de Instâncias (`/instances`)**
   - Retorna as conexões (Celulares pareados) das contas. Rotas limpas para `[DELETE] /:id` (Exclusão total).

2. **Criação Visual de Chatbots (`/flows`)**
   - O React Flow / React Nodes deve enviar no `[POST] /flows` propriedades estritas via `jsonContent`.

3. **Monitoramento LiveChat (`/messages` & WebSockets)**
   - O Frontend pode buscar paginado via `GET /messages/user/...` o histórico de conversa.
   - O Frontend deve ouvir via `Socket.IO (EventsGateway)` o evento: `new_message` que envia payload das mensagens recebidas e ativadas na rede, para renderizar tempo real os balões do chat.
   - O Atendente envia `[POST] /messages/send` para furar o protocolo Bot e falar direto via Dashboard.

4. **Escalabilidade (`/metrics` & `/users`)**
   - `/metrics/dashboard` devolve números relâmpago `COUNT` parciais pro Frontend (SaaS Like).
   - `/users` possui paginação `?limit=20&page=1` e query args `?search=String` pro Frontend montar Lista de CRM.

---
## 🚨 REGRAS PARA AS PRÓXIMAS IA/SESSÕES
Ao assumir o controle deste repositório num novo chat, a IA DEVE:
1. **NÃO QUEBRAR** as interfaces de Typagem Restrita. (Ex: O `SessionManager` e `Worker` respeitam a estrita Media type: `{ url: string; type: string; ptt?: boolean }`).
2. Se criar novos Handlers para o Flow, atualizar o Schema Zod, atualizar a `AnyFlowStep` do types.ts e atracar no Factory.
3. Tratamento de Arquivos/Anexos recebidos ainda não possuem Downloader/Armazenamento persistente no S3 interno (Evolução Futura).
