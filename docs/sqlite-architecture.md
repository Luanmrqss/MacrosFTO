# Arquitetura de Banco de Dados: SQLite (Blueprint de Migração)

Este documento descreve a especificação técnica e o esquema de banco de dados para a futura transação do **AsyncStorage** para o **SQLite** no MacrosFTO. Ele serve como guia arquitetural para quando o volume de dados começar a impactar a performance do app.

---

## 1. Visão Geral da Arquitetura

Usaremos o **`expo-sqlite`** como driver do banco de dados (que fornece acesso nativo e rápido através de JSI no React Native) em conjunto com o **Drizzle ORM** (ou queries SQL puras estruturadas) para garantir tipagem estática segura (`TypeScript`) e controle de migrações estruturadas.

```mermaid
erDiagram
    DIARY_LOGS ||--o{ DIARY_EATEN_FOODS : "contém"
    MEAL_CATEGORIES ||--o{ DIARY_EATEN_FOODS : "classifica"
    CUSTOM_FOODS ||--o| DIARY_EATEN_FOODS : "origina (opcional)"
    CUSTOM_MEALS ||--|{ CUSTOM_MEAL_INGREDIENTS : "composto por"
    CUSTOM_FOODS ||--o{ CUSTOM_MEAL_INGREDIENTS : "usado em"
    DIARY_LOGS ||--o{ DIARY_EXERCISES : "contém"
    USERS_SETTINGS ||--o| DIARY_LOGS : "copia metas de"
```

---

## 2. DDL - Esquema de Tabelas

Abaixo estão as tabelas necessárias para suportar todas as funcionalidades atuais do app.

### 2.1. Configurações Globais e Perfil (`user_settings`)
Armazena as configurações do usuário e metas padrões atuais. Substitui os itens de chave única como `user_targets`, `metabolism_enabled` e `user_profile`.

```sql
CREATE TABLE user_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL, -- Ex: 'target_calories', 'target_protein', 'metabolism_enabled', 'theme'
    value TEXT NOT NULL,      -- Valor serializado em string/número
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### 2.2. Alimentos Customizados (`custom_foods`)
Contém a base de dados de alimentos cadastrados pelo próprio usuário. Substitui a chave `custom_foods`.

```sql
CREATE TABLE custom_foods (
    id TEXT PRIMARY KEY,       -- UUID gerado no App
    name TEXT NOT NULL,
    calories REAL NOT NULL,    -- Calorias por 100g/ml
    protein REAL NOT NULL,     -- Proteínas por 100g/ml
    carbs REAL NOT NULL,       -- Carboidratos por 100g/ml
    fat REAL NOT NULL,         -- Gorduras por 100g/ml
    serving_size REAL,         -- Porção padrão sugerida (ex: 50.0)
    serving_unit TEXT DEFAULT 'g', -- Unidade (g, ml, un)
    image_url TEXT,            -- Caminho local ou URL da imagem
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_custom_foods_name ON custom_foods(name);
```

### 2.3. Refeições Customizadas / Receitas (`custom_meals` & `custom_meal_ingredients`)
Estrutura relacional para as receitas criadas pelo usuário (anteriormente salvas como um JSON aninhado em `custom_meals_lib`).

```sql
-- Cabeçalho da refeição customizada
CREATE TABLE custom_meals (
    id TEXT PRIMARY KEY,       -- UUID
    name TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Ingredientes da refeição (Muitos para Muitos entre custom_meals e custom_foods)
CREATE TABLE custom_meal_ingredients (
    id TEXT PRIMARY KEY,
    custom_meal_id TEXT NOT NULL,
    food_id TEXT NOT NULL,
    amount_grams REAL NOT NULL,
    FOREIGN KEY(custom_meal_id) REFERENCES custom_meals(id) ON DELETE CASCADE,
    FOREIGN KEY(food_id) REFERENCES custom_foods(id) ON DELETE RESTRICT
);
```

### 2.4. Categorias de Refeição (`meal_categories`)
Define os slots de refeições diárias (ex: Café da Manhã, Almoço). Permite que o usuário crie, edite ou exclua slots dinamicamente. Substitui o `meal_metadata`.

```sql
CREATE TABLE meal_categories (
    id TEXT PRIMARY KEY,       -- Ex: 'breakfast', 'lunch' ou UUID para novas
    name TEXT NOT NULL,        -- Nome visível (ex: 'Café da Manhã')
    color TEXT NOT NULL,       -- Hexadecimal da cor (ex: '#4ADE80')
    icon TEXT NOT NULL,        -- Nome do ícone da Lucide (ex: 'Sunset')
    display_order INTEGER NOT NULL,
    is_active INTEGER DEFAULT 1 -- 1 para ativo, 0 para deletado logicamente
);
```

### 2.5. Diário Diário (`diary_logs`)
Representa o registro consolidado de um dia. Armazena o consumo de água, peso e as metas do dia específico (necessário para manter o histórico caso o usuário mude suas metas no futuro).

```sql
CREATE TABLE diary_logs (
    date TEXT PRIMARY KEY,     -- Formato 'YYYY-MM-DD'
    water_intake INTEGER DEFAULT 0, -- Mililitros consumidos
    target_calories REAL NOT NULL,  -- Meta copiada de user_settings no dia
    target_protein REAL NOT NULL,
    target_carbs REAL NOT NULL,
    target_fat REAL NOT NULL,
    target_water INTEGER NOT NULL
);
```

### 2.6. Alimentos Consumidos (`diary_eaten_foods`)
Alimentos efetivamente ingeridos pelo usuário vinculados a um dia (`diary_logs`) e a um slot de refeição (`meal_categories`).

```sql
CREATE TABLE diary_eaten_foods (
    id TEXT PRIMARY KEY,            -- UUID
    diary_date TEXT NOT NULL,       -- Chave estrangeira para diary_logs
    meal_category_id TEXT NOT NULL, -- Chave estrangeira para meal_categories
    food_name TEXT NOT NULL,        -- Copiado para manter histórico caso o alimento original mude
    amount_grams REAL NOT NULL,
    calories_per_100 REAL NOT NULL,
    protein_per_100 REAL NOT NULL,
    carbs_per_100 REAL NOT NULL,
    fat_per_100 REAL NOT NULL,
    serving_size REAL,
    serving_unit TEXT,
    food_id TEXT,                   -- Link opcional para custom_foods
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(diary_date) REFERENCES diary_logs(date) ON DELETE CASCADE,
    FOREIGN KEY(meal_category_id) REFERENCES meal_categories(id) ON DELETE RESTRICT,
    FOREIGN KEY(food_id) REFERENCES custom_foods(id) ON DELETE SET NULL
);

CREATE INDEX idx_diary_eaten_date ON diary_eaten_foods(diary_date);
```

### 2.7. Exercícios do Diário (`diary_exercises`)
Registros de exercícios e gasto calórico diário.

```sql
CREATE TABLE diary_exercises (
    id TEXT PRIMARY KEY,
    diary_date TEXT NOT NULL,
    name TEXT NOT NULL,
    calories REAL NOT NULL,
    FOREIGN KEY(diary_date) REFERENCES diary_logs(date) ON DELETE CASCADE
);
```

### 2.8. Histórico de Peso (`weight_history`)
Historização de pesagem diária para alimentar o motor metabólico de cálculo de TDEE.

```sql
CREATE TABLE weight_history (
    date TEXT PRIMARY KEY,     -- Formato 'YYYY-MM-DD'
    weight_kg REAL NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 3. Exemplos de Queries Otimizadas

Com o SQLite, evitamos loops intensivos de JavaScript na thread principal para gerar estatísticas.

### A. Carregar Diário Completo do Dia
```sql
SELECT 
    f.id as eaten_id,
    f.food_name,
    f.amount_grams,
    f.calories_per_100,
    f.protein_per_100,
    f.carbs_per_100,
    f.fat_per_100,
    c.id as category_id,
    c.name as category_name,
    c.color as category_color,
    c.icon as category_icon
FROM diary_eaten_foods f
JOIN meal_categories c ON f.meal_category_id = c.id
WHERE f.diary_date = '2026-05-21'
ORDER BY c.display_order ASC;
```

### B. Obter Balanço Calórico Semanal (Ex: Friday Free Meal Card)
Calcula a diferença entre calorias consumidas, metas e gastos por exercícios em uma única query rápida.
```sql
SELECT 
    d.date,
    d.target_calories,
    COALESCE(SUM(DISTINCT e.calories), 0) as exercise_calories,
    COALESCE(SUM((f.calories_per_100 * f.amount_grams) / 100), 0) as consumed_calories
FROM diary_logs d
LEFT JOIN diary_exercises e ON d.date = e.diary_date
LEFT JOIN diary_eaten_foods f ON d.date = f.diary_date
WHERE d.date BETWEEN '2026-05-17' AND '2026-05-21'
GROUP BY d.date;
```

---

## 4. Estratégia de Migração (AsyncStorage ➔ SQLite)

Ao atualizar o aplicativo com a nova versão do banco de dados, o `MacrosProvider` executará um script de migração automática e única:

1. **Verificação de Inicialização**: O app verifica se um valor `sqlite_migrated` existe no AsyncStorage. Se sim, o processo é ignorado.
2. **Criação do Schema**: O driver do SQLite cria as tabelas se elas não existirem.
3. **Leitura e Inserção em Lote (Transactions)**:
   * Lê as metas padrão e salva na tabela `user_settings`.
   * Lê `custom_foods` e faz insert em lote na tabela `custom_foods`.
   * Lê `custom_meals_lib` e desmembra os dados para as tabelas `custom_meals` e `custom_meal_ingredients`.
   * Varre todas as chaves que começam com `daily_` no AsyncStorage. Para cada dia:
     * Cria um registro na tabela `diary_logs` com as metas vigentes e dados de água.
     * Insere os respectivos alimentos na tabela `diary_eaten_foods`.
     * Insere os respectivos exercícios na tabela `diary_exercises`.
   * Lê `weight_history` e migra para a tabela `weight_history`.
4. **Finalização**: Salva `sqlite_migrated = 'true'` no AsyncStorage.
5. **Limpeza Opcional**: Após confirmar a migração bem-sucedida, as chaves antigas do AsyncStorage podem ser removidas para liberar espaço em disco.

---

## 5. Ferramentas Recomendadas

1. **`expo-sqlite`**: O driver padrão e otimizado da equipe do Expo.
2. **`Drizzle ORM`**: Excelente porque roda em cima do `expo-sqlite`, provê geração e gerenciamento automático de migrations de forma declarativa e gera tipos automáticos para o TypeScript a partir dos schemas.
3. **`drizzle-kit`**: CLI que gera as migrations SQL automaticamente quando você altera o schema TypeScript no projeto.
