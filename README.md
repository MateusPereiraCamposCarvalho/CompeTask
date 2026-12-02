# ✅ CompeTask

**Aplicativo de gestão de tarefas com comunidades, check-ins, ranking e lembretes**

Projeto prático desenvolvido no CEFET-MG.

- 🎥 Vídeo de apresentação: _[adicionar link]_
- 📊 Slides de apresentação: _[adicionar link]_
- 📄 Documentação do projeto: _[adicionar link]_
- 🌐 API em produção: https://competask.onrender.com

**Contatos:** _[e-mail / Instagram / GitHub dos integrantes]_

---

## 📌 Sumário

- [📖 Sobre o Projeto](#-sobre-o-projeto)
- [❗ Problema e Motivação](#-problema-e-motivação)
- [💡 Proposta de Solução](#-proposta-de-solução)
- [🚀 Principais Funcionalidades](#-principais-funcionalidades)
- [🧩 Arquitetura do Sistema](#-arquitetura-do-sistema)
- [🛠️ Tecnologias Utilizadas](#️-tecnologias-utilizadas)
- [📡 Principais Endpoints da API](#-principais-endpoints-da-api)
- [🔐 Segurança do Sistema](#-segurança-do-sistema)
- [📁 Estrutura do Repositório](#-estrutura-do-repositório)
- [▶️ Como Executar o Projeto](#️-como-executar-o-projeto)
- [🔑 Variáveis de Ambiente](#-variáveis-de-ambiente)
- [📱 Gerando o App Android](#-gerando-o-app-android)
- [🧪 Testes](#-testes)
- [🎓 Contexto Acadêmico](#-contexto-acadêmico)
- [👨‍💻 Autores](#-autores)

---

## 📖 Sobre o Projeto

O **CompeTask** é um aplicativo para organizar tarefas e manter a constância nos estudos e no trabalho, combinando **produtividade pessoal** com **motivação coletiva**. O usuário cria e acompanha suas próprias tarefas, usa um cronômetro para registrar o tempo de execução e pode entrar em **comunidades**, onde as tarefas são compartilhadas, os membros comprovam a execução por meio de **check-ins com foto** e disputam posições em um **ranking**.

O sistema é composto por uma API REST (Spring Boot) e um aplicativo híbrido (Ionic + Angular + Capacitor) que roda no navegador e como app Android, com lembretes por **notificações locais** e **push (Firebase Cloud Messaging)**.

## ❗ Problema e Motivação

Organizar a rotina sozinho costuma falhar por falta de constância e de cobrança. Entre os problemas mais comuns:

- Tarefas espalhadas em anotações, mensagens e na memória;
- Esquecimento de prazos e falta de lembretes confiáveis;
- Pouca visibilidade do tempo realmente gasto em cada atividade;
- Ausência de motivação e de comprovação em tarefas feitas em grupo;
- Dificuldade de manter hábitos sem acompanhamento de outras pessoas.

## 💡 Proposta de Solução

O CompeTask reúne em um só lugar:

- 📝 **Tarefas pessoais** com prioridade, data de realização e lembrete;
- ⏱️ **Cronômetro** para medir o tempo de execução de cada tarefa;
- 👥 **Comunidades** públicas ou privadas com tarefas compartilhadas, chat e ranking;
- 📸 **Check-ins com foto** que comprovam a conclusão de tarefas da comunidade;
- 🔥 **Streak** (sequência de dias com atividade) para incentivar a constância;
- 🔔 **Lembretes** locais e por push, mesmo com o app fechado.

## 🚀 Principais Funcionalidades

### 👤 Usuários
- Cadastro, login e verificação de e-mail disponível
- Sessão persistente com renovação automática do acesso (token de sessão válido por 30 dias)
- Edição de perfil, foto (com ajuste/recorte) e exclusão de conta
- A exclusão desativa a conta. Para restaurá-la, cadastre o mesmo e-mail, confirme a restauração e informe a senha anterior; os dados existentes são preservados. Não há recuperação de senha por e-mail.
- Streak diário de atividade

### 📝 Tarefas pessoais
- Criação, edição e exclusão de tarefas
- Prioridade, data de realização, descrição e lembrete (data e hora)
- Marcação de conclusão (cancela o lembrete e remove notificações pendentes)
- Visualização por dia, com abas para todos os dias do mês e navegação entre meses

### ⏱️ Cronômetro
- Iniciar, pausar e retomar a contagem de tempo
- Tempo de execução salvo na própria tarefa

### 👥 Comunidades
- Comunidades **públicas** (entrada direta) e **privadas** (código e senha de acesso)
- Criação, edição e exclusão, com foto
- Tarefas compartilhadas entre os membros
- **Aba Membros**: lista de membros ativos, administrador em destaque e pontuação
- Saída da comunidade (o administrador não pode sair); o histórico de mensagens é preservado
- **Chat em tempo real** via WebSocket, com indicação de autores que já saíram
- **Ranking** por período: semanal, mensal e anual

### 📸 Check-ins
- Comprovação de tarefas da comunidade com descrição e foto
- Fotos armazenadas no Cloudinary
- Check-in remove a notificação pendente da tarefa e pontua no ranking

### 🔔 Notificações e lembretes
- Notificações em tempo real e histórico com marcação de lida
- **Notificações locais** agendadas no Android (funcionam offline)
- **Push via Firebase Cloud Messaging**, com reenvio automático por até uma hora em caso de falha
- Controle para não exibir o mesmo lembrete duas vezes (push e local)

## 🧩 Arquitetura do Sistema

O backend segue uma arquitetura em camadas:

```
Controller  →  recebe as requisições HTTP
Service     →  regras de negócio
Repository  →  persistência (Spring Data JPA)
DTOs        →  transferência segura de dados
Security    →  autenticação JWT e filtros
WebSocket   →  chat em tempo real (STOMP)
```

O frontend é organizado em **páginas** (rotas com carregamento sob demanda), **serviços** (consumo da API, push, lembretes, sessão), **modelos**, **interceptors** (autenticação e indicador de carregamento) e **guards** (controle de sessão).

```
App Ionic/Angular (web + Android)
        │  HTTP (REST) + WebSocket (STOMP)
        ▼
API Spring Boot ──► PostgreSQL
        ├──► Cloudinary (imagens)
        └──► Firebase Cloud Messaging (push)
```

## 🛠️ Tecnologias Utilizadas

### 🔙 Backend
- Java 21
- Spring Boot 3.5
- Spring Web, Spring Validation
- Spring Data JPA + Hibernate
- Spring Security + JWT (jjwt)
- Spring WebSocket (STOMP)
- PostgreSQL (driver MySQL também disponível no `pom.xml`)
- Cloudinary (armazenamento de imagens)
- Firebase Admin SDK (push)
- springdoc-openapi (Swagger UI)
- Lombok, Maven (wrapper incluído)
- Docker

### 🔜 Frontend
- Ionic 8 + Angular 20
- TypeScript
- Capacitor 8 (Android): Câmera, Notificações Locais, Push Notifications, Haptics, Keyboard, Status Bar
- STOMP.js + SockJS (chat em tempo real)
- RxJS
- SCSS

## 📡 Principais Endpoints da API

Todos sob o prefixo `/api/v1`. Exceto login, cadastro, renovação/saída de sessão e verificação de e-mail, todos exigem autenticação (`Authorization: Bearer <token>`).

| Recurso | Endpoints |
| --- | --- |
| **Usuários** (`/usuarios`) | `POST /` (cadastro) · `POST /login` · `POST /sessao/renovar` · `POST /sessao/sair` · `GET /checkEmail` · `GET /me` · `PUT /me` · `PATCH /me/foto` · `PATCH /me/excluir` |
| **Tarefas** (`/tarefas`) | `GET /minhas` · `GET /{id}` · `POST /` · `PUT /{id}` · `DELETE /{id}` · `PATCH /conclusao/{id}` · `PATCH /timer/{id}` · `POST /comunidade` |
| **Comunidades** (`/comunidades`) | `GET /` · `GET /publicas` · `GET /minhas` · `POST /` · `PUT /{id}` · `DELETE /{id}` · `PATCH /foto/{id}` · `POST /entrar/{id}` · `POST /entrar-privada` · `GET /{id}/acesso` · `GET /{id}/membros` · `DELETE /{id}/membros/me` · `GET /{id}/tarefas` · `GET /{id}/ranking` · `GET /{id}/mensagens` |
| **Check-ins** (`/checkins`) | `POST /` · `POST /imagens` · `GET /comunidade/{id}` · `DELETE /{id}` |
| **Notificações** (`/notificacoes`) | `GET /` · `PATCH /{id}/lida` · `POST /dispositivos` · `DELETE /dispositivos` |

- **WebSocket (chat):** endpoint `/ws-chat`, destinos de aplicação com prefixo `/app` e tópicos com prefixo `/topico`.
- A coleção de requisições para testar a API no [Insomnia](https://insomnia.rest/) está em [`competask_insomnia.yaml`](competask_insomnia.yaml).

## 🔐 Segurança do Sistema

- 🔒 Autenticação com **JWT** e token de sessão renovável (revogado no logout)
- 🧾 Identidade do usuário obtida do token, nunca de IDs enviados pelo cliente
- ✔️ Validação de dados no backend
- 🛡️ Regras de negócio aplicadas no servidor (por exemplo, o administrador não pode sair da comunidade e só membros ativos acessam dados dela)
- 🧱 Uso de DTOs para não expor dados sensíveis
- 🔑 Segredos (JWT, Cloudinary, banco, credenciais do Firebase) lidos de **variáveis de ambiente**, nunca versionados

## 📁 Estrutura do Repositório

```
CompeTask/
├── competask_insomnia.yaml          # Coleção de requisições da API
├── pp_competask_backend/
│   └── pp_competask/                # API Spring Boot
│       ├── Dockerfile
│       ├── pom.xml
│       └── src/main/java/br/cefetmg/pp_competask/
│           ├── config/              # WebSocket
│           ├── controller/          # Endpoints REST
│           ├── dto/                 # Objetos de transferência
│           ├── model/               # Entidades JPA
│           ├── repository/          # Repositórios Spring Data
│           ├── security/            # JWT e Spring Security
│           └── service/             # Regras de negócio
└── pp_competask_frontend/           # App Ionic + Angular
    ├── android/                     # Projeto Android (Capacitor)
    └── src/app/
        ├── pages/                   # Telas (login, tarefas, comunidades, timer...)
        ├── services/                # Consumo da API, push, lembretes, sessão
        ├── models/                  # Interfaces de dados
        └── components/              # Componentes reutilizáveis
```

## ▶️ Como Executar o Projeto

### 📋 Pré-requisitos

- Java 21+
- Node.js (LTS) e npm
- Ionic CLI (`npm install -g @ionic/cli`)
- PostgreSQL
- Conta no [Cloudinary](https://cloudinary.com/) (upload de imagens)
- Git
- _(Opcional)_ Android Studio e um projeto no Firebase, para gerar o app Android com push

### 1. Clonar o repositório

```bash
git clone <url-do-repositorio>
cd CompeTask
```

### 2. Banco de dados

Crie o banco no PostgreSQL:

```sql
CREATE DATABASE pp_bd_competask;
```

As tabelas são criadas automaticamente pelo Hibernate na primeira execução (`ddl-auto: update`).

### 3. Backend

```bash
cd pp_competask_backend/pp_competask

# defina as variáveis de ambiente (veja a seção abaixo) e execute:
./mvnw spring-boot:run          # Linux/macOS
mvnw.cmd spring-boot:run        # Windows
```

A API sobe em `http://localhost:8080` e a documentação Swagger fica em `http://localhost:8080/docs`.

**Com Docker:**

```bash
cd pp_competask_backend/pp_competask
docker build -t competask-backend .
docker run -p 8080:8080 \
  -e DATASOURCE_URL=jdbc:postgresql://host.docker.internal:5432/pp_bd_competask \
  -e DATASOURCE_USER=postgres \
  -e DATASOURCE_PWD=sua_senha \
  -e JWT_SECRET=uma-chave-secreta-com-mais-de-32-caracteres \
  -e CLOUDINARY_CLOUD_NAME=... \
  -e CLOUDINARY_API_KEY=... \
  -e CLOUDINARY_API_SECRET=... \
  competask-backend
```

### 4. Frontend

```bash
cd pp_competask_frontend
npm install
ionic serve        # ou: npm start
```

> ⚠️ **URL da API:** os serviços do frontend (`src/app/services/*.service.ts`) apontam por padrão para `https://competask.onrender.com`. Para usar o backend local, altere a constante `API_URL` de cada serviço para `http://localhost:8080/api/v1/...` e a constante `WS_URL` em `chat.service.ts` para `ws://localhost:8080/ws-chat/websocket`.

## 🔑 Variáveis de Ambiente

Configuradas no backend (veja `src/main/resources/application.yaml`):

| Variável | Descrição | Padrão |
| --- | --- | --- |
| `DATASOURCE_URL` | URL JDBC do banco | `jdbc:postgresql://localhost:5432/pp_bd_competask` |
| `DATASOURCE_USER` | Usuário do banco | `postgres` |
| `DATASOURCE_PWD` | Senha do banco | _(vazio)_ |
| `DATASOURCE_DRIVER` | Driver JDBC | `org.postgresql.Driver` |
| `JWT_SECRET` | Chave de assinatura dos tokens (mais de 32 caracteres) | chave de desenvolvimento |
| `JWT_EXPIRATION` | Validade do token de acesso, em ms | `3600000` (1 hora) |
| `CLOUDINARY_CLOUD_NAME` | Nome da conta Cloudinary | **obrigatória** |
| `CLOUDINARY_API_KEY` | Chave da API Cloudinary | **obrigatória** |
| `CLOUDINARY_API_SECRET` | Segredo da API Cloudinary | **obrigatória** |
| `GOOGLE_APPLICATION_CREDENTIALS` | Caminho do JSON da conta de serviço do Firebase (push) | necessária para o push |
| `TZ` | Fuso horário do servidor, usado no processamento dos lembretes (ex.: `America/Sao_Paulo`) | fuso do servidor |

> 🔒 **Nunca versione** a chave da conta de serviço do Firebase, o `.env` ou qualquer segredo.

## 📱 Gerando o App Android

1. Cadastre o pacote Android `io.ionic.starter` em um projeto Firebase e salve o `google-services.json` em `pp_competask_frontend/android/app/`.
2. Configure `GOOGLE_APPLICATION_CREDENTIALS` no backend com o caminho da chave privada da conta de serviço.
3. Gere o build e sincronize com o Capacitor:

```bash
cd pp_competask_frontend
npm run build
npx cap sync android
npx cap open android      # abre o Android Studio para gerar o APK
```

4. No aparelho, faça login e permita as notificações para registrar o dispositivo.

Observações sobre os lembretes: o agendamento local funciona offline, mas mudanças feitas em outro aparelho só aparecem após o app ser aberto e sincronizado. O Android pode atrasar notificações conforme as configurações de bateria e alarmes.

## 🧪 Testes

```bash
# Backend
cd pp_competask_backend/pp_competask
./mvnw test        # o teste de contexto exige o PostgreSQL em execução

# Frontend
cd pp_competask_frontend
npm test
```

## 🎓 Contexto Acadêmico

O CompeTask foi desenvolvido como projeto prático no **CEFET-MG**, integrando conhecimentos de:

- Programação Orientada a Objetos
- Desenvolvimento Web e Mobile
- Banco de Dados
- Arquitetura de Software e APIs REST
- Integração entre Frontend e Backend
- Boas práticas de engenharia de software

## 👨‍💻 Autores

_[Nome do integrante 1]_ · _[Nome do integrante 2]_
Técnico em Desenvolvimento de Sistemas — CEFET-MG
_[Campus]_
