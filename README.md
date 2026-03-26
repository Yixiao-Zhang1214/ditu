# 🌍 痕迹 (Traces)

> **“痕迹 (Traces)”** 是一款兼具地理可视化与情感记录的交互式地图网页应用。在这里，世界不再是一张冰冷的二维平面，而是您记录个人足迹、珍藏恋爱回忆的专属空间。

## ✨ 核心功能与目标

- 🗺️ **多层级智能地图交互**
  - **无缝缩放体验**：支持从“世界视角”平滑过渡至“国家-省市”层级。
  - **智能吸附定位**：基于地理中心或行政首府（如省级省会）的智能吸附，确保定位准确性。
  - **规范化国界展示**：严格遵守中国地图规范，包含对台湾省、南海九段线及争议边界线（如藏南、阿克赛钦）的正确表达。
- 📍 **沉浸式足迹记录 (Memory Box)**
  - **多角色标记**：支持为不同角色（如“Me”和“Partner”）定制专属足迹标记，并带有独特的“呼吸”动画效果。
  - **多记录支持**：允许同一地点叠加多条历史记录，支持详细的文本描述与时间戳记录。
- 📸 **高质量照片管理与展示**
  - **安全上传与校验**：支持主流图片格式，内置文件大小限制、格式校验与上传进度反馈。
  - **全屏大图预览**：从精致的缩略图网格无缝切换至高清大图浏览模式，提供极致的视觉体验。
- 🕰️ **历史记忆时间轴**
  - **有序的时间线管理**：通过侧边栏按时间倒序查看所有足迹记录，支持快速定位、详情编辑与记录删除功能。

## 🛠️ 主要技术栈

- **前端框架**：[Next.js 14](https://nextjs.org/) (App Router) + [React](https://react.dev/)
- **语言**：[TypeScript](https://www.typescriptlang.org/)
- **样式与组件**：[Tailwind CSS](https://tailwindcss.com/) + [shadcn/ui](https://ui.shadcn.com/)
- **地图引擎**：[Maplibre GL JS](https://maplibre.org/) (via `react-map-gl`)
- **地理空间计算**：[Turf.js](https://turfjs.org/) (`@turf/bbox`, `@turf/center-of-mass`)

## 🎯 适用场景

- 🎒 **个人旅行者**：记录环游世界的地理坐标、旅途见闻与精美摄影作品。
- 💑 **情侣/伴侣**：打卡共同去过的城市，沉淀专属的恋爱记忆与时间线。
- 📊 **地理信息可视化**：需要轻量级、高度定制化且符合规范的地图数据交互展示场景。

## 🚀 安装与使用指南

### 1. 环境准备
确保您的本地已安装 [Node.js](https://nodejs.org/) (推荐 v18 或更高版本)。

### 2. 克隆项目
```bash
git clone https://github.com/Yixiao-Zhang1214/ditu.git
cd ditu/frontend
```

### 3. 安装依赖
```bash
npm install
# 或使用 yarn / pnpm
```

### 4. 启动开发服务器
```bash
npm run dev
```
启动成功后，在浏览器中访问 [http://localhost:3000](http://localhost:3000) 即可预览项目。

## 🤝 贡献方式

我们非常欢迎来自社区的贡献！如果您希望参与项目的开发或修复已知问题，请遵循以下步骤：

1. **Fork** 本仓库。
2. 创建您的特性分支 (`git checkout -b feature/AmazingFeature`)。
3. 提交您的更改 (`git commit -m 'Add some AmazingFeature'`)。
4. 将您的分支推送到远程仓库 (`git push origin feature/AmazingFeature`)。
5. 开启一个 **Pull Request**。

对于重大更改，请先开启一个 Issue 与我们讨论您希望更改的内容。

## 📄 许可证信息

本项目采用 [MIT License](LICENSE) 许可证开源。您可以自由地使用、修改和分发本项目代码，但需保留原作者版权声明。
