# 🥗 MacrosFTO

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Expo](https://img.shields.io/badge/Expo-54.0-black?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React_Native-0.81.5-61DAFB?logo=react&logoColor=black)

**MacrosFTO** é um aplicativo moderno e elegante para controle de nutrição e exercícios, desenvolvido com React Native e Expo. Focado em uma experiência de usuário premium com um design Dark Mode sofisticado.

---

## ✨ Funcionalidades

- **🚀 Controle de Calorias**: Visualize seu progresso diário com um anel de calorias interativo.
- **🥩 Tracking de Macros**: Acompanhe Proteínas, Carboidratos e Gorduras de forma individualizada.
- **🍱 Gestão de Refeições**: Organize seu dia em Café da Manhã, Almoço, Jantar e Lanches.
- **🔍 Busca de Alimentos**: Encontre alimentos e adicione-os rapidamente às suas refeições.
- **➕ Alimentos Personalizados**: Crie seus próprios alimentos caso não os encontre na busca.
- **🔥 Registro de Exercícios**: Adicione atividades físicas e veja o impacto direto no seu balanço calórico.
- **👤 Perfil Personalizado**: Configure suas metas e informações pessoais para cálculos precisos.

---

## 🎨 Design System

O aplicativo utiliza um tema escuro (Dark Mode) com uma paleta de cores cuidadosamente selecionada:
- **Background**: `#12121E` (Profundo)
- **Primary**: `#B8A1E6` (Lavanda Suave)
- **Macros**: Cores vibrantes para fácil identificação visual.

---

## 🛠️ Tecnologias Utilizadas

- **Framework**: [Expo](https://expo.dev/) (SDK 54)
- **Base**: [React Native](https://reactnative.dev/)
- **Navegação**: React Navigation (Bottom Tabs, Native Stack)
- **Armazenamento**: AsyncStorage para persistência local rápida.
- **Ícones**: Lucide React Native.
- **UI/Estilização**: StyleSheet nativo com sistema de tokens de design.

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
- Node.js instalado.
- Expo Go no seu celular ou um emulador Android/iOS configurado.

### Passo a Passo

1. **Clone o repositório**
   ```bash
   git clone https://github.com/seu-usuario/MacrosFTO.git
   cd MacrosFTO
   ```

2. **Instale as dependências**
   ```bash
   npm install
   ```

3. **Inicie o servidor de desenvolvimento**
   ```bash
   npx expo start
   ```

No terminal, escaneie o código QR com o app **Expo Go** ou pressione `a` para Android ou `i` para iOS.

---

## 🛠️ Build & Distribuição (EAS)

Este projeto está configurado com [EAS Build](https://docs.expo.dev/build/introduction/):

- **Build para Android (AAB)**:
  ```bash
  npm run build:android
  ```
- **Build para Android (APK - Preview)**:
  ```bash
  npm run build:apk
  ```

---

## 📂 Estrutura de Pastas

```text
MacrosFTO/
├── assets/             # Imagens, ícones e splash
├── src/
│   ├── components/     # Componentes reutilizáveis (Anéis, Chips, etc)
│   ├── context/        # MacrosContext para gerenciamento de estado global
│   ├── screens/        # Telas principais da aplicação
│   ├── services/       # Lógica de persistência e APIs
│   ├── styles/         # Temas e definições de design
│   └── utils/          # Funções utilitárias
├── App.tsx             # Ponto de entrada e Navegação
└── app.json            # Configuração do Expo
```

---

## 📄 Licença
Este projeto está sob a licença [MIT](LICENSE).

---

Feito com ❤️ por [Luan](https://github.com/Luanmrqss)
