import { defineCollection, z } from "astro:content";

/**
 * 分类字段的容错解析。
 *
 * 手写 frontmatter 时很容易写成 `category: 游戏源码`（字符串）而不是
 * `category: ["游戏源码"]`（数组）。若 schema 严格只接受数组，Astro 会在
 * 同步内容阶段抛 InvalidContentEntryDataError，**直接中断整个构建**，
 * 导致所有页面（含首页）都无法产出，线上表现为「整站没更新」。
 *
 * 这里用 preprocess 把字符串 / 数组 / 空值统一规范化为字符串数组，
 * 既兼容两种写法，又不会让单篇文章的笔误拖垮整站。
 */
const categorySchema = z
	.preprocess((val: unknown): string[] => {
		if (val === undefined || val === null) return [];
		if (Array.isArray(val)) {
			return val.map((v) => String(v).trim()).filter(Boolean);
		}
		const s = String(val).trim();
		return s ? [s] : [];
	}, z.array(z.string()))
	.optional()
	.default([]);

/**
 * 日期字段容错解析。
 *
 * Pages CMS 等外部编辑器写入的日期可能是带引号的字符串
 * （如 published: "2026-10-23"），若 schema 严格只接受 Date，
 * Astro 同步内容时会抛错并中断整个构建。这里统一把字符串转成 Date。
 */
const dateSchema = z.preprocess((val: unknown): unknown => {
	if (val instanceof Date) return val;
	if (typeof val === "string" && val.trim()) {
		const d = new Date(val);
		return Number.isNaN(d.getTime()) ? val : d;
	}
	return val;
}, z.date());

const postsCollection = defineCollection({
	schema: z.object({
		title: z.string(),
		published: dateSchema,
		updated: dateSchema.optional(),
		draft: z.boolean().optional().default(false),
		description: z.string().optional().default(""),
		image: z.string().optional().default(""),
		tags: z.array(z.string()).optional().default([]),
		category: categorySchema,

		/** SEO：关键词，逗号分隔或数组 */
		keywords: z
			.preprocess((val: unknown): string[] => {
				if (val === undefined || val === null) return [];
				if (Array.isArray(val)) return val.map(String).filter(Boolean);
				return String(val)
					.split(/[,，]/)
					.map((s) => s.trim())
					.filter(Boolean);
			}, z.array(z.string()))
			.optional()
			.default([]),

		/** 作者（默认用站点全局作者，可单篇覆盖） */
		author: z.string().optional().default(""),

		/** 系列文章名称；留空表示不属于任何系列 */
		series: z.string().optional().default(""),

		/** 同系列内的排序序号，越小越靠前 */
		seriesOrder: z.number().optional().default(0),

		/** 社交分享图（OG Image），建议填完整 http(s) 链接 */
		ogImage: z.string().optional().default(""),

		lang: z.string().optional().default(""),
		pinned: z.boolean().optional().default(false),

		/**
		 * 列表类型徽章：free 免费资源 / locked 加密资源 / news 资讯博文 / oss 开源项目
		 * 留空时按正文自动判定（有 password 才算加密）；填了则以手动为准。
		 */
		kind: z.enum(["free", "locked", "news", "oss"]).optional(),

		/**
		 * 下载资源（Pages CMS 表单填写）。一行一个网盘，竖线分隔：
		 *   名称 | 链接 | 提取码 | 访问密码 | 文件大小
		 * 构建期由 remark-frontmatter-downloads 转成下载卡片。
		 *
		 * 这里必须声明，否则 z.object 会把未知键剥掉：
		 * 正文手写指令时它无关紧要，但搜索需要读它判断「免费/加密」与网盘类型。
		 * 同时兼容历史上写过的「对象数组」格式。
		 */
		downloadLinks: z
			.preprocess((val: unknown) => {
				if (val === undefined || val === null) return undefined;
				if (typeof val === "string") return val;
				if (Array.isArray(val)) return val;
				return undefined;
			}, z.union([z.string(), z.array(z.record(z.string(), z.unknown()))]).optional())
			.optional(),

		/**
		 * 文章数字编号（从 500 起，按发布时间顺序分配）。
		 * 读者关注公众号后回复该编号，即可获取本文对应的下载密码；
		 * 编号与密码的对应关系见 scripts/assign-post-no.mjs 输出的映射表。
		 */
		postNo: z.number().int().min(500).optional(),

		/** 下载密码获取方式（展示在密码弹框里，不属于敏感信息） */
		downloadHint: z.string().optional().default(""),
		/** 是否开启评论（保留字段，兼容其他来源的写法） */
		comment: z.boolean().optional().default(true),

		/* For internal use */
		prevTitle: z.string().default(""),
		prevSlug: z.string().default(""),
		nextTitle: z.string().default(""),
		nextSlug: z.string().default(""),
	}),
});
const specCollection = defineCollection({
	schema: z.object({}),
});
export const collections = {
	posts: postsCollection,
	spec: specCollection,
};
