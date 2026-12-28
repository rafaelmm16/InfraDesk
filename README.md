# InfraDesk

Plataforma full-stack em TypeScript para **inventário de computadores integrado ao Active Directory (CMDB)**, **coleta de telemetria e ociosidade de estações** (evolução do projeto *Idlewatch*) e **atendimento de chamados com controle de SLA, gestão de usuários (RBAC) e auditoria**.

O console web conta com **autenticação real via JWT** conectada à API REST + WebSocket (`Fastify` + `SQLite`) e suporte opcional a sandbox local para demonstração estática no **GitHub Pages**.

[![Monitor ao vivo do InfraDesk](./docs/preview.png)](https://rafaelmm16.github.io/InfraDesk/)

> Demonstração ao vivo disponível em **[rafaelmm16.github.io/InfraDesk](https://rafaelmm16.github.io/InfraDesk/)**.

---

## Arquitetura

```mermaid
flowchart LR
  subgraph Parque["Estações & Servidores"]
    AgentTS["Agente CLI (Node.js / Win32)"]
    AgentPS["Script AD / WinRM (PowerShell)"]
  end

  subgraph Backend["API Backend (Fastify + Zod + SQLite WAL)"]
    API["REST API + Auth JWT & RBAC"]
    Users["Gestão de Usuários & Sessões"]
    SLA["Correlação & Cálculo de SLA"]
    WS["WebSocket (/api/ws)"]
    Prom["OpenMetrics (/metrics)"]
  end

  subgraph Web["Console Operacional (Next.js + Tailwind)"]
    UI["Login, Inventário AD, Chamados, Usuários & Auditoria"]
  end

  AgentTS -- "POST /api/telemetry/ingest" --> API
  AgentPS -- "POST /api/assets/sync-ad" --> API
  API --> Users
  API --> SLA
  SLA --> WS
  WS --> UI
  UI -- "Bearer JWT" --> API
```

| Diretório | Escopo | Stack |
| :--- | :--- | :--- |
| [`backend/`](./backend) | API REST, WebSockets, autenticação JWT (`HS256` + `scrypt`), CRUD de usuários, RBAC em 4 perfis, cálculo de SLA, abertura automática de incidentes e `/metrics` | Node.js 24+, Fastify 5, `node:sqlite`, Zod |
| [`agent/`](./agent) | Coletor multiplataforma (`--once` ou contínuo) + script PowerShell para varredura de Unidades Organizacionais (`Get-ADComputer` + CIM/WinRM) | TypeScript, `node:os`, PowerShell, `GetLastInputInfo` |
| [`frontend/`](./frontend) | Dashboard Bento de monitoramento ao vivo, rail lateral colapsável, matriz de status por OU, gráfico de perfil de carga, gestão de usuários (RBAC), portal do solicitante, tema claro/escuro e exportação CSV | Next.js 16, React 19, Tailwind CSS v4 |

---

## Funcionalidades principais

- **Autenticação JWT & Gestão de Usuários:** login real com sessão persistida, registro de último acesso (`lastLoginAt`), troca da própria senha, redefinição administrativa de credenciais, ativação/desativação imediata de contas (invalidando sessões ativas) e trava de segurança contra remoção/desativação do último administrador ativo.
- **Controle de acesso (RBAC em 4 níveis):**
  - `admin` — acesso completo ao **Monitor ao vivo**, inventário, chamados, trilha de auditoria, painel **Usuários & permissões** e reset do banco de dados.
  - `technician` — operação técnica de inventário, sincronização Active Directory, ingestão de telemetria e atendimento de toda a fila de chamados.
  - `requester` (*Solicitante / Colaborador*) — portal enxuto focado em **Meus Chamados**, permitindo abrir e acompanhar apenas as próprias solicitações (sem acesso a notas internas da TI ou dados de infraestrutura).
  - `viewer` — perfil de auditoria e governança somente-leitura (`HTTP 403` em rotas mutáveis).
- **Inventário Active Directory & Ociosidade:** organização por *Distinguished Name* (`OU=...`), patrimônio, hardware, processos de maior consumo e tempo de inatividade da sessão do usuário.
- **Correlação automática de incidentes:** leituras de telemetria acima do limiar crítico (`CPU >= 92%`, `RAM >= 94%` ou `Disco >= 92%`) marcam o host em alerta e abrem automaticamente um chamado `P1` vinculado ao equipamento caso não haja incidente aberto.
- **Gestão de SLA:** cálculo de vencimento por prioridade (`2h`, `8h`, `24h`, `48h`) com acompanhamento de chamados no prazo, em risco (restante ≤ 25% da janela) e violados, em visualização de lista ou colunas.
- **Auditoria e métricas:** histórico cronológico em `audit_logs` (incluindo eventos de login, usuários e reset) e exportação no padrão Prometheus em `GET /metrics`.

---

## Execução local

### Com Docker Compose

```bash
docker compose up --build -d
```

- Console Web: `http://localhost:3000`
- API / Healthcheck: `http://localhost:3333/api/health`
- Métricas Prometheus: `http://localhost:3333/metrics`

### Ambiente de desenvolvimento (Node.js 24+)

```bash
# Instalar dependências
npm run install:all

# Subir API (porta 3333)
npm run dev:backend

# Subir interface web (porta 3000)
npm run dev:frontend

# Coletar telemetria real da estação local e enviar à API
npm run agent:once
```

---

## Inicialização e reset do banco de dados

Por padrão, o banco SQLite (`backend/data/infradesk.db`) é inicializado **limpo para uso real** (sem máquinas ou chamados fictícios), criando apenas a conta inicial de administrador:

| Papel | E-mail | Senha inicial | Escopo |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@infradesk.dev` | `Admin@2026` | Conta inicial criada no banco limpo |

> Ao alterar a senha padrão do administrador pelo painel, o atalho rápido dessa conta deixa de ser exibido automaticamente na tela de login.

Caso deseje zerar o banco novamente ou carregar dados fictícios de demonstração via CLI (ou pelo botão **Resetar banco** em *Usuários & permissões*):

```bash
# Zerar o banco para produção (remove ativos/chamados e mantém apenas 1 Admin limpo)
npm run db:reset

# Opcional: popular o banco com dados de demonstração e os 4 perfis de teste
npm run db:seed-demo
```

Contas disponíveis no modo de demonstração (`db:seed-demo` ou *Sandbox* na tela de login):

| Papel | E-mail | Senha |
| :--- | :--- | :--- |
| `admin` | `admin@infradesk.dev` | `Admin@2026` |
| `technician` | `tech@infradesk.dev` | `Tech@2026` |
| `requester` | `solicitante@infradesk.dev` | `User@2026` |
| `viewer` | `auditor@infradesk.dev` | `Audit@2026` |

---

## Testes e build

```bash
npm test
npm run build
```

---

## Deploy no GitHub Pages

O workflow [`.github/workflows/pages.yml`](./.github/workflows/pages.yml) gera a exportação estática com `basePath` dinâmico a partir do nome do repositório. Em `Settings → Pages → Build and deployment → Source`, selecione **GitHub Actions**.

---

## Licença

Distribuído sob a licença [MIT](./LICENSE). Desenvolvido por [Rafael Merlo Mendes](https://github.com/rafaelmm16).
