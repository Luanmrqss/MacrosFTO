# [PLAN] MacrosFTO - Refinamento Estético e Multi-Temas

Este plano detalha a implementação de um sistema multi-temas (incluindo o novo tema "Preto e Azul") e o refinamento estético de toda a interface do MacrosFTO para um visual mais premium e fluido.

---

## 🎨 Fase 1: Infraestrutura de Temas (Multi-Theme)

**Objetivo:** Criar um sistema que permita alternar entre diferentes paletas de cores e persistir a escolha do usuário.

### 1.1. Definição dos Temas em `src/styles/theme.ts`

- Renomear o tema atual para `darkLavender`.
- Criar o novo tema `blackBlue` (Fundo profundo `#000000`, acentos em Azul `#0061ff`).
- Unificar constantes de `spacing`, `borderRadius` e `fontSize`.

### 1.2. Criação do `ThemeContext`

- Arquivo: `src/context/ThemeContext.tsx`.
- Gerenciar o estado `themeName` ('darkLavender' | 'blackBlue').
- Persistir via `AsyncStorage`.
- Prover o objeto `theme` completo para todos os componentes.

### 1.3. Refatoração da Injeção de Temas

- Atualizar `App.tsx` e `app/_layout.tsx` para envolver a aplicação com o novo `ThemeProvider`.
- Substituir importações estáticas de `import { theme } from "../styles/theme"` por `const { theme } = useTheme()`.

---

## ✨ Fase 2: Refinamento Estético (Premium UX)

**Objetivo:** Adicionar detalhes visuais que elevam a percepção de qualidade do app.

### 2.1. Glassmorphism e Profundidade

- Implementar `Expo Blur` ou opacidades dinâmicas (`rgba`) em cabeçalhos (sticky headers) e modais.
- Adicionar sombras sutis acompanhando o glow das cores dos temas.

### 2.2. Micro-interações e Transições

- Implementar animações suaves ao abrir modais de edição.
- Adicionar _Haptic Feedback_ (vibração leve) ao confirmar ações (Adicionar Água, Salvar Refeição).
- Transições de cor suaves ao alternar entre temas.

### 2.3. Tipografia e Espaçamento

- Revisar a hierarquia visual (tamanho de fonte e cores secundárias) para melhor legibilidade.
- Ajustar margens e paddings para maior consistência em telas menores.

---

## 🛠️ Fase 3: Funcionalidades de Interface

### 3.1. Seletor de Temas

- Adicionar uma seção na tela de **Perfil/Configurações** para o usuário escolher o tema.
- Pré-visualização rápida das cores de cada tema antes da seleção.

### 3.2. Gráficos Dinâmicos

- Garantir que todos os gráficos SVGs (`StatsScreen.tsx`, `CalorieRing.tsx`) atualizem suas cores automaticamente de acordo com o tema selecionado.

---

## ✅ Checklist de Verificação

- [ ] Tema "Black & Blue" aplicado corretamente em todas as telas.
- [ ] Persistência: o tema escolhido é mantido após fechar o app.
- [ ] Fluidez: animações não causam quedas de frames (jank).
- [ ] Acessibilidade: contraste suficiente em ambos os temas.
- [ ] Performance: carregamento de dados não é afetado pelo sistema de temas.

---

## 🚀 Próximos Passos

1. Execute `/create` para iniciar a implementação automática.
2. Ou solicite alterações específicas em qualquer fase.
