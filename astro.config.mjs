import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import tailwind from "@astrojs/tailwind";
import { pluginCollapsibleSections } from "@expressive-code/plugin-collapsible-sections";
import { pluginLineNumbers } from "@expressive-code/plugin-line-numbers";
// import swup from "@swup/astro"; // 已禁用
import { defineConfig } from "astro/config";
import expressiveCode from "astro-expressive-code";
import icon from "astro-icon";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeComponents from "rehype-components"; /* Render the custom directive content */
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive"; /* Handle directives */
import remarkGithubAdmonitionsToDirectives from "remark-github-admonitions-to-directives";
import remarkMath from "remark-math";
import remarkSectionize from "remark-sectionize";
import { expressiveCodeConfig } from "./src/config.ts";
import { pluginCustomCopyButton } from "./src/plugins/expressive-code/custom-copy-button.js";
import { pluginLanguageBadge } from "./src/plugins/expressive-code/language-badge.ts";
import { AdmonitionComponent } from "./src/plugins/rehype-component-admonition.mjs";
import { BtnComponent } from "./src/plugins/rehype-component-btn.mjs";
import { DownloadComponent } from "./src/plugins/rehype-component-download.mjs";
import { GalleryComponent } from "./src/plugins/rehype-component-gallery.mjs";
import { GithubCardComponent } from "./src/plugins/rehype-component-github-card.mjs";
import { PostCardComponent } from "./src/plugins/rehype-component-post-card.mjs";
import { rehypeVideoFacade } from "./src/plugins/rehype-video-facade.mjs";
import { remarkDirectiveHName } from "./src/plugins/remark-directive-hname.mjs";
import { remarkDownloadList } from "./src/plugins/remark-download-list.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { remarkExcerpt } from "./src/plugins/remark-excerpt.js";
import { remarkPostBadge } from "./src/plugins/remark-post-badge.mjs";
import { remarkReadingTime } from "./src/plugins/remark-reading-time.mjs";
import { remarkUnwrapPastedCode } from "./src/plugins/remark-unwrap-pasted-code.mjs";
import remarkUnsetextAccidental from "./src/plugins/remark-unsetext-accidental.mjs";
import remarkFrontmatterDownloads from "./src/plugins/remark-frontmatter-downloads.mjs";
import { remarkUnwrapBoldDirective } from "./src/plugins/remark-unwrap-bold-directive.mjs";
import { assignPostNo } from "./scripts/assign-post-no.mjs";

// 新文章自动编号：启动构建/开发前给缺少 postNo 的文章补上编号与 downloadHint，
// 保证以后发表任何文章都自动带公众号引导（有密码下载时带编号，无密码下载时仅关注引导）。
try {
	assignPostNo({ quiet: true });
} catch (err) {
	console.warn("[postNo] 自动编号失败，已跳过：", err?.message || err);
}

// https://astro.build/config
export default defineConfig({
	site: "https://www.3x3.top",
	base: "/",
	trailingSlash: "ignore",

	integrations: [
		tailwind({
			nesting: true,
		}),
		icon({
			include: {
				mdi: ["*"],
				"preprocess: vitePreprocess(),": ["*"],
				"fa6-brands": ["*"],
				"fa6-regular": ["*"],
				"fa6-solid": ["*"],
			},
		}),
		expressiveCode({
			themes: [expressiveCodeConfig.theme, expressiveCodeConfig.theme],
			plugins: [
				pluginCollapsibleSections(),
				pluginLineNumbers(),
				pluginLanguageBadge(),
				pluginCustomCopyButton(),
			],
			defaultProps: {
				wrap: true,
				overridesByLang: {
					shellsession: {
						showLineNumbers: false,
					},
				},
			},
			styleOverrides: {
				codeBackground: "var(--codeblock-bg)",
				borderRadius: "0.75rem",
				borderColor: "none",
				codeFontSize: "0.875rem",
				codeFontFamily:
					"'Maple Mono NF CN', 'Maple Mono CN', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
				codeLineHeight: "1.5rem",
				frames: {
					editorBackground: "var(--codeblock-bg)",
					terminalBackground: "var(--codeblock-bg)",
					terminalTitlebarBackground: "var(--codeblock-topbar-bg)",
					editorTabBarBackground: "var(--codeblock-topbar-bg)",
					editorActiveTabBackground: "none",
					editorActiveTabIndicatorBottomColor: "var(--primary)",
					editorActiveTabIndicatorTopColor: "none",
					editorTabBarBorderBottomColor: "var(--codeblock-topbar-bg)",
					terminalTitlebarBorderBottomColor: "none",
				},
				textMarkers: {
					delHue: 0,
					insHue: 180,
					markHue: 250,
				},
			},
			frames: {
				showCopyToClipboardButton: false,
			},
		}),
		svelte(),
		sitemap({
			/**
			 * 不该进站点地图的三类页面：
			 *   404        —— 错误页
			 *   /search/   —— robots 已 Disallow，写进 sitemap 等于给蜘蛛互相矛盾的信号
			 *   /page/1/   —— 会 301 到首页，提交重定向地址白耗抓取配额
			 */
			filter: (page) =>
				!page.includes("/404") && !page.includes("/search") && !/\/page\/1\/?$/.test(page),
		}),
	],

	// 全站图片统一输出 AVIF 格式（覆盖 Astro 默认的 WebP）
	// 实现见 src/plugins/image-service-avif.mjs
	image: {
		service: {
			entrypoint: "./src/plugins/image-service-avif.mjs",
			config: {
				// AVIF 输出质量（与 WebP 默认的 80 视觉质量相当）
				quality: 50,
			},
		},
	},

	markdown: {
		remarkPlugins: [
			remarkUnsetextAccidental,
			remarkUnwrapPastedCode,
			remarkMath,
			remarkReadingTime,
			remarkExcerpt,
			remarkGithubAdmonitionsToDirectives,
			remarkDirective,
			remarkUnwrapBoldDirective,
			// 表单填写的下载资源 → 指令节点，必须早于 remarkDownloadList 才能被统计进侧栏
			remarkFrontmatterDownloads,
			remarkPostBadge,
			remarkDownloadList,
			remarkSectionize,
			parseDirectiveNode,
			remarkDirectiveHName,
		],
		rehypePlugins: [
			rehypeKatex,
			rehypeSlug,
			[
				rehypeComponents,
				{
					components: {
						github: GithubCardComponent,
						download: DownloadComponent,
						post: PostCardComponent,
					"btn-link": BtnComponent,
					"gallery-embed": GalleryComponent,
						note: (x, y) => AdmonitionComponent(x, y, "note"),
						tip: (x, y) => AdmonitionComponent(x, y, "tip"),
						important: (x, y) => AdmonitionComponent(x, y, "important"),
						caution: (x, y) => AdmonitionComponent(x, y, "caution"),
						warning: (x, y) => AdmonitionComponent(x, y, "warning"),
					},
				},
			],
			rehypeVideoFacade,
			[
				rehypeAutolinkHeadings,
				{
					behavior: "append",
					properties: {
						className: ["anchor"],
					},
					content: {
						type: "element",
						tagName: "span",
						properties: {
							className: ["anchor-icon"],
							"data-pagefind-ignore": true,
						},
						children: [
							{
								type: "text",
								value: "#",
							},
						],
					},
				},
			],
		],
	},
	vite: {
		build: {
			rollupOptions: {
				onwarn(warning, warn) {
					// temporarily suppress this warning
					if (
						warning.message.includes("is dynamically imported by") &&
						warning.message.includes("but also statically imported by")
					) {
						return;
					}
					warn(warning);
				},
			},
		},
	},
});
