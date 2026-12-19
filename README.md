# Zotero-PaperOrbit
An interactive, physics-based knowledge graph plugin for Zotero. Explore connections between papers and keywords through dynamic visualization.

[下载 v1.0.3 安装包](./dist/paper-map-1.0.3.xpi)

## 论文星轨 · 文献关系图谱 1.0.3

## 安装与更新

在 Zotero 的「工具 → 插件」中打开齿轮菜单，选择从文件安装，选中 paper-map-1.0.3.xpi。旧版可直接覆盖。已有图谱窗口请关闭后重新打开。本地发行包没有自动更新服务，清单中的 example.invalid 是占位地址。已在 Windows Zotero 10.0.11 验证，清单允许 10.0.11 至 10.x。

## 日常使用

每次打开默认展示「论文 + 关键词」，可在顶部切换视图。

在左侧选择一个分类，点击文献列表上方「新建笔记」右侧的网络图标，也可通过「工具 → 文献关系图谱」打开。只读取分类直接包含的普通文献，不递归子分类。修改标签或切换分类后重新打开。图谱在本机计算，不读取 PDF，不调用 AI，不写回文献。设置保存在本机 Zotero 偏好中。

- **论文**。连线表示标签重合。点击连线查看共同标签和 Jaccard 相似度，即交集数量除以并集数量。
- **论文 + 关键词**。浅灰色为论文，青色为关键词。先选中论文连线再切换，可查看两篇论文及共同标签。
- **关键词**。点击连线查看两个词共同出现在哪些论文中。默认展示共享词及选中项，点击「显示全部」可纳入仅出现一次的标签。

悬停预览直接邻居，单击查看详情，双击论文定位原条目。按住右键拖动画布，左键拖动节点牵引网络，滚轮缩放，点击「适应窗口」回到全景。「图谱设置」调节间距、斥力、弹性和阻尼，点击「试弹一下」比较手感。初始值均为 100%，三个视图共享设置。

## 已知限制

标签忽略大小写和首尾空白，过滤 /read、/unread，不自动合并同义词。无标签文献保留为孤立节点。相似度取决于标签质量。

论文图或关键词图超过 4,000 条边时，画布显示各节点权重最高的 6 条边的并集，同权按输入顺序取舍。一个节点可以被多个邻居选中，因此可能显示超过 6 条边。关联列表和高亮以画布为准，页脚提示显示数及总数。混合图保留可见关键词的全部归属关系。极大分类仍需先计算完整关系，建议按子分类浏览。

[开发报告与性能记录](DEVELOPMENT.md)

## 源码与复测

解压源码包，使用 Node.js 24 和 Python 3。从根目录运行 node build.mjs 构建 XPI。运行 node --test tests/graph.test.mjs tests/elastic.cjs tests/hover.cjs 复测。tests/smoke.ps1 用于 Windows 隔离测试，通过 -ZoteroExe 参数指定 Zotero 可执行文件路径，首次测试进程退出后再运行一次验证重启。测试结果见 tests/release-install.json 和 tests/release-restart.json。随包包含 Cytoscape.js 3.33.1 及其许可证。
