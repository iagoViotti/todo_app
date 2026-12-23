# Manual de Atualização e Deploy Local (AppImage — Ubuntu 20.04)

Este guia descreve o fluxo seguro para publicar novas versões (`v1.1`, `v2.0`, `v3.0`, etc.) do **Personal To-Do** na máquina local, preservando o banco SQLite, o atalho do menu de aplicações e o autostart do Ubuntu.

---

## 1. Onde ficam os arquivos em produção

O aplicativo separa **executável** de **dados persistidos**, permitindo substituir o AppImage livremente sem apagar suas tarefas:

| Item | Caminho no Ubuntu | Comportamento ao atualizar |
| :--- | :--- | :--- |
| **Executável (nome fixo)** | `~/Applications/personal-todo-app.AppImage` | Substituído atomicamente pelo `deploy:local` |
| **Ícone do menu** | `~/Applications/personal-todo-app.png` | Atualizado automaticamente a partir de `build/icon.png` |
| **Banco de dados (Produção)** | `~/.config/Personal To-Do/personal-todo.db` | **Intacto** (migrations novas rodam automaticamente) |
| **Banco de dados (Dev)** | `~/.config/personal-todo-app/personal-todo.db` | Isolado do banco de produção |
| **Atalho do Menu** | `~/.local/share/applications/personal-todo-app.desktop` | Fixo (criado uma única vez) |
| **Autostart XDG** | `~/.config/autostart/personal-todo-app.desktop` | Fixo (aponta para o AppImage de nome fixo) |

---

## 2. Regras antes de gerar uma nova versão

### A. Mudanças no banco de dados (Migrations)
Nunca edite uma migration já executada (`001_initial_schema.sql`). Para qualquer alteração de schema:
1. Crie um novo arquivo sequencial em `src/main/database/migrations/sqlite/` (ex.: `002_add_priorities.sql`).
2. Use comandos seguros e compatíveis com dados existentes (ex.: `ALTER TABLE ... ADD COLUMN ... DEFAULT ...`).
3. Na primeira abertura da nova versão, o `SQLiteMigrationRunner` detecta o arquivo novo, executa em transação e registra na tabela `schema_migrations`.

### B. Ícones
Se alterar o visual dos ícones:
* **Ícone do app / Dock / Menu:** `build/icon.png` (`512x512` px, PNG transparente).
* **Ícone da bandeja (System Tray):** `resources/tray-icon.png` (`32x32` ou `64x64` px, alto contraste).

### C. Restrição do Ubuntu 20.04 (GLIBC 2.31 + C++20)
O Ubuntu 20.04 utiliza **GLIBC 2.31**, incompatível com os pré-compilados padrão do `better-sqlite3` (GLIBC 2.33+). Por isso, os scripts de build sempre removem `node_modules/better-sqlite3/prebuilds` e compilam localmente usando `gcc-10` e `g++-10`.

---

## 3. Passo a passo para publicar uma atualização (v2, v3, ...)

### Passo 1 — Validar código e testes
Antes de empacotar, valide a tipagem e a suíte do núcleo:

```bash
npm run typecheck
npm test
```

*(Opcional — testar a integração SQLite no Vitest antes do build:)*
Como o Vitest roda na ABI do Node e o app na ABI do Electron, se quiser rodar o teste de integração do SQLite:

```bash
rm -rf node_modules/better-sqlite3/prebuilds
CC=gcc-10 CXX=g++-10 npm run build-release --prefix node_modules/better-sqlite3
RUN_SQLITE_TESTS=1 npx vitest run tests/integration/SQLiteRepositories.test.ts
```

### Passo 2 — Atualizar a versão no `package.json`
Incremente o campo `"version"` seguindo versionamento semântico (`MAJOR.MINOR.PATCH`):
* `1.0.1` — correção de bug.
* `1.1.0` — nova funcionalidade compatível (ex.: prioridades, streaks).
* `2.0.0` — mudança estrutural grande.

### Passo 3 — Encerrar a instância em execução e fazer backup do banco
1. Clique no ícone do **Personal To-Do** na barra superior do Ubuntu e selecione **Sair completamente**.
2. Confirme que não há processo rodando:
   ```bash
   pgrep -af personal-todo-app
   ```
3. *(Recomendado sempre que houver nova migration SQL)* Faça uma cópia de segurança do banco:
   ```bash
   mkdir -p ~/Backups/personal-todo
   cp "$HOME/.config/Personal To-Do/personal-todo.db" \
      "$HOME/Backups/personal-todo/personal-todo-$(date +%Y%m%d-%H%M%S).db"
   ```

### Passo 4 — Compilar e aplicar a atualização
Execute o comando único de deploy local na raiz do projeto:

```bash
npm run deploy:local
```

Esse comando executa automaticamente:
1. Limpeza dos `prebuilds` incompatíveis do `better-sqlite3`.
2. `npm run typecheck` e `electron-vite build`.
3. Compilação nativa com `gcc-10`/`g++-10` e empacotamento do `.AppImage`.
4. Cópia para `.tmp`, aplicação de `chmod +x` e substituição atômica (`mv -f`) em `~/Applications/personal-todo-app.AppImage`.
5. Atualização do ícone em `~/Applications/personal-todo-app.png`.

### Passo 5 — Validar a nova versão
1. Abra o **Personal To-Do** pelo menu de aplicações do Ubuntu.
2. Confirme no rodapé da barra lateral que o status do banco está **online**.
3. Verifique que suas categorias, tarefas e histórico continuam intactos (e que novas features/migrations entraram corretamente).
4. Feche a janela pelo `X` e confirme que o ícone permanece ativo no *System Tray*.

---

## 4. Rollback rápido (em caso de problema)

Se uma versão nova apresentar bug ou falha em alguma migration:

1. Encerre o app (**Sair completamente** no Tray).
2. Restaure o backup do banco feito no Passo 3:
   ```bash
   cp ~/Backups/personal-todo/personal-todo-YYYYMMDD-HHMMSS.db \
      "$HOME/.config/Personal To-Do/personal-todo.db"
   rm -f "$HOME/.config/Personal To-Do/personal-todo.db-wal" \
         "$HOME/.config/Personal To-Do/personal-todo.db-shm"
   ```
3. Volte ao commit anterior no Git (`git checkout <tag-ou-commit>`) e rode `npm run deploy:local`.

---

## 5. Setup inicial do atalho no Menu (executar apenas 1 vez por máquina)

Caso esteja instalando em um novo Ubuntu 20.04 pela primeira vez:

```bash
mkdir -p ~/Applications
npm run deploy:local

cat << EOF > ~/.local/share/applications/personal-todo-app.desktop
[Desktop Entry]
Type=Application
Name=Personal To-Do
Comment=Gerenciador pessoal de tarefas, rotinas e calendário
Exec="$HOME/Applications/personal-todo-app.AppImage"
Icon=$HOME/Applications/personal-todo-app.png
Terminal=false
Categories=Utility;Office;
StartupWMClass=personal-todo-app
EOF

update-desktop-database ~/.local/share/applications/
```

---

## 6. Diagnóstico rápido de erros comuns

* **`GLIBC_2.33 not found`:** o pacote `better-sqlite3` usou o binário pré-compilado. Garanta que `node_modules/better-sqlite3/prebuilds` foi removido e que o build rodou com `CC=gcc-10 CXX=g++-10 npm_config_build_from_source=true`.
* **`NODE_MODULE_VERSION mismatch` em `npm run dev`:** o binário do `better-sqlite3` ficou compilado para o Node (após rodar testes de integração no Vitest). Execute `npm run rebuild:electron` antes de rodar `npm run dev`.
* **`Text file busy` durante `deploy:local`:** a instância anterior do AppImage ainda estava aberta em segundo plano na bandeja. Encerre via **Sair completamente** no Tray e rode o comando novamente.