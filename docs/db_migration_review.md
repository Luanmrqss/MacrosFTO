# Revisão Técnica do Banco de Dados SQLite (`src/database`)

Esta revisão detalha a arquitetura, consistência e possíveis pontos de falha (bugs críticos) encontrados na implementação do **SQLite** com **Drizzle ORM** no diretório `src/database`.

---

## 1. Visão Geral da Arquitetura

A escolha das tecnologias é excelente:
- **`expo-sqlite`** (com JSI) + **`drizzle-orm`** formam o estado da arte para persistência local em React Native Expo hoje.
- O design de persistência de dados históricos em `diary_eaten_foods` (clonando os macros/calorias por 100g e nome no momento do consumo) é excelente. Isso impede que alterações ou deleções futuras nos alimentos salvos da biblioteca alterem os registros históricos do diário.

---

## 2. Bugs Críticos Identificados (Risco de Falha em Produção)

### Bug 2.1: Erro de Chave Estrangeira em `addMultipleFoodsToMeal`
No método `addMultipleFoodsToMeal` do `MacrosContext.tsx`:

```typescript
// 1. O mapeamento cria 'newEaten' gerando um UUID em 'id'. 
// Como isso é feito depois de '...food', o 'food.id' original (da biblioteca) é sobrescrito!
const newEaten: EatenFood[] = items.map(({ food, amountGrams }) => ({
  ...food,
  id: generateId(), // ID do registro de consumo no diário
  amountGrams,
  // ...
}));

// ...

// 2. No loop de inserção, tenta-se linkar o 'foodId' (FK da tabela custom_foods):
for (const food of newEaten) {
  await DiaryService.addEatenFood({
    id: food.id,
    // ...
    // BUG: food.id agora é o UUID gerado de consumo (ex: "550e8400...").
    // Isso violará a restrição FK (foreign key) apontando para customFoods.id!
    foodId: food.id && !food.id.startsWith('st-') ? food.id : null,
  });
}
```

#### Solução Sugerida:
Manter uma referência ao ID original do alimento de `items` durante a inserção:
```typescript
for (const item of items) {
  const originalFood = item.food;
  // Use o originalFood.id para 'foodId' e o id recém-gerado de newEaten para a entrada do diário
}
```

---

### Bug 2.2: Erro de Chave Estrangeira no `undoRemoveFood`
O objeto `EatenFood` em memória armazena apenas a propriedade `id` representando o registro do diário. Ele **não** mantém o `foodId` original associado a `custom_foods`.
No método `undoRemoveFood`:

```typescript
await DiaryService.addEatenFood({
  id: food.id,
  // ...
  // BUG: food.id é o ID da entrada do diário (diary_eaten_foods.id), não o customFoods.id!
  // Isso causa violação de chave estrangeira (ou associa incorretamente)
  foodId: food.id && !food.id.startsWith('st-') ? food.id : null,
});
```

#### Solução Sugerida:
Estender a interface `EatenFood` para incluir opcionalmente `foodId: string | null` e carregar este campo no método `loadData` de `MacrosContext.tsx`.

---

### Bug 2.3: Robustez de Migração (`legacyMigration.ts`) e Valores Nulos/NaN
Na migração do AsyncStorage para o SQLite, há alto risco de falha (fazendo a migração abortar silenciosamente e tentar rodar a cada boot):

1. **Meta de Água Inexistente**:
   Se o AsyncStorage não contiver `water` em `user_targets`, `targets.water` será `undefined`. Chamar `String(targets.water)` retornará a string `'undefined'`. Ao dar parse posterior em `loadData`, `Number('undefined')` resultará em `NaN`.
2. **Restrição `NOT NULL` Violada**:
   No preenchimento de `diaryLogs` na migração:
   ```typescript
   targetCalories: defaultTargets.calories
   ```
   Se `defaultTargets` de um dia específico estiver incompleto, valores como `undefined` serão passados para o Drizzle. A tabela `diary_logs` exige que essas colunas sejam `NOT NULL`, fazendo com que a transação inteira sofra **rollback**.
3. **Divisão por Zero**:
   Se houver registros antigos com `food.amountGrams === 0` (ex: bugs de digitação ou migrações antigas):
   ```typescript
   caloriesPer100: food.calories / (food.amountGrams / 100)
   ```
   Isso resultará em `Infinity` ou `NaN`, o que causará erros ao persistir no SQLite.

#### Solução Sugerida:
Aplicar fallbacks seguros para todos os campos numéricos nas leituras e migrações:
```typescript
const defaultTargets = {
  calories: defaultTargetsObj.calories ?? 2000,
  protein: defaultTargetsObj.protein ?? 150,
  carbs: defaultTargetsObj.carbs ?? 200,
  fat: defaultTargetsObj.fat ?? 65,
  water: defaultTargetsObj.water ?? 2500,
};
```

---

### Bug 2.4: Deleção Hard de Categoria de Refeição causa Crash
No `schema.ts`, a relação entre `diary_eaten_foods` e `meal_categories` é definida com `onDelete: 'restrict'`.
No entanto, no método `deleteMeal` do `MacrosContext.tsx`:
```typescript
deleteMeal: async (mealKey) => {
  // ...
  await MealService.deleteCategory(mealKey);
}
```
Se o usuário tentar deletar uma categoria (ex: "Lanches") que possua qualquer registro histórico de comida consumida, o SQLite lançará um erro de constraint e **o app vai travar/apresentar falha**.

#### Solução Sugerida:
Como a tabela `meal_categories` já possui um campo `isActive`, altere a deleção para um **Soft Delete** (definindo `isActive = 0`) em vez de fazer uma deleção física do registro (`DELETE FROM`).

---

## 3. Desalinhamento entre o Schema e a Arquitetura Projetada

No documento [sqlite-architecture.md](file:///home/luanr/Apps-projetos/MacrosFTO/docs/sqlite-architecture.md) há a especificação de índices importantes para performance:
- `CREATE INDEX idx_custom_foods_name ON custom_foods(name);`
- `CREATE INDEX idx_diary_eaten_date ON diary_eaten_foods(diary_date);`

No entanto, no `schema.ts`, nenhum índice foi declarado. Conforme a base de dados crescer, as buscas de log diário ou buscas na biblioteca de alimentos farão *Full Table Scans*, degradando a performance.

#### Como implementar no Drizzle:
```typescript
import { sqliteTable, text, real, integer, index } from 'drizzle-orm/sqlite-core';

export const customFoods = sqliteTable('custom_foods', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  // ...
}, (table) => [
  index('idx_custom_foods_name').on(table.name),
]);
```

---

## Recomendação de Ação
Recomendamos a correção desses pontos (especialmente os Bugs 2.1, 2.2 e 2.3) antes de publicar a migração SQLite em produção para os usuários finais, para evitar crashes e perda de histórico de dados.
