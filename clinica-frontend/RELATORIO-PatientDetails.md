# Relatório – Componente `PatientDetails`

**Atividade:** Desenvolvimento de componente e Revisão cruzada
**Projeto:** Clínica+ (`clinica-frontend`)
**Arquivo do componente:** `src/components/PatientDetails/index.tsx`

## 1. Objetivo do componente

O `PatientDetails` é a tela de detalhes de um paciente. Ela mostra:

- os dados pessoais do paciente (nome, registro, CPF, nascimento, gênero, telefone, e-mail, convênio, alergias, cuidados especiais e endereço);
- a lista de **consultas** feitas pelo paciente;
- a lista de **exames** feitos pelo paciente;
- os botões **Editar** e **Excluir** em cada consulta e em cada exame.

## 2. Implementação no projeto (rota dinâmica)

Para cada paciente ter a sua própria página, foi criada uma **rota dinâmica** no React Router, em `src/main.tsx`, dentro das rotas protegidas (`PrivateRoute` + `DashboardLayout`):

```tsx
import PatientDetails from './components/PatientDetails';

{ path: "/paciente/:id", element: <PatientDetails /> },
```

O `:id` é um parâmetro: ao acessar `/paciente/3`, o componente abre os dados do paciente de id `3`.

Na lista de pacientes (`src/components/PatientList/index.tsx`) cada paciente tem um link que leva para essa rota:

```tsx
<Link to={`/paciente/${patient.id}`}> ... </Link>
```

## 3. Dados utilizados

Os dados vêm do JSON Server (`npm run server`, porta 3000), arquivo `src/service/api.json`:

| Endpoint            | Uso                                   |
|---------------------|---------------------------------------|
| `GET /patients/:id` | busca os dados do paciente            |
| `GET /consults`     | busca as consultas (filtradas pelo paciente) |
| `GET /exams`        | busca os exames (filtrados pelo paciente)    |
| `PUT /consults/:id` e `PUT /exams/:id`       | salva a edição de um registro |
| `DELETE /consults/:id` e `DELETE /exams/:id` | exclui um registro            |

## 4. Interfaces (tipos TypeScript)

- **`Patient`** – formato dos dados do paciente, incluindo o objeto `address` (endereço).
- **`Consult`** – formato de uma consulta (motivo, data, horário, descrição, medicação, dosagem).
- **`Exam`** – formato de um exame (nome, data, horário, tipo, laboratório, URL do documento, resultados).
- **`RecordKind`** – pode ser `"consults"` ou `"exams"`; indica qual tipo de registro está sendo editado ou excluído. Também é o nome do endpoint na API.
- **`Field`** – descreve um campo do formulário de edição (nome, rótulo e tipo do input).

A constante **`FIELDS`** guarda a lista de campos do formulário de consulta e do formulário de exame. Assim o mesmo modal serve para editar os dois tipos de registro.

## 5. Funções auxiliares

### `showValue(value)`
Recebe um valor e devolve o próprio valor em texto. Se o valor estiver vazio, `undefined` ou `null`, devolve **"Não informado"**. Evita aparecer campo em branco na tela.

### `formatDate(date)`
Converte a data do formato salvo na API (`aaaa-mm-dd`) para o formato brasileiro (`dd/mm/aaaa`). Se a data não existir, retorna "Não informado"; se estiver em outro formato, mostra como está.

### `formatAddress(address)`
Junta as partes do endereço (rua, número, complemento, bairro, cidade/estado, CEP e referência) em uma única linha, ignorando as partes vazias. Se não houver endereço, retorna "Não informado".

## 6. Estados (`useState`)

| Estado        | Para que serve |
|---------------|----------------|
| `patient`     | dados do paciente carregado (ou `null` se não encontrado) |
| `consults`    | consultas do paciente |
| `exams`       | exames do paciente |
| `isLoading`   | mostra "Carregando..." enquanto busca os dados |
| `editingKind` | qual tipo está sendo editado (`consults`, `exams` ou `null` = modal fechado) |
| `editingItem` | o registro original que está sendo editado |
| `editingData` | os valores digitados no formulário de edição |
| `isSaving`    | desabilita o botão "Salvar" enquanto a requisição acontece |

## 7. Funções do componente

### `useParams()`
Lê o `id` da URL (`/paciente/:id`) para saber qual paciente mostrar.

### `useEffect` → `fetchData()`
Executa quando a tela abre e sempre que o `id` da URL muda.
1. Liga o carregamento (`isLoading = true`).
2. Faz as três requisições ao mesmo tempo com `Promise.all` (paciente, consultas e exames).
3. Filtra as consultas e exames que pertencem ao paciente comparando `patientId` com o `id` **como texto** (`String(...)`), porque no `api.json` alguns `patientId` estão salvos como número e outros como texto.
4. Se der erro (por exemplo, paciente inexistente), mostra um toast de erro e deixa `patient = null`, exibindo "Paciente não encontrado" com link para voltar.
5. No final desliga o carregamento.

### `handleEdit(kind, item)`
Chamada ao clicar em **Editar**. Copia os valores do registro para `editingData`, usando a lista de campos de `FIELDS[kind]`, guarda o tipo e o registro original e abre o modal já preenchido.

### `handleCloseModal()`
Fecha o modal (botão "Cancelar" ou "x") e limpa os estados de edição.

### `handleInputChange(event)`
Atualiza `editingData` a cada tecla digitada, usando o atributo `name` do input para saber qual campo mudou. Funciona tanto para `input` quanto para `textarea`.

### `handleSubmit(event)`
Chamada ao clicar em **Salvar**.
1. Impede o recarregamento da página (`preventDefault`).
2. Envia um `PUT` para `/consults/:id` ou `/exams/:id` com o registro original + as alterações (o `PUT` substitui o registro inteiro, por isso os dados originais são enviados juntos, mantendo o `patientId`).
3. Atualiza só aquele item na lista da tela, sem precisar recarregar a página.
4. Mostra toast de sucesso e fecha o modal; em caso de erro, mostra toast de erro.

### `handleDelete(kind, recordId)`
Chamada ao clicar em **Excluir**.
1. Pede confirmação com `window.confirm`.
2. Envia um `DELETE` para `/consults/:id` ou `/exams/:id`.
3. Remove o item da lista na tela e mostra toast de sucesso (ou de erro, se falhar).

### `actionButtons(kind, item)`
Função que desenha os botões **Editar** e **Excluir** de cada registro. É usada nas duas listas (consultas e exames) para não repetir código.

## 8. Renderização (o que aparece na tela)

1. **Carregando** – texto "Carregando..." enquanto as requisições acontecem.
2. **Paciente não encontrado** – mensagem e link para voltar aos prontuários.
3. **Tela principal:**
   - link "← Voltar para os prontuários";
   - card com os dados pessoais;
   - seção **Consultas (quantidade)** com a lista ou "Nenhuma consulta registrada";
   - seção **Exames (quantidade)** com a lista ou "Nenhum exame registrado";
   - **Modal de edição** (componente `ui/Modal`), que monta os campos do formulário a partir de `FIELDS`, usando `textarea` para textos longos e `input` (text, date, time) para os demais.

## 9. Bibliotecas usadas

- **react-router** – `useParams` (ler o id da rota) e `Link` (navegação).
- **axios** – requisições GET, PUT e DELETE ao JSON Server.
- **react-toastify** – mensagens de sucesso e erro.
- **Tailwind CSS** – estilização.

## 10. Como testar

1. `npm install`
2. Em um terminal: `npm run server` (JSON Server na porta 3000)
3. Em outro terminal: `npm run dev`
4. Fazer login, abrir a lista de pacientes e clicar em um paciente (ou acessar `/paciente/1`).
5. Testar **Editar** (alterar um campo e salvar) e **Excluir** (confirmar) em uma consulta e em um exame, e conferir a alteração no `src/service/api.json`.

## 11. Observação sobre a revisão cruzada

Não havia colega disponível para a troca do componente, então a integração do componente no projeto e a revisão das funções descritas neste relatório foram feitas pelo próprio autor do repositório.
