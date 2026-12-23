# Personal To-Do (Todo.OS)

Aplicativo desktop de produtividade pessoal desenvolvido com **Electron**, **React** e **TypeScript**, estruturado em **Clean Architecture (POO + SOLID)** com persistência local em **SQLite** — sem servidores em background e sem ocupar portas TCP no sistema.

Projetado para rodar nativamente no **Ubuntu 20.04+** com inicialização automática no login (*XDG Autostart*), operação contínua em segundo plano (*System Tray*) e notificações nativas do sistema operacional.

---

## Funcionalidades (v1.0 MVP)

* **Visão Hoje (`TodayView`)**
  * Agrupamento inteligente em **Atrasadas**, **Janelas de Horário**, **Rotina Diária** e **Duração Livre & Pontuais**.
  * Detecção automática de **conflito/sobreposição** entre janelas de horário fixas.
  * Barra de progresso do dia, filtro rápido por categoria e atualização automática na virada da meia-noite.
  * Ação rápida **Mover p/ Hoje** para tarefas datadas atrasadas.
* **Visão Calendário (`CalendarView`)**
  * Alternância entre **Grade Mensal** e **Linha do Tempo Semanal**.
  * **Inspetor do Dia** lateral com listagem completa de compromissos e criação rápida já preenchida com a data selecionada.
* **Regras de Agendamento e Recorrência**
  * **Data Específica (`SINGLE_DATE`):** vinculada a uma data concreta; acumula em *Atrasadas* se não for concluída.
  * **Recorrente Diária (`DAILY`):** suporta recorrência **contínua** (sem data final) ou **até uma data limite** (`endDate`). Tarefas diárias não concluídas **não acumulam** para o dia seguinte na grade, preservando o registro histórico por ocorrência.
* **Alocação de Tempo Flexível**
  * **Janela de Horário Fixa (`FIXED_WINDOW`):** início e término (`HH:mm`), cálculo automático de duração e verificação de conflito.
  * **Duração Livre (`FLEXIBLE_DURATION`):** tempo estimado em minutos sem hora marcada.
  * **Sem Duração (`NONE`):** ideal para lembretes pontuais rápidos.
* **Subtarefas com Histórico Independente**
  * Checklist expansível inline no cartão da tarefa e editor com reordenação no modal.
  * O estado de conclusão de cada subtarefa é salvo por ocorrência/data — em tarefas diárias, o checklist reseta automaticamente a cada novo dia sem apagar o histórico anterior.
* **Categorias Personalizáveis**
  * CRUD completo com cor hexadecimal, seletor de ícones e proteção de integridade (impede exclusão de categorias vinculadas a tarefas).
  * Seed automático inicial (`Trabalho`, `Vida Pessoal`, `Estudos` e `Lazer`).
* **Integração Nativa no Linux (Ubuntu)**
  * **Autostart XDG:** gera/remove `~/.config/autostart/personal-todo-app.desktop` com flag `--hidden`.
  * **System Tray:** fechar a janela minimiza o app para a bandeja, mantendo o agendador ativo.
  * **Notificações Nativas:** motor `TaskScheduler` verifica lembretes múltiplos (ex.: *1 dia antes*, *1h antes*, *30 min antes*, *Na hora*) a cada 60 segundos e dispara alertas via `libnotify`.
  * **Tema Dark / Light:** interface minimalista de alto contraste construída em CSS Modules puro.

---

## Arquitetura e Engenharia

O projeto isola totalmente as regras de negócio de frameworks, interface gráfica e banco de dados:

```text
src/
├── core/                  # Domínio puro (sem Electron, React ou SQLite)
│   ├── entities/          # Category, Task, Subtask, Reminder, TaskOccurrence
│   ├── value-objects/     # LocalDate, TimeAllocation
│   ├── strategies/        # IScheduleStrategy, SingleDateSchedule, DailyRecurrenceSchedule
│   ├── contracts/         # Interfaces de repositórios e serviços (DIP / ISP)
│   ├── services/          # TaskScheduler
│   └── use-cases/         # Casos de uso (categories, tasks, occurrences, views)
├── main/                  # Processo Principal do Electron (Infraestrutura)
│   ├── database/          # SQLiteConnectionManager, SQLiteMigrationRunner, repositórios
│   ├── system/            # UbuntuAutostartService, ElectronNotifier, TrayManager
│   ├── ipc/               # Canais, schemas Zod e handlers tipados
│   ├── container.ts       # Composition Root (Injeção de Dependências)
│   └── index.ts           # Ciclo de vida, instância única e janelas
├── preload/               # Ponte segura (contextBridge -> window.todoApi)
├── shared/                # DTOs serializáveis compartilhados entre Main e Renderer
└── renderer/              # Interface React + CSS Modules
    └── src/
        ├── components/    # layout, tasks, calendar, categories
        ├── hooks/         # useTheme, useSystemStatus, useCategories, useTodayAgenda, useCalendarRange
        ├── pages/         # TodayView, CalendarView, CategoriesView
        ├── styles/        # tokens.css, global.css
        └── utils/         # dateUtils.ts
```

### Princípios SOLID aplicados
* **SRP:** entidades protegem invariantes (`TimeAllocation`, `Task`), `TaskScheduler` avalia disparos, `ElectronNotifier` entrega ao SO e os repositórios cuidam exclusivamente de SQL.
* **OCP / LSP:** novos padrões de recorrência (semanal, mensal, dias úteis) podem ser adicionados implementando `IScheduleStrategy` e registrando na `ScheduleStrategyFactory`, sem alterar `Task` nem os casos de uso.
* **ISP / DIP:** casos de uso dependem apenas de contratos enxutos (`ITaskRepository`, `IOccurrenceRepository`, `ICategoryRepository`, `INotifier`, `IAutostartService`), viabilizando testes unitários em memória e troca transparente de motor de persistência.

---

## Stack Tecnológica

* **Runtime Desktop:** Electron + TypeScript + `electron-vite`
* **Frontend:** React 18 + CSS Modules (sem frameworks CSS externos) + `lucide-react` + `date-fns`
* **Persistência:** SQLite local via `better-sqlite3` (`WAL` mode + `foreign_keys = ON`)
* **Validação de Fronteira IPC:** Zod
* **Testes:** Vitest (unitários do Core + integração SQLite `:memory:`)
* **Empacotamento:** `electron-builder` (`.AppImage` / `.deb`)

---

## Pré-requisitos (Ubuntu 20.04+)

* **Node.js 20+**
* **Ferramentas de compilação C++20** (necessárias no Ubuntu 20.04 para compilar `better-sqlite3` contra a GLIBC 2.31):

```bash
sudo apt update
sudo apt install -y build-essential python3 gcc-10 g++-10
```

---

## Instalação e Desenvolvimento

1. **Clone o repositório e instale as dependências:**
   ```bash
   git clone <url-do-repositorio> personal-todo-app
   cd personal-todo-app
   npm install --ignore-scripts=false
   ```

2. **Compile o `better-sqlite3` para a ABI do Electron:**
   ```bash
   npm run rebuild:electron
   ```

3. **Inicie o ambiente de desenvolvimento (com Hot Reload):**
   ```bash
   npm run dev
   ```

O banco SQLite de desenvolvimento é criado automaticamente em `~/.config/personal-todo-app/personal-todo.db`.

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Executa o aplicativo em modo de desenvolvimento (`electron-vite dev`) |
| `npm run typecheck` | Executa checagem de tipos separada para `node` (Main/Core) e `web` (Renderer) |
| `npm test` | Roda todos os testes unitários da camada `core/` no Vitest (sem banco/Electron) |
| `npm run rebuild:electron` | Remove `prebuilds` e compila `better-sqlite3` com `gcc-10`/`g++-10` para o Electron |
| `npm run build` | Valida tipos e gera os bundles de produção em `out/` |
| `npm run build:appimage` | Empacota o `.AppImage` em `dist/` |
| `npm run build:deb` | Empacota o instalador `.deb` em `dist/` |
| `npm run build:linux` | Gera ambos os artefatos Linux (`.AppImage` e `.deb`) |
| `npm run deploy:local` | Gera o `.AppImage` e atualiza atomicamente `~/Applications/personal-todo-app.AppImage` |

### Rodando os testes de integração do SQLite
Os testes de integração executam os repositórios reais em SQLite `:memory:`. Caso o `better-sqlite3` esteja compilado para a ABI do Electron, recompile para o Node antes de rodar o Vitest (e rode `npm run rebuild:electron` ao voltar para o Electron):

```bash
rm -rf node_modules/better-sqlite3/prebuilds
CC=gcc-10 CXX=g++-10 npm run build-release --prefix node_modules/better-sqlite3
RUN_SQLITE_TESTS=1 npx vitest run tests/integration/SQLiteRepositories.test.ts
```

---

## Empacotamento e Atualização Local

Para instalar o `.AppImage` no menu de aplicações do Ubuntu e atualizar versões futuras (`v1.1`, `v2.0`, etc.) preservando o banco SQLite, consulte o guia dedicado em [`RELEASE_GUIDE.md`](./RELEASE_GUIDE.md).

---

## Roadmap (Próximas Versões)

* **v1.1:** Prioridades (`Priority` Value Object), botão **Pular hoje** (`SKIPPED`) para tarefas diárias, contador de sequências (*streaks*) e atalho global de captura rápida (`Ctrl+Shift+Space`).
* **v1.2:** Recorrências avançadas (dias da semana, intervalos e mensais), arrastar e soltar (*drag-and-drop*) no calendário, tela de **Arquivadas** (restaurar/excluir) e ação de *snooze* nas notificações.
* **v2.0:** Timer / Pomodoro acoplado à duração estimada, filtro por nível de energia/foco, sistema de tags (`N:N`) e backup/restauração do arquivo `.db` pela interface.