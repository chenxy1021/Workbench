/**
 * 将 Next.js 内置开发工具（右下角圆形图标及其设置面板）的界面文案替换为中文。
 * 在 `pnpm dev` 启动前自动执行，可重复运行；升级 Next.js 后文案若有变化会被提示跳过。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundlePath = path.join(root, "node_modules/next/dist/compiled/next-devtools/index.js");
const cacheDir = path.join(root, ".next", "dev", "cache");

// 尺寸下拉使用浮点值作为 option 的值，文案由渲染函数按名称决定
const SIZE_LABEL_MAPPINGS = [
  [
    '{value:r,children:t},t)',
    '{value:r,children:({Small:"小",Medium:"中",Large:"大"})[t]??t},t)',
  ],
];

const replacements = [
  // 菜单项
  ['label:"Route"', 'label:"路由"'],
  ['"Loading..."', '"加载中……"'],
  ["`Current route is ${y.staticIndicator}.`", "`当前路由为：${y.staticIndicator}`"],
  ['"Static":"Dynamic"', '"静态":"动态"'],
  ['label:"Bundler"', 'label:"打包器"'],
  ['"Turbopack is enabled."', '"已启用 Turbopack。"'],
  ['"Learn about Turbopack and how to enable it in your application."', '"了解 Turbopack 及如何在应用中启用它。"'],
  ['"Cache Components is enabled."', '"缓存组件已启用。"'],
  ['label:"Cache Components",value:"Enabled"', 'label:"缓存组件",value:"启用"'],
  ['"Test instant navigation behavior."', '"测试即时导航行为。"'],
  ['label:"Navigation Inspector"', 'label:"导航检查器"'],
  ['"Inspect recent App Router requests."', '"检查最近的 App Router 请求。"'],
  ['label:"Request Insights"', 'label:"请求洞察"'],
  ['"Caching is currently disabled (bypassed). Click to learn more."', '"当前缓存已禁用（被绕过）。点击了解更多。"'],
  ['label:"Cache",value:"Disabled"', 'label:"缓存",value:"已禁用"'],
  [
    '"This load filled one or more caches while streaming, so it is not representative of production. Click to learn more."',
    '"本次加载在流式输出过程中填充了一个或多个缓存，因此不能代表生产环境的表现。点击了解更多。"',
  ],
  ['label:"Cache",value:"Cold"', 'label:"缓存",value:"冷缓存"'],
  ['label:"Route Info"', 'label:"路由信息"'],
  ['label:"Preferences"', 'label:"设置"'],

  // 设置面板
  ['title:"Preferences"', 'title:"设置"'],
  [
    'id:"prefs-appearance",className:"preference-group-title",children:"Appearance"',
    'id:"prefs-appearance",className:"preference-group-title",children:"外观"',
  ],
  ['children:"System"', 'children:"跟随系统"'],
  ['children:"Light"', 'children:"浅色"'],
  ['children:"Dark"', 'children:"深色"'],
  ['label:"Theme",description:"Light, dark, or match your system."', 'label:"主题",description:"浅色、深色，或跟随系统。"'],
  ['children:"Bottom left"', 'children:"左下角"'],
  ['children:"Bottom right"', 'children:"右下角"'],
  ['children:"Top left"', 'children:"左上角"'],
  ['children:"Top right"', 'children:"右上角"'],
  [
    'label:"Position",description:"Corner for the badge. You can also drag it."',
    'label:"位置",description:"图标停靠的角落，也可以直接拖动图标。"',
  ],
  ['label:"Size",description:"Scale of the badge and panels."', 'label:"尺寸",description:"图标与面板的缩放比例。"'],
  ['children:"Indicator"', 'children:"指示器"'],
  [
    'label:"Show indicator",description:"Diagnostics still appear when it\'s off."',
    'label:"显示指示器",description:"关闭后诊断信息仍会照常出现。"',
  ],
  [
    'label:"Shortcut",description:"Toggle the indicator from the keyboard."',
    'label:"快捷键",description:"使用键盘切换指示器的显示。"',
  ],
  ['"Record shortcut"', '"设置快捷键"'],
  ['"Press shortcut…"', '"按下快捷键……"'],
  ['"Recording…"', '"录制中……"'],
  ['"Shortcut saved"', '"快捷键已保存"'],
  ['"Clear shortcut"', '"清除快捷键"'],
  ['children:"Saved"', 'children:"已保存"'],
  ['children:"Dev server"', 'children:"开发服务器"'],
  [
    'label:"Restart dev server",description:"Restart without leaving the browser."',
    'label:"重启开发服务器",description:"无需离开浏览器即可重启。"',
  ],
  [
    'title:"Restarts the development server without needing to leave the browser."',
    'title:"无需离开浏览器即可重启开发服务器。"',
  ],
  ['children:"Restart"', 'children:"重启"'],
  [
    'label:"Reset bundler cache",description:"Fixes stale errors or changes not showing."',
    'label:"重置打包缓存",description:"用于修复错误信息滞留或改动不生效的问题。"',
  ],
  ['children:"Reset"', 'children:"重置"'],
  ['`Learn more about ${d}`', '`了解关于 ${d} 的更多信息`'],
  ['children:"Learn More"', 'children:"了解更多"'],

  // 图标提示与状态
  ['"Drag to move the badge to another corner."', '"拖动图标可将其移到其他角落。"'],
  ['" To move it with a keyboard, open Preferences and choose Position."', '"如需使用键盘移动，请打开设置并选择位置。"'],
  ['"Expand badge. Drag to move."', '"展开图标，可拖动移动。"'],
  ['"Open DevTools menu. Drag to move."', '"打开开发工具菜单，可拖动移动。"'],
  ['`${$?"Close":"Open"} Next.js Dev Tools`', '`${$?"关闭":"打开"} Next.js 开发工具`'],
  ['"Close devtools panel"', '"关闭开发工具面板"'],
  ['"Collapse badge"', '"收起图标"'],
  ['"Dismiss badge"', '"隐藏图标"'],
  ['"Cache disabled":"Cold cache"', '"缓存已禁用":"冷缓存"'],
  ['children:"Indicator hidden"', 'children:"指示器已隐藏"'],
  ['"or restart the dev server to show it."', '"或重启开发服务器以重新显示。"'],
  ['"Restart the dev server to show it again."', '"重启开发服务器即可重新显示。"'],
  ['children:"Undo"', 'children:"撤销"'],
];

if (!fs.existsSync(bundlePath)) {
  console.warn("[i18n-devtools] 未找到 Next.js 开发工具包，跳过汉化。");
  process.exit(0);
}

const original = fs.readFileSync(bundlePath, "utf8");
let patched = original;
const missing = [];

for (const [from, to] of replacements) {
  if (patched.includes(from)) {
    patched = patched.split(from).join(to);
  } else if (!patched.includes(to)) {
    missing.push(from);
  }
}

for (const [from, to] of SIZE_LABEL_MAPPINGS) {
  if (patched.includes(from)) {
    patched = patched.split(from).join(to);
  } else if (!patched.includes(to)) {
    missing.push(from);
  }
}

if (patched !== original) {
  fs.writeFileSync(bundlePath, patched);
  // 清空缓存，确保下一次启动使用最新的补丁后代码
  fs.rmSync(cacheDir, { recursive: true, force: true });
  console.log("[i18n-devtools] 已汉化 Next.js 开发工具界面文案。");
}

if (missing.length > 0) {
  console.warn(
    `[i18n-devtools] 有 ${missing.length} 条文案未能匹配（可能是 Next.js 版本变化），已跳过：\n  - ${missing.join("\n  - ")}`
  );
}
